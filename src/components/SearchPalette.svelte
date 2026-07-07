<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { db } from '../db';
  import { pendingCardId } from '../store';
  import fuzzysort from 'fuzzysort';
  import type { Board, Card } from '../types';

  const dispatch = createEventDispatcher();

  let query = '';
  let boards: Board[] = [];
  let cards: Card[] = [];
  let results: { type: 'board' | 'card'; id: string; title: string; boardTitle?: string; boardId?: string; score: number }[] = [];
  let selectedIndex = 0;
  let inputEl: HTMLInputElement;

  const MAX_RESULTS = 12;

  onMount(async () => {
    boards = (await db.boards.toArray()).filter(b => !b.archived);
    cards = await db.cards.toArray();
    if (inputEl) inputEl.focus();
  });

  $: {
    if (!query.trim()) {
      results = [];
      selectedIndex = 0;
    } else {
      const boardResults = fuzzysort.go(query, boards, { key: 'title', limit: 6, threshold: -10000 }).map(r => ({
        type: 'board' as const,
        id: r.obj.id,
        title: r.obj.title,
        score: r.score,
      }));

      const activeBoards = new Set(boards.map(b => b.id));
      const activeCards = cards.filter(c => activeBoards.has(c.boardId));
      const cardResults = fuzzysort.go(query, activeCards, { key: 'title', limit: 8, threshold: -10000 }).map(r => {
        const board = boards.find(b => b.id === r.obj.boardId);
        return {
          type: 'card' as const,
          id: r.obj.id,
          title: r.obj.title,
          boardTitle: board?.title || '',
          boardId: r.obj.boardId,
          score: r.score,
        };
      });

      results = [...boardResults, ...cardResults]
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_RESULTS);

      selectedIndex = 0;
    }
  }

  function navigate(result: typeof results[0]) {
    if (result.type === 'board') {
      push(`/b/${result.id}`);
    } else {
      pendingCardId.set(result.id);
      push(`/b/${result.boardId}`);
    }
    dispatch('close');
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedIndex = Math.min(selectedIndex + 1, results.length - 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedIndex = Math.max(selectedIndex - 1, 0);
    } else if (e.key === 'Enter') {
      if (results[selectedIndex]) navigate(results[selectedIndex]);
    } else if (e.key === 'Escape') {
      dispatch('close');
    }
  }
</script>

<div class="palette-overlay" on:click|self={() => dispatch('close')} role="dialog" aria-modal="true">
  <div class="palette-box">
    <div class="palette-input-row">
      <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
      <input
        bind:this={inputEl}
        class="palette-input"
        bind:value={query}
        on:keydown={handleKeydown}
        placeholder="Search boards and cards..."
        aria-label="Search"
      />
      <kbd class="esc-hint">Esc</kbd>
    </div>

    {#if results.length > 0}
      <div class="palette-results" role="listbox">
        {#each results as result, i}
          <button
            class="palette-result"
            class:selected={i === selectedIndex}
            on:click={() => navigate(result)}
            on:mouseenter={() => selectedIndex = i}
            role="option"
            aria-selected={i === selectedIndex}
          >
            <span class="result-type" class:board={result.type === 'board'} class:card={result.type === 'card'}>
              {result.type === 'board' ? 'Board' : 'Card'}
            </span>
            <span class="result-title">{result.title}</span>
            {#if result.boardTitle}
              <span class="result-board">in {result.boardTitle}</span>
            {/if}
          </button>
        {/each}
      </div>
    {:else if query.trim()}
      <div class="palette-empty">No results for "{query}"</div>
    {/if}
  </div>
</div>

<style>
  .palette-overlay {
    position: fixed;
    inset: 0;
    background: var(--bg-modal);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding-top: 10vh;
    z-index: 2000;
  }

  .palette-box {
    background: var(--bg-primary);
    border-radius: 12px;
    box-shadow: 0 20px 60px var(--shadow);
    width: 100%;
    max-width: 520px;
    overflow: hidden;
    border: 1px solid var(--border);
  }

  .palette-input-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border);
  }

  .search-icon {
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .palette-input {
    flex: 1;
    background: none;
    border: none;
    font-size: 1rem;
    color: var(--text-primary);
    padding: 0;
  }

  .palette-input:focus {
    outline: none;
  }

  .palette-input::placeholder {
    color: var(--text-muted);
  }

  .esc-hint {
    font-size: 0.7rem;
    color: var(--text-muted);
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 4px;
    padding: 0.1rem 0.35rem;
    font-family: inherit;
  }

  .palette-results {
    max-height: 380px;
    overflow-y: auto;
    padding: 0.4rem 0;
  }

  .palette-result {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding: 0.6rem 1rem;
    background: none;
    border: none;
    cursor: pointer;
    text-align: left;
    transition: background 0.1s;
    border-radius: 0;
  }

  .palette-result:hover,
  .palette-result.selected {
    background: var(--bg-hover);
  }

  .result-type {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    flex-shrink: 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .result-type.board {
    background: #3b82f620;
    color: #3b82f6;
  }

  .result-type.card {
    background: #8b5cf620;
    color: #8b5cf6;
  }

  .result-title {
    flex: 1;
    font-size: 0.9rem;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .result-board {
    font-size: 0.78rem;
    color: var(--text-muted);
    flex-shrink: 0;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .palette-empty {
    padding: 1.5rem 1rem;
    text-align: center;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
</style>
