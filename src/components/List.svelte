<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from 'svelte';
  import Sortable from 'sortablejs';
  import { db } from '../db';
  import Card from './Card.svelte';
  import Confirm from './Confirm.svelte';
  import type { List, Card as CardType } from '../types';
  import { nanoid } from 'nanoid';

  export let list: List;
  export let cards: CardType[];
  export let selectedCardId: string | null = null;
  export let sortableGroup: string = 'cards';

  const dispatch = createEventDispatcher();

  let cardsEl: HTMLElement;
  let sortableInstance: any = null;
  let addingCard = false;
  let newCardTitle = '';
  let addCardInput: HTMLElement;
  let showMenu = false;
  let editingTitle = false;
  let titleEdit = list.title;
  let showDeleteConfirm = false;

  $: sortedCards = [...cards].sort((a, b) => a.position - b.position);

  onMount(() => {
    if (cardsEl) {
      sortableInstance = new Sortable(cardsEl, {
        group: sortableGroup,
        animation: 150,
        ghostClass: 'sortable-ghost',
        dragClass: 'sortable-drag',
        handle: '.card',
        onEnd: async (evt: any) => {
          const { oldIndex, newIndex, from, to, item } = evt;
          const cardId = item.dataset.id;
          const toListId = to.dataset.listid;
          const fromListId = from.dataset.listid;

          if (!cardId) return;

          // Get the updated order of cards in the destination list
          const destItems = [...to.children] as HTMLElement[];
          const destCardIds = destItems.map(el => el.dataset.id).filter(Boolean) as string[];

          // Get cards currently in destination list (from DB perspective)
          const destCards = await db.cards.where('listId').equals(toListId).toArray();
          const otherCards = destCards.filter(c => c.id !== cardId);

          // Re-order all cards in dest list
          const orderedIds = destCardIds;
          for (let i = 0; i < orderedIds.length; i++) {
            const cid = orderedIds[i];
            if (cid === cardId) {
              await db.cards.update(cid, { listId: toListId, position: i, updatedAt: Date.now() });
            } else {
              await db.cards.update(cid, { position: i });
            }
          }

          // If card moved from another list, fix positions in source list too
          if (fromListId !== toListId) {
            const srcItems = [...from.children] as HTMLElement[];
            const srcCardIds = srcItems.map(el => el.dataset.id).filter(Boolean) as string[];
            for (let i = 0; i < srcCardIds.length; i++) {
              await db.cards.update(srcCardIds[i], { position: i });
            }
          }

          dispatch('cardsUpdated');
        },
      });
    }
  });

  onDestroy(() => {
    if (sortableInstance) sortableInstance.destroy();
  });

  async function addCard() {
    const t = newCardTitle.trim();
    if (!t) { addingCard = false; return; }
    const maxPos = cards.length > 0 ? Math.max(...cards.map(c => c.position)) : -1;
    const card: CardType = {
      id: nanoid(),
      listId: list.id,
      boardId: list.boardId,
      title: t,
      description: '',
      checklist: [],
      dueDate: null,
      dueDateComplete: false,
      label: 'none',
      priority: 'none',
      timeLog: [],
      position: maxPos + 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await db.cards.add(card);
    newCardTitle = '';
    addingCard = false;
    dispatch('cardsUpdated');
  }

  async function saveTitle() {
    const t = titleEdit.trim() || 'New List';
    list.title = t;
    titleEdit = t;
    editingTitle = false;
    await db.lists.update(list.id, { title: t });
  }

  async function deleteList() {
    await db.lists.delete(list.id);
    await db.cards.where('listId').equals(list.id).delete();
    showDeleteConfirm = false;
    dispatch('listDeleted', list.id);
  }

  function handleAddCardKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); addCard(); }
    if (e.key === 'Escape') { addingCard = false; newCardTitle = ''; }
  }
</script>

<div class="list-col">
  <!-- List header -->
  <div class="list-header">
    {#if editingTitle}
      <input
        class="list-title-input"
        bind:value={titleEdit}
        on:blur={saveTitle}
        on:keydown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { if (!list.title) { saveTitle(); } else { titleEdit = list.title; editingTitle = false; } } }}
        autofocus
      />
    {:else}
      <h3 class="list-title" on:click={() => { editingTitle = true; titleEdit = list.title; }} role="button" tabindex="0" on:keypress={(e) => e.key === 'Enter' && (editingTitle = true)}>
        {list.title}
        <span class="list-count">{cards.length}</span>
      </h3>
    {/if}

    <div class="list-menu-wrap">
      <button class="list-menu-btn" on:click|stopPropagation={() => showMenu = !showMenu} aria-label="List menu">⋯</button>
      {#if showMenu}
        <div class="list-menu" on:click|stopPropagation>
          <button class="menu-item" on:click={() => { showMenu = false; editingTitle = true; titleEdit = list.title; }}>Rename</button>
          <button class="menu-item danger" on:click={() => { showMenu = false; showDeleteConfirm = true; }}>Delete List</button>
        </div>
      {/if}
    </div>
  </div>

  <!-- Cards -->
  <div
    class="cards-container"
    bind:this={cardsEl}
    data-listid={list.id}
  >
    {#each sortedCards as card (card.id)}
      <div data-id={card.id}>
        <Card
          {card}
          selected={selectedCardId === card.id}
          on:open={() => dispatch('openCard', card)}
        />
      </div>
    {/each}

    {#if sortedCards.length === 0}
      <div class="empty-list">No cards yet</div>
    {/if}
  </div>

  <!-- Add card -->
  {#if addingCard}
    <div class="add-card-form">
      <textarea
        bind:this={addCardInput}
        class="new-card-input"
        bind:value={newCardTitle}
        rows="2"
        placeholder="Enter card title..."
        on:keydown={handleAddCardKeydown}
        autofocus
      ></textarea>
      <div class="add-card-actions">
        <button class="btn-add-card" on:click={addCard}>Add Card</button>
        <button class="btn-cancel-add" on:click={() => { addingCard = false; newCardTitle = ''; }}>✕</button>
      </div>
    </div>
  {:else}
    <button class="add-card-btn" on:click={() => addingCard = true}>
      <span>+ Add a card</span>
    </button>
  {/if}
</div>

{#if showDeleteConfirm}
  <Confirm
    title="Delete List"
    message="Delete '{list.title}' and all its cards? This cannot be undone."
    confirmLabel="Delete List"
    on:confirm={deleteList}
    on:cancel={() => showDeleteConfirm = false}
  />
{/if}

<!-- Close menu on outside click -->
<svelte:window on:click={() => showMenu = false} />

<style>
  .list-col {
    width: 280px;
    flex-shrink: 0;
    background: var(--list-bg);
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 120px);
    border: 1px solid var(--border);
  }

  .list-header {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.75rem 0.75rem 0.5rem;
    flex-shrink: 0;
  }

  .list-title {
    flex: 1;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    line-height: 1.3;
    min-width: 0;
    word-break: break-word;
  }

  .list-count {
    font-size: 0.72rem;
    font-weight: 500;
    background: var(--bg-tertiary);
    color: var(--text-muted);
    padding: 0.1rem 0.4rem;
    border-radius: 10px;
    flex-shrink: 0;
  }

  .list-title-input {
    flex: 1;
    background: var(--input-bg);
    border: 1px solid #3b82f6;
    border-radius: 6px;
    padding: 0.3rem 0.5rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .list-menu-wrap {
    position: relative;
    flex-shrink: 0;
  }

  .list-menu-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-muted);
    font-size: 1.1rem;
    padding: 0.2rem 0.4rem;
    border-radius: 4px;
    line-height: 1;
    transition: background 0.15s, color 0.15s;
  }

  .list-menu-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .list-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    background: var(--bg-primary);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 4px 20px var(--shadow);
    z-index: 100;
    min-width: 140px;
    overflow: hidden;
  }

  .menu-item {
    display: block;
    width: 100%;
    padding: 0.6rem 0.875rem;
    background: none;
    border: none;
    text-align: left;
    font-size: 0.875rem;
    color: var(--text-primary);
    cursor: pointer;
    transition: background 0.15s;
  }

  .menu-item:hover {
    background: var(--bg-hover);
  }

  .menu-item.danger {
    color: #ef4444;
  }

  .menu-item.danger:hover {
    background: #ef444415;
  }

  .cards-container {
    flex: 1;
    overflow-y: auto;
    padding: 0 0.5rem;
    min-height: 40px;
  }

  .empty-list {
    text-align: center;
    color: var(--text-muted);
    font-size: 0.8rem;
    padding: 1rem 0;
    font-style: italic;
  }

  .add-card-form {
    padding: 0.5rem;
    flex-shrink: 0;
  }

  .new-card-input {
    width: 100%;
    background: var(--card-bg);
    border: 1px solid #3b82f6;
    border-radius: 6px;
    padding: 0.5rem 0.6rem;
    font-size: 0.875rem;
    color: var(--text-primary);
    resize: none;
    font-family: inherit;
    box-shadow: 0 2px 8px var(--shadow);
  }

  .new-card-input:focus {
    outline: none;
  }

  .add-card-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.4rem;
  }

  .btn-add-card {
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 0.4rem 0.875rem;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-add-card:hover { opacity: 0.85; }

  .btn-cancel-add {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-muted);
    font-size: 1rem;
    padding: 0.3rem 0.4rem;
    border-radius: 4px;
    transition: color 0.15s;
  }

  .btn-cancel-add:hover { color: var(--text-primary); }

  .add-card-btn {
    width: 100%;
    background: none;
    border: none;
    text-align: left;
    padding: 0.6rem 0.75rem;
    font-size: 0.875rem;
    color: var(--text-muted);
    cursor: pointer;
    border-radius: 0 0 10px 10px;
    transition: background 0.15s, color 0.15s;
    flex-shrink: 0;
  }

  .add-card-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }
</style>
