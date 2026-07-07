<script lang="ts">
  import { onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { db } from '../db';
  import { theme, toggleTheme, recentBoards, removeRecentBoard, BOARD_COLORS, nextBoardColor } from '../store';
  import Modal from '../components/Modal.svelte';
  import Confirm from '../components/Confirm.svelte';
  import type { Board } from '../types';
  import { nanoid } from 'nanoid';

  let boards: Board[] = [];
  let showArchived = false;
  let archivedCount = 0;
  let showCreateModal = false;
  let newBoardTitle = '';
  let createError = '';
  let confirmDeleteBoard: Board | null = null;
  let recentBoardList: (Board | null)[] = [];
  let starredBoardList: Board[] = [];
  let loading = true;

  async function loadBoards() {
    try {
      boards = await db.boards.orderBy('position').toArray();
      archivedCount = boards.filter(b => b.archived).length;
      await loadSidebar();
    } catch (e) {
      console.error(e);
    } finally {
      loading = false;
    }
  }

  async function loadSidebar() {
    const recentIds = $recentBoards.map(r => r.id);
    const recent: (Board | null)[] = [];
    for (const id of recentIds.slice(0, 5)) {
      const b = boards.find(x => x.id === id && !x.archived) || null;
      if (b) recent.push(b);
    }
    recentBoardList = recent;
    starredBoardList = boards.filter(b => b.starred && !b.archived).slice(0, 5);
  }

  onMount(loadBoards);

  $: {
    $recentBoards;
    loadSidebar();
  }

  async function createBoard() {
    const t = newBoardTitle.trim();
    if (!t) { createError = 'Title is required'; return; }
    const allColors = boards.map(b => b.color);
    const color = nextBoardColor(allColors);
    const maxPos = boards.length > 0 ? Math.max(...boards.map(b => b.position)) : 0;
    const board: Board = {
      id: nanoid(),
      title: t,
      color,
      archived: false,
      starred: false,
      position: maxPos + 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await db.boards.add(board);
    newBoardTitle = '';
    createError = '';
    showCreateModal = false;
    await loadBoards();
    push(`/b/${board.id}`);
  }

  async function toggleStar(board: Board) {
    board.starred = !board.starred;
    await db.boards.update(board.id, { starred: board.starred });
    await loadBoards();
  }

  async function toggleArchive(board: Board) {
    board.archived = !board.archived;
    await db.boards.update(board.id, { archived: board.archived });
    if (board.archived) removeRecentBoard(board.id);
    await loadBoards();
  }

  async function deleteBoard(board: Board) {
    await db.boards.delete(board.id);
    await db.lists.where('boardId').equals(board.id).delete();
    await db.cards.where('boardId').equals(board.id).delete();
    removeRecentBoard(board.id);
    confirmDeleteBoard = null;
    await loadBoards();
  }

  function openBoard(id: string) {
    push(`/b/${id}`);
  }

  $: visibleBoards = showArchived
    ? boards
    : boards.filter(b => !b.archived);
</script>

<div class="home-layout">
  <!-- Sidebar -->
  <aside class="sidebar">
    <div class="sidebar-logo">
      <span class="logo-text">Board</span>
      <button class="theme-btn" on:click={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
        {#if $theme === 'dark'}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
        {:else}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        {/if}
      </button>
    </div>

    <nav class="sidebar-nav">
      <a href="#/zen" class="nav-item">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        Zen Mode
      </a>
    </nav>

    {#if starredBoardList.length > 0}
      <div class="sidebar-section">
        <h3 class="sidebar-heading">Starred</h3>
        {#each starredBoardList as board}
          <button class="sidebar-board-item" on:click={() => openBoard(board.id)}>
            <span class="sidebar-swatch" style="background:{board.color}"></span>
            <span class="sidebar-board-title">{board.title}</span>
          </button>
        {/each}
      </div>
    {/if}

    {#if recentBoardList.length > 0}
      <div class="sidebar-section">
        <h3 class="sidebar-heading">Recently Viewed</h3>
        {#each recentBoardList as board}
          {#if board}
            <button class="sidebar-board-item" on:click={() => openBoard(board.id)}>
              <span class="sidebar-swatch" style="background:{board.color}"></span>
              <span class="sidebar-board-title">{board.title}</span>
            </button>
          {/if}
        {/each}
      </div>
    {/if}
  </aside>

  <!-- Main content -->
  <main class="home-main">
    <div class="home-header">
      <h1 class="home-title">My Boards</h1>
      <div class="home-header-actions">
        {#if archivedCount > 0}
          <button class="archive-toggle-btn" on:click={() => showArchived = !showArchived}>
            {showArchived ? 'Hide' : 'Show'} archived ({archivedCount})
          </button>
        {/if}
      </div>
    </div>

    {#if loading}
      <div class="loading-state">Loading...</div>
    {:else}
      <div class="boards-grid">
        {#each visibleBoards as board (board.id)}
          <div class="board-tile" style="background:{board.color}" on:click={() => openBoard(board.id)} role="button" tabindex="0" on:keypress={(e) => e.key === 'Enter' && openBoard(board.id)}>
            <div class="board-tile-header">
              <span class="board-tile-title">{board.title}</span>
              {#if board.archived}
                <span class="archived-badge">Archived</span>
              {/if}
            </div>
            <div class="board-tile-actions" on:click|stopPropagation>
              <button
                class="tile-action-btn"
                class:active={board.starred}
                on:click={() => toggleStar(board)}
                title={board.starred ? 'Unstar' : 'Star'}
                aria-label={board.starred ? 'Unstar board' : 'Star board'}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill={board.starred ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              </button>
              <button
                class="tile-action-btn"
                on:click={() => toggleArchive(board)}
                title={board.archived ? 'Unarchive' : 'Archive'}
                aria-label={board.archived ? 'Unarchive board' : 'Archive board'}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>
              </button>
              <button
                class="tile-action-btn danger"
                on:click={() => confirmDeleteBoard = board}
                title="Delete"
                aria-label="Delete board"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
              </button>
            </div>
          </div>
        {/each}

        <!-- Create new board tile -->
        <button class="board-tile create-tile" on:click={() => { showCreateModal = true; newBoardTitle = ''; createError = ''; }}>
          <span class="create-tile-icon">+</span>
          <span>Create a board</span>
        </button>
      </div>
    {/if}
  </main>
</div>

<!-- Create board modal -->
{#if showCreateModal}
  <Modal title="Create a board" on:close={() => showCreateModal = false}>
    <form on:submit|preventDefault={createBoard}>
      <label class="form-label">
        Board title
        <input
          class="form-input"
          bind:value={newBoardTitle}
          placeholder="Enter board title"
          autofocus
        />
      </label>
      {#if createError}
        <p class="form-error">{createError}</p>
      {/if}
      <div class="form-actions">
        <button type="button" class="btn-secondary" on:click={() => showCreateModal = false}>Cancel</button>
        <button type="submit" class="btn-primary">Create Board</button>
      </div>
    </form>
  </Modal>
{/if}

<!-- Confirm delete modal -->
{#if confirmDeleteBoard}
  <Confirm
    title="Delete Board"
    message="Are you sure you want to delete '{confirmDeleteBoard.title}'? This will also delete all its lists and cards."
    confirmLabel="Delete Board"
    on:confirm={() => confirmDeleteBoard && deleteBoard(confirmDeleteBoard)}
    on:cancel={() => confirmDeleteBoard = null}
  />
{/if}

<style>
  .home-layout {
    display: flex;
    min-height: 100vh;
  }

  .sidebar {
    width: 240px;
    flex-shrink: 0;
    background: var(--bg-primary);
    border-right: 1px solid var(--border);
    padding: 1rem 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
  }

  .sidebar-logo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 1rem 1rem;
    border-bottom: 1px solid var(--border);
    margin-bottom: 0.5rem;
  }

  .logo-text {
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--text-primary);
    letter-spacing: -0.5px;
  }

  .theme-btn {
    background: none;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.4rem;
    cursor: pointer;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    transition: background 0.15s, color 0.15s;
  }

  .theme-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .sidebar-nav {
    padding: 0 0.5rem 0.5rem;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0.75rem;
    border-radius: 8px;
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 0.9rem;
    transition: background 0.15s, color 0.15s;
  }

  .nav-item:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .sidebar-section {
    padding: 0.75rem 0.5rem 0;
  }

  .sidebar-heading {
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--text-muted);
    padding: 0 0.75rem 0.4rem;
    margin: 0;
  }

  .sidebar-board-item {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.45rem 0.75rem;
    background: none;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 0.875rem;
    text-align: left;
    transition: background 0.15s, color 0.15s;
  }

  .sidebar-board-item:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .sidebar-swatch {
    width: 12px;
    height: 12px;
    border-radius: 3px;
    flex-shrink: 0;
  }

  .sidebar-board-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .home-main {
    flex: 1;
    padding: 2rem;
    overflow-y: auto;
    min-width: 0;
  }

  .home-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .home-title {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }

  .archive-toggle-btn {
    background: none;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.4rem 0.9rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .archive-toggle-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .loading-state {
    color: var(--text-secondary);
    text-align: center;
    padding: 3rem;
  }

  .boards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 1rem;
  }

  .board-tile {
    position: relative;
    border-radius: 10px;
    padding: 1rem;
    min-height: 100px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    transition: transform 0.15s, box-shadow 0.15s;
    border: none;
    text-align: left;
    overflow: hidden;
  }

  .board-tile::after {
    content: '';
    position: absolute;
    inset: 0;
    background: rgba(0,0,0,0);
    transition: background 0.15s;
    border-radius: 10px;
  }

  .board-tile:hover::after {
    background: rgba(0,0,0,0.12);
  }

  .board-tile:focus {
    outline: 2px solid #3b82f6;
    outline-offset: 2px;
  }

  .board-tile-header {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .board-tile-title {
    font-weight: 600;
    font-size: 0.95rem;
    color: white;
    text-shadow: 0 1px 2px rgba(0,0,0,0.3);
    word-break: break-word;
  }

  .archived-badge {
    display: inline-block;
    background: rgba(0,0,0,0.3);
    color: white;
    font-size: 0.7rem;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    align-self: flex-start;
    font-weight: 500;
  }

  .board-tile-actions {
    display: flex;
    gap: 0.25rem;
    justify-content: flex-end;
    opacity: 0;
    transition: opacity 0.15s;
    position: relative;
    z-index: 1;
  }

  .board-tile:hover .board-tile-actions {
    opacity: 1;
  }

  .tile-action-btn {
    background: rgba(0,0,0,0.25);
    border: none;
    border-radius: 6px;
    padding: 0.3rem;
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    transition: background 0.15s;
  }

  .tile-action-btn:hover {
    background: rgba(0,0,0,0.45);
  }

  .tile-action-btn.active {
    background: rgba(255, 200, 0, 0.4);
    opacity: 1;
  }

  .board-tile:not(:hover) .tile-action-btn.active {
    opacity: 1;
  }

  .board-tile:not(:hover) .tile-action-btn:not(.active) {
    opacity: 0;
  }

  .create-tile {
    background: var(--bg-tertiary) !important;
    color: var(--text-secondary);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
    border: 2px dashed var(--border);
  }

  .create-tile:hover {
    background: var(--bg-hover) !important;
    color: var(--text-primary);
    border-color: var(--text-muted);
  }

  .create-tile-icon {
    font-size: 1.5rem;
    line-height: 1;
  }

  /* Form styles */
  .form-label {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-secondary);
    margin-bottom: 0.75rem;
  }

  .form-input {
    background: var(--input-bg);
    border: 1px solid var(--input-border);
    border-radius: 8px;
    padding: 0.6rem 0.875rem;
    font-size: 0.95rem;
    color: var(--text-primary);
    transition: border-color 0.15s;
    width: 100%;
  }

  .form-input:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
  }

  .form-error {
    color: #ef4444;
    font-size: 0.8rem;
    margin: -0.25rem 0 0.75rem;
  }

  .form-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    margin-top: 1rem;
  }

  .btn-primary {
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 8px;
    padding: 0.55rem 1.25rem;
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-primary:hover {
    opacity: 0.85;
  }

  .btn-secondary {
    background: transparent;
    color: var(--text-secondary);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.55rem 1.25rem;
    font-size: 0.9rem;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .btn-secondary:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  @media (max-width: 640px) {
    .sidebar {
      width: 200px;
    }
    .home-main {
      padding: 1rem;
    }
    .boards-grid {
      grid-template-columns: 1fr 1fr;
    }
  }

  @media (max-width: 440px) {
    .home-layout {
      flex-direction: column;
    }
    .sidebar {
      width: 100%;
      border-right: none;
      border-bottom: 1px solid var(--border);
      padding: 0.75rem 0;
    }
    .sidebar-logo {
      padding: 0 0.75rem 0.75rem;
    }
    .boards-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
