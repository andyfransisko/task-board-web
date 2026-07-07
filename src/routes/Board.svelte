<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { push } from 'svelte-spa-router';
  import Sortable from 'sortablejs';
  import { db } from '../db';
  import { addRecentBoard, toggleTheme, theme, pendingCardId } from '../store';
  import List from '../components/List.svelte';
  import CardEditor from '../components/CardEditor.svelte';
  import SearchPalette from '../components/SearchPalette.svelte';
  import type { Board, List as ListType, Card } from '../types';
  import { nanoid } from 'nanoid';

  export let params: { id: string } = { id: '' };

  let board: Board | null = null;
  let lists: ListType[] = [];
  let cards: Card[] = [];
  let loading = true;
  let notFound = false;
  let editingTitle = false;
  let titleEdit = '';
  let selectedCard: Card | null = null;
  let showSearchPalette = false;
  let listsContainer: HTMLElement;
  let listsSortable: any;

  async function load() {
    try {
      board = await db.boards.get(params.id) || null;
      if (!board) { notFound = true; loading = false; return; }
      lists = (await db.lists.where('boardId').equals(params.id).toArray())
        .sort((a, b) => a.position - b.position);
      cards = await db.cards.where('boardId').equals(params.id).toArray();
      addRecentBoard(params.id);
    } catch (e) {
      console.error(e);
    } finally {
      loading = false;
    }
  }

  onMount(async () => {
    await load();
  });

  // Open pending card from search navigation
  $: if (!loading && $pendingCardId) {
    const card = cards.find(c => c.id === $pendingCardId);
    if (card) {
      selectedCard = card;
      pendingCardId.set(null);
    }
  }

  $: if (!loading && listsContainer) {
    setupListsSortable();
  }

  function setupListsSortable() {
    if (listsSortable) { listsSortable.destroy(); listsSortable = null; }
    if (!listsContainer) return;
    listsSortable = new Sortable(listsContainer, {
      animation: 150,
      ghostClass: 'sortable-ghost',
      dragClass: 'sortable-drag',
      handle: '.list-header',
      filter: '.add-list-btn',
      draggable: '.list-wrapper',
      onEnd: async (evt: any) => {
        const items = [...listsContainer.querySelectorAll('.list-wrapper')] as HTMLElement[];
        const orderedIds = items.map(el => el.dataset.listid).filter(Boolean) as string[];
        for (let i = 0; i < orderedIds.length; i++) {
          await db.lists.update(orderedIds[i], { position: i });
        }
        await load();
      },
    });
  }

  onDestroy(() => {
    if (listsSortable) listsSortable.destroy();
  });

  async function addList() {
    if (!board) return;
    const maxPos = lists.length > 0 ? Math.max(...lists.map(l => l.position)) : -1;
    const newList: ListType = {
      id: nanoid(),
      boardId: board.id,
      title: '',
      position: maxPos + 1,
      createdAt: Date.now(),
    };
    await db.lists.add(newList);
    await load();
    // Auto-focus the new list title
    setTimeout(() => {
      const titleEls = document.querySelectorAll('.list-title');
      const last = titleEls[titleEls.length - 1] as HTMLElement;
      if (last) last.click();
    }, 100);
  }

  async function saveTitle() {
    const t = titleEdit.trim();
    if (!t || !board) { titleEdit = board?.title || ''; editingTitle = false; return; }
    board.title = t;
    editingTitle = false;
    await db.boards.update(board.id, { title: t, updatedAt: Date.now() });
  }

  function openCard(card: Card) {
    selectedCard = card;
  }

  function closeEditor() {
    selectedCard = null;
  }

  async function onCardsUpdated() {
    cards = await db.cards.where('boardId').equals(params.id).toArray();
    if (selectedCard) {
      selectedCard = cards.find(c => c.id === selectedCard!.id) || null;
    }
  }

  async function onListDeleted() {
    await load();
  }

  $: cardsByList = cards.reduce((acc, card) => {
    if (!acc[card.listId]) acc[card.listId] = [];
    acc[card.listId].push(card);
    return acc;
  }, {} as Record<string, Card[]>);

  function handleKeydown(e: KeyboardEvent) {
    // Space for search (not when typing)
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (e.code === 'Space' && !['input', 'textarea'].includes(tag)) {
      e.preventDefault();
      showSearchPalette = true;
    }
    if (e.key === 'Escape') {
      if (showSearchPalette) { showSearchPalette = false; }
      else if (selectedCard) { selectedCard = null; }
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if loading}
  <div class="board-loading">Loading board...</div>
{:else if notFound}
  <div class="board-not-found">
    <div class="not-found-icon">🗂️</div>
    <h2>Board not found</h2>
    <p>The board you're looking for doesn't exist or has been deleted.</p>
    <a href="#/" class="back-home-btn">← Back to Home</a>
  </div>
{:else if board}
  <div class="board-layout" class:panel-open={selectedCard !== null}>
    <!-- Board header -->
    <div class="board-header" style="background:{board.color}">
      <div class="board-header-left">
        <a href="#/" class="back-btn" aria-label="Back to home">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        </a>

        {#if editingTitle}
          <input
            class="board-title-input"
            bind:value={titleEdit}
            on:blur={saveTitle}
            on:keydown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { titleEdit = board?.title||''; editingTitle = false; } }}
            autofocus
          />
        {:else}
          <h1
            class="board-title"
            on:click={() => { editingTitle = true; titleEdit = board?.title || ''; }}
            role="button"
            tabindex="0"
            on:keypress={(e) => e.key === 'Enter' && (editingTitle = true)}
          >
            {board.title}
          </h1>
        {/if}
      </div>

      <div class="board-header-right">
        <button class="header-btn" on:click={() => showSearchPalette = true} title="Search (Space)" aria-label="Open search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        </button>
        <button class="header-btn" on:click={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
          {#if $theme === 'dark'}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
          {:else}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          {/if}
        </button>
      </div>
    </div>

    <!-- Lists area -->
    <div class="board-content">
      <div class="lists-scroll">
        <div class="lists-container" bind:this={listsContainer}>
          {#each lists as list (list.id)}
            <div class="list-wrapper" data-listid={list.id}>
              <List
                {list}
                cards={cardsByList[list.id] || []}
                selectedCardId={selectedCard?.id || null}
                on:openCard={(e) => openCard(e.detail)}
                on:cardsUpdated={onCardsUpdated}
                on:listDeleted={onListDeleted}
              />
            </div>
          {/each}

          <button class="add-list-btn" on:click={addList}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Add a list
          </button>
        </div>
      </div>

      <!-- Card editor panel -->
      {#if selectedCard}
        <div class="editor-panel">
          <CardEditor
            card={selectedCard}
            onUpdate={onCardsUpdated}
            on:close={closeEditor}
            on:deleted={closeEditor}
          />
        </div>
      {/if}
    </div>
  </div>
{/if}

{#if showSearchPalette}
  <SearchPalette
    on:close={() => showSearchPalette = false}
    on:navigate={(e) => { showSearchPalette = false; if (e.detail.type === 'card') { /* handled by navigation */ } }}
  />
{/if}

<style>
  .board-layout {
    display: flex;
    flex-direction: column;
    height: 100vh;
    overflow: hidden;
  }

  .board-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    flex-shrink: 0;
    min-height: 56px;
  }

  .board-header-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    flex: 1;
  }

  .back-btn {
    color: rgba(255,255,255,0.85);
    text-decoration: none;
    display: flex;
    align-items: center;
    padding: 0.3rem;
    border-radius: 6px;
    transition: background 0.15s;
    flex-shrink: 0;
  }

  .back-btn:hover {
    background: rgba(0,0,0,0.15);
    color: white;
  }

  .board-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: white;
    text-shadow: 0 1px 3px rgba(0,0,0,0.3);
    margin: 0;
    cursor: pointer;
    padding: 0.25rem 0.5rem;
    border-radius: 6px;
    transition: background 0.15s;
    word-break: break-word;
  }

  .board-title:hover {
    background: rgba(0,0,0,0.15);
  }

  .board-title-input {
    font-size: 1.15rem;
    font-weight: 700;
    background: rgba(255,255,255,0.2);
    border: 2px solid rgba(255,255,255,0.5);
    border-radius: 6px;
    padding: 0.25rem 0.5rem;
    color: white;
    max-width: 400px;
  }

  .board-title-input:focus {
    outline: none;
    border-color: white;
  }

  .board-header-right {
    display: flex;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .header-btn {
    background: rgba(0,0,0,0.15);
    border: none;
    border-radius: 6px;
    padding: 0.4rem;
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    transition: background 0.15s;
  }

  .header-btn:hover {
    background: rgba(0,0,0,0.3);
  }

  .board-content {
    flex: 1;
    display: flex;
    overflow: hidden;
  }

  .lists-scroll {
    flex: 1;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 1rem;
  }

  .lists-container {
    display: flex;
    gap: 0.875rem;
    align-items: flex-start;
    height: 100%;
    min-width: min-content;
  }

  .list-wrapper {
    flex-shrink: 0;
  }

  .add-list-btn {
    flex-shrink: 0;
    width: 260px;
    padding: 0.75rem 1rem;
    background: rgba(0,0,0,0.12);
    border: 2px dashed rgba(255,255,255,0.3);
    border-radius: 10px;
    color: rgba(255,255,255,0.8);
    font-size: 0.875rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
    align-self: flex-start;
  }

  .add-list-btn:hover {
    background: rgba(0,0,0,0.2);
    border-color: rgba(255,255,255,0.6);
    color: white;
  }

  .editor-panel {
    width: 360px;
    flex-shrink: 0;
    border-left: 1px solid var(--border);
    overflow-y: auto;
    background: var(--bg-primary);
  }

  .board-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100vh;
    color: var(--text-secondary);
  }

  .board-not-found {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100vh;
    gap: 0.75rem;
    text-align: center;
    padding: 2rem;
  }

  .not-found-icon {
    font-size: 3rem;
  }

  .board-not-found h2 {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }

  .board-not-found p {
    color: var(--text-secondary);
    margin: 0;
  }

  .back-home-btn {
    margin-top: 0.5rem;
    padding: 0.6rem 1.25rem;
    background: #3b82f6;
    color: white;
    text-decoration: none;
    border-radius: 8px;
    font-size: 0.9rem;
    transition: opacity 0.15s;
  }

  .back-home-btn:hover { opacity: 0.85; }

  @media (max-width: 640px) {
    .board-content {
      flex-direction: column;
    }
    .editor-panel {
      width: 100%;
      height: 50vh;
      border-left: none;
      border-top: 1px solid var(--border);
      flex-shrink: 0;
    }
    .lists-scroll {
      flex: 1;
    }
  }
</style>
