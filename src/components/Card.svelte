<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import { LABELS, PRIORITIES } from '../store';
  import type { Card } from '../types';

  export let card: Card;
  export let selected: boolean = false;

  const dispatch = createEventDispatcher();

  function formatDate(ts: number | null): string {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  $: checklistTotal = card.checklist.length;
  $: checklistDone = card.checklist.filter(c => c.completed).length;
  $: checklistComplete = checklistTotal > 0 && checklistDone === checklistTotal;

  $: totalMinutes = card.timeLog.reduce((sum, e) => sum + e.duration, 0);
  $: hasTime = totalMinutes > 0;

  function formatTime(mins: number): string {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  $: now = Date.now();
  $: dueStatus = (() => {
    if (!card.dueDate) return 'none';
    if (card.dueDateComplete) return 'done';
    const diff = card.dueDate - now;
    if (diff < 0) return 'overdue';
    if (diff < 24 * 60 * 60 * 1000) return 'soon';
    return 'upcoming';
  })();

  $: label = LABELS.find(l => l.value === card.label);
  $: priority = PRIORITIES.find(p => p.value === card.priority);
  $: hasMetadata = card.description || checklistTotal > 0 || hasTime || card.dueDate || card.priority !== 'none';
</script>

<div
  class="card"
  class:selected
  on:click={() => dispatch('open')}
  role="button"
  tabindex="0"
  on:keypress={(e) => e.key === 'Enter' && dispatch('open')}
>
  {#if card.label !== 'none' && label}
    <div class="card-label-strip" style="background:{label.bg}"></div>
  {/if}

  <div class="card-inner">
    <div class="card-title">{card.title}</div>

    {#if hasMetadata}
      <div class="card-meta">
        {#if card.description}
          <span class="meta-badge meta-desc" title="Has description">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          </span>
        {/if}

        {#if checklistTotal > 0}
          <span class="meta-badge meta-check" class:complete={checklistComplete}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            {checklistDone}/{checklistTotal}
          </span>
        {/if}

        {#if hasTime}
          <span class="meta-badge meta-time">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            {formatTime(totalMinutes)}
          </span>
        {/if}

        {#if card.dueDate}
          <span class="meta-badge meta-due" class:overdue={dueStatus === 'overdue'} class:soon={dueStatus === 'soon'} class:done={dueStatus === 'done'}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            {formatDate(card.dueDate)}
          </span>
        {/if}

        {#if card.priority !== 'none' && priority}
          <span class="meta-badge meta-priority" style="color:{priority.color}; border-color:{priority.color}20; background:{priority.color}15">
            {priority.label}
          </span>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .card {
    background: var(--card-bg);
    border-radius: 8px;
    margin-bottom: 0.5rem;
    cursor: pointer;
    box-shadow: 0 1px 3px var(--shadow);
    border: 1px solid var(--border-light);
    transition: box-shadow 0.15s, transform 0.1s, border-color 0.15s;
    overflow: hidden;
    position: relative;
  }

  .card:hover {
    box-shadow: 0 3px 10px var(--shadow);
    border-color: var(--border);
  }

  .card:focus {
    outline: 2px solid #3b82f6;
    outline-offset: 1px;
  }

  .card.selected {
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.3);
  }

  .card-label-strip {
    height: 4px;
    width: 100%;
  }

  .card-inner {
    padding: 0.65rem 0.75rem 0.65rem;
  }

  .card-title {
    font-size: 0.9rem;
    color: var(--text-primary);
    line-height: 1.4;
    word-break: break-word;
  }

  .card-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.5rem;
  }

  .meta-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.72rem;
    padding: 0.2rem 0.45rem;
    border-radius: 5px;
    background: var(--bg-tertiary);
    color: var(--text-secondary);
    border: 1px solid transparent;
    font-weight: 500;
  }

  .meta-check.complete {
    background: #16a34a20;
    color: #16a34a;
  }

  .meta-due.overdue {
    background: #ef444420;
    color: #ef4444;
  }

  .meta-due.soon {
    background: #f59e0b20;
    color: #d97706;
  }

  .meta-due.done {
    background: #16a34a20;
    color: #16a34a;
    text-decoration: line-through;
  }

  .meta-priority {
    font-weight: 600;
    border: 1px solid;
  }
</style>
