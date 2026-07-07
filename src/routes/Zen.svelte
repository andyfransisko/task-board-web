<script lang="ts">
  import { onMount } from 'svelte';
  import { db } from '../db';
  import { toggleTheme, theme } from '../store';
  import CardEditor from '../components/CardEditor.svelte';
  import type { Board, Card } from '../types';

  type DueFilter = 'all' | 'overdue' | 'tomorrow' | 'week' | 'month';

  let allBoards: Board[] = [];
  let allCards: Card[] = [];
  let selectedBoardIds: string[] = [];
  let listFilter = '';
  let dueFilter: DueFilter = 'all';
  let maxCards = 50;
  let selectedCard: Card | null = null;
  let loading = true;

  let listNames: Map<string, string> = new Map();

  onMount(async () => {
    const [boards, cardsList, lists] = await Promise.all([
      db.boards.toArray(),
      db.cards.toArray(),
      db.lists.toArray(),
    ]);
    allBoards = boards.filter(b => !b.archived);
    allCards = cardsList;
    listNames = new Map(lists.map(l => [l.id, l.title]));
    loading = false;
  });

  async function refreshCards() {
    allCards = await db.cards.toArray();
    if (selectedCard) {
      selectedCard = allCards.find(c => c.id === selectedCard!.id) || null;
    }
  }

  function priorityOrder(p: string): number {
    const map: Record<string, number> = { high: 0, medium: 1, low: 2, none: 3 };
    return map[p] ?? 3;
  }

  $: filteredCards = (() => {
    let result = allCards.filter(c => {
      const board = allBoards.find(b => b.id === c.boardId);
      if (!board) return false;
      if (selectedBoardIds.length > 0 && !selectedBoardIds.includes(c.boardId)) return false;

      // List name filter
      if (listFilter.trim()) {
        const ln = listNames.get(c.listId) || '';
        if (!ln.toLowerCase().includes(listFilter.toLowerCase())) return false;
      }

      if (dueFilter === 'all') return true;
      const now = Date.now();
      const day = 24 * 60 * 60 * 1000;
      const due = c.dueDate;
      if (dueFilter === 'overdue') return !!due && !c.dueDateComplete && due < now;
      if (dueFilter === 'tomorrow') {
        const ts = new Date(); ts.setDate(ts.getDate() + 1);
        const tStart = new Date(ts); tStart.setHours(0,0,0,0);
        const tEnd = new Date(ts); tEnd.setHours(23,59,59,999);
        return !!due && due >= tStart.getTime() && due <= tEnd.getTime();
      }
      if (dueFilter === 'week') return !!due && due >= now && due <= now + 7*day;
      if (dueFilter === 'month') return !!due && due >= now && due <= now + 30*day;
      return false;
    });

    // Sort: cards with due date (not complete) first (soonest), then by priority, then createdAt
    result.sort((a, b) => {
      const aHasDue = !!a.dueDate && !a.dueDateComplete;
      const bHasDue = !!b.dueDate && !b.dueDateComplete;
      if (aHasDue && !bHasDue) return -1;
      if (!aHasDue && bHasDue) return 1;
      if (aHasDue && bHasDue) {
        if (a.dueDate! !== b.dueDate!) return a.dueDate! - b.dueDate!;
      }
      const pd = priorityOrder(a.priority) - priorityOrder(b.priority);
      if (pd !== 0) return pd;
      return a.createdAt - b.createdAt;
    });

    return result.slice(0, Number(maxCards) || 50);
  })();

  function getBoardTitle(boardId: string): string {
    return allBoards.find(b => b.id === boardId)?.title || '';
  }

  function getBoardColor(boardId: string): string {
    return allBoards.find(b => b.id === boardId)?.color || '#94a3b8';
  }

  function formatDate(ts: number | null): string {
    if (!ts) return '';
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  const dueFilters: { value: DueFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'overdue', label: 'Overdue' },
    { value: 'tomorrow', label: 'Tomorrow' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
  ];

  function toggleBoard(id: string) {
    if (selectedBoardIds.includes(id)) {
      selectedBoardIds = selectedBoardIds.filter(b => b !== id);
    } else {
      selectedBoardIds = [...selectedBoardIds, id];
    }
  }
</script>

<div class="zen-layout">
  <!-- Sidebar with filters -->
  <aside class="zen-sidebar">
    <div class="zen-sidebar-header">
      <a href="#/" class="back-link">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        Home
      </a>
      <button class="theme-btn" on:click={toggleTheme} aria-label="Toggle theme">
        {#if $theme === 'dark'}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
        {:else}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        {/if}
      </button>
    </div>

    <div class="zen-sidebar-body">
      <h1 class="zen-title">Zen Mode</h1>
      <p class="zen-subtitle">Focused task queue</p>

      <div class="filter-section">
        <h3 class="filter-heading">Due Date</h3>
        <div class="filter-pills">
          {#each dueFilters as f}
            <button
              class="filter-pill"
              class:active={dueFilter === f.value}
              on:click={() => dueFilter = f.value}
            >
              {f.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="filter-section">
        <h3 class="filter-heading">Boards</h3>
        <div class="board-filter-list">
          {#each allBoards as board}
            <button
              class="board-filter-item"
              class:active={selectedBoardIds.includes(board.id)}
              on:click={() => toggleBoard(board.id)}
            >
              <span class="board-dot" style="background:{board.color}"></span>
              <span class="board-filter-name">{board.title}</span>
              {#if selectedBoardIds.includes(board.id)}
                <span class="check-mark">✓</span>
              {/if}
            </button>
          {/each}
          {#if allBoards.length === 0}
            <p class="empty-filter">No boards</p>
          {/if}
        </div>
      </div>

      <div class="filter-section">
        <h3 class="filter-heading">List Name Filter</h3>
        <input
          class="filter-input"
          bind:value={listFilter}
          placeholder="Filter by list name..."
        />
      </div>

      <div class="filter-section">
        <h3 class="filter-heading">Max Cards</h3>
        <input
          class="filter-input"
          type="number"
          bind:value={maxCards}
          min="1"
          max="200"
        />
      </div>

      <div class="zen-count">
        {filteredCards.length} card{filteredCards.length !== 1 ? 's' : ''}
      </div>
    </div>
  </aside>

  <!-- Card queue -->
  <main class="zen-queue">
    {#if loading}
      <div class="zen-empty">Loading...</div>
    {:else if filteredCards.length === 0}
      <div class="zen-empty">
        <div class="zen-empty-icon">✓</div>
        <div class="zen-empty-text">No cards to display.</div>
      </div>
    {:else}
      <div class="zen-cards">
        {#each filteredCards as card (card.id)}
          <button
            class="zen-card"
            class:selected={selectedCard?.id === card.id}
            on:click={() => selectedCard = selectedCard?.id === card.id ? null : card}
          >
            <div class="zen-card-body">
              <div class="zen-card-title">{card.title}</div>
              <div class="zen-card-meta">
                <span class="zen-board-tag" style="background:{getBoardColor(card.boardId)}20; color:{getBoardColor(card.boardId)}">
                  {getBoardTitle(card.boardId)}
                </span>
                {#if card.dueDate}
                  <span class="zen-due"
                    class:overdue={!card.dueDateComplete && card.dueDate < Date.now()}
                    class:soon={!card.dueDateComplete && card.dueDate >= Date.now() && card.dueDate - Date.now() < 86400000}
                    class:done={card.dueDateComplete}
                  >
                    {formatDate(card.dueDate)}
                  </span>
                {/if}
                {#if card.priority !== 'none'}
                  <span class="zen-priority" class:high={card.priority === 'high'} class:medium={card.priority === 'medium'} class:low={card.priority === 'low'}>
                    {card.priority}
                  </span>
                {/if}
              </div>
            </div>
          </button>
        {/each}
      </div>
    {/if}
  </main>

  <!-- Editor panel -->
  {#if selectedCard}
    <div class="zen-editor">
      <CardEditor
        card={selectedCard}
        onUpdate={refreshCards}
        on:close={() => selectedCard = null}
        on:deleted={() => { selectedCard = null; refreshCards(); }}
      />
    </div>
  {/if}
</div>

<style>
  .zen-layout {
    display: flex;
    height: 100vh;
    overflow: hidden;
  }

  .zen-sidebar {
    width: 240px;
    flex-shrink: 0;
    background: var(--bg-primary);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .zen-sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1rem;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .back-link {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 0.875rem;
    border-radius: 6px;
    padding: 0.25rem 0.4rem;
    transition: color 0.15s, background 0.15s;
  }

  .back-link:hover {
    color: var(--text-primary);
    background: var(--bg-hover);
  }

  .theme-btn {
    background: none;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.3rem;
    cursor: pointer;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    transition: background 0.15s;
  }

  .theme-btn:hover { background: var(--bg-hover); }

  .zen-sidebar-body {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
  }

  .zen-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0 0 0.2rem;
  }

  .zen-subtitle {
    font-size: 0.8rem;
    color: var(--text-muted);
    margin: 0 0 1.25rem;
  }

  .filter-section {
    margin-bottom: 1.25rem;
  }

  .filter-heading {
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-muted);
    margin: 0 0 0.5rem;
  }

  .filter-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .filter-pill {
    padding: 0.3rem 0.7rem;
    border-radius: 20px;
    border: 1px solid var(--border);
    background: var(--bg-secondary);
    color: var(--text-secondary);
    font-size: 0.78rem;
    cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }

  .filter-pill:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .filter-pill.active {
    background: #3b82f6;
    border-color: #3b82f6;
    color: white;
  }

  .board-filter-list {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .board-filter-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.5rem;
    background: none;
    border: 1px solid transparent;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.825rem;
    color: var(--text-secondary);
    text-align: left;
    transition: background 0.15s, color 0.15s;
  }

  .board-filter-item:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .board-filter-item.active {
    background: #3b82f615;
    border-color: #3b82f630;
    color: var(--text-primary);
  }

  .board-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .board-filter-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .check-mark {
    font-size: 0.75rem;
    color: #3b82f6;
    flex-shrink: 0;
  }

  .empty-filter {
    font-size: 0.8rem;
    color: var(--text-muted);
    margin: 0;
  }

  .filter-input {
    width: 100%;
    background: var(--input-bg);
    border: 1px solid var(--input-border);
    border-radius: 6px;
    padding: 0.4rem 0.6rem;
    font-size: 0.85rem;
    color: var(--text-primary);
    transition: border-color 0.15s;
  }

  .filter-input:focus {
    outline: none;
    border-color: #3b82f6;
  }

  .zen-count {
    font-size: 0.8rem;
    color: var(--text-muted);
    text-align: center;
    margin-top: 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--border);
  }

  .zen-queue {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
    background: var(--bg-app);
  }

  .zen-cards {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .zen-card {
    background: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.75rem 1rem;
    cursor: pointer;
    text-align: left;
    width: 100%;
    transition: box-shadow 0.15s, border-color 0.15s, transform 0.1s;
  }

  .zen-card:hover {
    box-shadow: 0 3px 10px var(--shadow);
    border-color: var(--border);
  }

  .zen-card:focus {
    outline: 2px solid #3b82f6;
    outline-offset: 1px;
  }

  .zen-card.selected {
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59,130,246,0.25);
  }

  .zen-card-title {
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--text-primary);
    margin-bottom: 0.5rem;
    line-height: 1.4;
  }

  .zen-card-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
  }

  .zen-board-tag {
    font-size: 0.72rem;
    font-weight: 500;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
  }

  .zen-due {
    font-size: 0.72rem;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    background: var(--bg-tertiary);
    color: var(--text-secondary);
  }

  .zen-due.overdue { background: #ef444420; color: #ef4444; }
  .zen-due.soon { background: #f59e0b20; color: #d97706; }
  .zen-due.done { background: #16a34a20; color: #16a34a; }

  .zen-priority {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
  }

  .zen-priority.high { background: #ef444420; color: #ef4444; }
  .zen-priority.medium { background: #f59e0b20; color: #d97706; }
  .zen-priority.low { background: #22c55e20; color: #16a34a; }

  .zen-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-height: 300px;
    gap: 0.75rem;
    color: var(--text-secondary);
  }

  .zen-empty-icon {
    font-size: 2.5rem;
    color: var(--text-muted);
  }

  .zen-empty-text {
    font-size: 1rem;
    color: var(--text-secondary);
  }

  .zen-editor {
    width: 360px;
    flex-shrink: 0;
    border-left: 1px solid var(--border);
    background: var(--bg-primary);
    overflow-y: auto;
  }

  @media (max-width: 640px) {
    .zen-layout {
      flex-direction: column;
    }
    .zen-sidebar {
      width: 100%;
      height: auto;
      border-right: none;
      border-bottom: 1px solid var(--border);
    }
    .zen-sidebar-body {
      max-height: 40vh;
    }
    .zen-editor {
      width: 100%;
      height: 50vh;
      border-left: none;
      border-top: 1px solid var(--border);
      flex-shrink: 0;
    }
  }
</style>
