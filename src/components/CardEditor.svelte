<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from 'svelte';
  import { db } from '../db';
  import { LABELS, PRIORITIES } from '../store';
  import Confirm from './Confirm.svelte';
  import type { Card, ChecklistItem, TimeEntry } from '../types';
  import { nanoid } from 'nanoid';
  import markedLib from 'marked';
  import DOMPurify from 'dompurify';
  const marked = markedLib;
  import flatpickr from 'flatpickr';

  export let card: Card;
  export let onUpdate: () => void = () => {};

  const dispatch = createEventDispatcher();

  let title = card.title;
  let description = card.description;
  let editingDesc = false;
  let descEditValue = card.description;
  let checklist = [...card.checklist];
  let newCheckItem = '';
  let dueDate = card.dueDate;
  let dueDateComplete = card.dueDateComplete;
  let label = card.label;
  let priority = card.priority;
  let timeLog = [...card.timeLog];
  let newTimeNote = '';
  let newTimeDuration = '';
  let showDeleteConfirm = false;
  let datepickerEl: HTMLInputElement;
  let fpInstance: any = null;
  let titleEl: HTMLElement;
  let editingTitle = false;
  let titleEdit = card.title;
  let timeError = '';

  $: renderedDesc = description
    ? DOMPurify.sanitize(marked(description))
    : '';

  $: checklistDone = checklist.filter(c => c.completed).length;
  $: checklistTotal = checklist.length;
  $: totalTime = timeLog.reduce((s, e) => s + e.duration, 0);

  function formatTime(mins: number): string {
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins/60)}h ${mins%60 > 0 ? mins%60+'m' : ''}`.trim();
  }

  function formatDateDisplay(ts: number | null): string {
    if (!ts) return '';
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  async function save() {
    const updated: Partial<Card> = {
      title,
      description,
      checklist,
      dueDate,
      dueDateComplete,
      label,
      priority,
      timeLog,
      updatedAt: Date.now(),
    };
    await db.cards.update(card.id, updated);
    Object.assign(card, updated);
    onUpdate();
  }

  async function saveTitle() {
    const t = titleEdit.trim();
    if (!t) { titleEdit = title; editingTitle = false; return; }
    title = t;
    editingTitle = false;
    await save();
  }

  async function saveDesc() {
    description = descEditValue;
    editingDesc = false;
    await save();
  }

  async function toggleCheckItem(item: ChecklistItem) {
    item.completed = !item.completed;
    checklist = [...checklist];
    await save();
  }

  async function addCheckItem() {
    const t = newCheckItem.trim();
    if (!t) return;
    checklist = [...checklist, { id: nanoid(), text: t, completed: false }];
    newCheckItem = '';
    await save();
  }

  async function deleteCheckItem(id: string) {
    checklist = checklist.filter(c => c.id !== id);
    await save();
  }

  async function addTimeEntry() {
    timeError = '';
    const note = newTimeNote.trim();
    const durationStr = newTimeDuration.trim();
    if (!durationStr) { timeError = 'Enter a duration (e.g. 30m, 1h)'; return; }

    // Parse duration: support Xh Ym, Xh, Ym, X (minutes)
    let mins = 0;
    const match = durationStr.match(/^(?:(\d+)h)?\s*(?:(\d+)m?)?$/i);
    if (match && (match[1] || match[2])) {
      mins = (parseInt(match[1] || '0') * 60) + parseInt(match[2] || '0');
    } else {
      const num = parseInt(durationStr);
      if (!isNaN(num)) mins = num;
    }
    if (mins <= 0) { timeError = 'Invalid duration'; return; }

    const entry: TimeEntry = {
      id: nanoid(),
      duration: mins,
      note,
      createdAt: Date.now(),
    };
    timeLog = [...timeLog, entry];
    newTimeNote = '';
    newTimeDuration = '';
    await save();
  }

  async function deleteTimeEntry(id: string) {
    timeLog = timeLog.filter(e => e.id !== id);
    await save();
  }

  async function deleteCard() {
    await db.cards.delete(card.id);
    onUpdate();
    dispatch('deleted');
  }

  async function onLabelChange() {
    await save();
  }

  async function onPriorityChange() {
    await save();
  }

  async function onDueDateCompleteChange() {
    await save();
  }

  onMount(() => {
    if (datepickerEl) {
      fpInstance = flatpickr(datepickerEl, {
        defaultDate: dueDate ? new Date(dueDate) : undefined,
        onChange: async (dates: Date[]) => {
          dueDate = dates[0] ? dates[0].getTime() : null;
          await save();
        },
      });
    }
  });

  onDestroy(() => {
    if (fpInstance) fpInstance.destroy();
  });
</script>

<div class="editor">
  <!-- Header -->
  <div class="editor-header">
    {#if editingTitle}
      <input
        class="title-input"
        bind:value={titleEdit}
        on:blur={saveTitle}
        on:keydown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { titleEdit = title; editingTitle = false; } }}
        autofocus
      />
    {:else}
      <h2 class="editor-title" on:click={() => { editingTitle = true; titleEdit = title; }} role="button" tabindex="0" on:keypress={(e) => e.key === 'Enter' && (editingTitle = true)}>
        {title}
        <span class="edit-hint">✎</span>
      </h2>
    {/if}
    <button class="close-btn" on:click={() => dispatch('close')} aria-label="Close">✕</button>
  </div>

  <div class="editor-body">
    <!-- Description -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        Description
      </h3>
      {#if editingDesc}
        <textarea
          class="desc-textarea"
          bind:value={descEditValue}
          rows="5"
          placeholder="Write a description (Markdown supported)..."
          autofocus
        ></textarea>
        <div class="desc-actions">
          <button class="btn-save" on:click={saveDesc}>Save</button>
          <button class="btn-cancel" on:click={() => { editingDesc = false; descEditValue = description; }}>Cancel</button>
        </div>
      {:else if description}
        <div class="desc-preview" on:click={() => { editingDesc = true; descEditValue = description; }} role="button" tabindex="0" on:keypress={(e) => e.key === 'Enter' && (editingDesc = true)}>
          {@html renderedDesc}
        </div>
      {:else}
        <button class="desc-placeholder" on:click={() => { editingDesc = true; descEditValue = ''; }}>
          Add a description...
        </button>
      {/if}
    </section>

    <!-- Checklist -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        Checklist
        {#if checklistTotal > 0}
          <span class="checklist-count" class:complete={checklistDone === checklistTotal}>
            {checklistDone}/{checklistTotal}
          </span>
        {/if}
      </h3>

      {#each checklist as item (item.id)}
        <div class="checklist-item">
          <input
            type="checkbox"
            class="check-input"
            checked={item.completed}
            on:change={() => toggleCheckItem(item)}
            id="chk-{item.id}"
          />
          <label class="check-label" class:done={item.completed} for="chk-{item.id}">{item.text}</label>
          <button class="item-delete" on:click={() => deleteCheckItem(item.id)} aria-label="Delete item">✕</button>
        </div>
      {/each}

      <div class="add-item-row">
        <input
          class="add-item-input"
          bind:value={newCheckItem}
          placeholder="Add item..."
          on:keydown={(e) => e.key === 'Enter' && addCheckItem()}
        />
        <button class="btn-add" on:click={addCheckItem}>Add</button>
      </div>
    </section>

    <!-- Due Date -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        Due Date
      </h3>
      <div class="due-row">
        <input
          bind:this={datepickerEl}
          class="form-input"
          placeholder="Select date..."
          readonly
        />
        {#if dueDate}
          <label class="due-complete-label">
            <input type="checkbox" bind:checked={dueDateComplete} on:change={onDueDateCompleteChange} />
            Complete
          </label>
          <button class="btn-clear-date" on:click={async () => { dueDate = null; fpInstance?.clear(); await save(); }}>Clear</button>
        {/if}
      </div>
    </section>

    <!-- Label -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
        Label
      </h3>
      <div class="label-grid">
        {#each LABELS as lbl}
          <button
            class="label-btn"
            class:selected={label === lbl.value}
            style="background:{lbl.value === 'none' ? 'var(--bg-tertiary)' : lbl.bg}; color:{lbl.value === 'none' ? 'var(--text-secondary)' : lbl.color}"
            on:click={async () => { label = lbl.value; await onLabelChange(); }}
          >
            {#if label === lbl.value}✓ {/if}{lbl.label}
          </button>
        {/each}
      </div>
    </section>

    <!-- Priority -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3h18v4H3zM3 10h12v4H3zM3 17h6v4H3z"/></svg>
        Priority
      </h3>
      <div class="priority-row">
        {#each PRIORITIES as p}
          <button
            class="priority-btn"
            class:selected={priority === p.value}
            style="--p-color:{p.color}"
            on:click={async () => { priority = p.value; await onPriorityChange(); }}
          >
            {p.label}
          </button>
        {/each}
      </div>
    </section>

    <!-- Time Tracking -->
    <section class="editor-section">
      <h3 class="section-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        Time Tracking
        {#if totalTime > 0}
          <span class="time-total">Total: {formatTime(totalTime)}</span>
        {/if}
      </h3>

      {#each timeLog as entry (entry.id)}
        <div class="time-entry">
          <span class="time-duration">{formatTime(entry.duration)}</span>
          {#if entry.note}<span class="time-note">{entry.note}</span>{/if}
          <button class="item-delete" on:click={() => deleteTimeEntry(entry.id)} aria-label="Delete entry">✕</button>
        </div>
      {/each}

      <div class="time-add-row">
        <input
          class="form-input time-duration-input"
          bind:value={newTimeDuration}
          placeholder="30m, 1h..."
          on:keydown={(e) => e.key === 'Enter' && addTimeEntry()}
        />
        <input
          class="form-input time-note-input"
          bind:value={newTimeNote}
          placeholder="Note (optional)"
          on:keydown={(e) => e.key === 'Enter' && addTimeEntry()}
        />
        <button class="btn-add" on:click={addTimeEntry}>Log</button>
      </div>
      {#if timeError}
        <p class="error-msg">{timeError}</p>
      {/if}
    </section>

    <!-- Danger zone -->
    <section class="editor-section danger-section">
      <button class="btn-delete-card" on:click={() => showDeleteConfirm = true}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
        Delete Card
      </button>
    </section>
  </div>
</div>

{#if showDeleteConfirm}
  <Confirm
    title="Delete Card"
    message="Delete '{card.title}'? This cannot be undone."
    confirmLabel="Delete Card"
    on:confirm={deleteCard}
    on:cancel={() => showDeleteConfirm = false}
  />
{/if}

<style>
  .editor {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--bg-primary);
  }

  .editor-header {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 1.25rem 1.25rem 0;
    border-bottom: 1px solid var(--border);
    padding-bottom: 1rem;
  }

  .editor-title {
    flex: 1;
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
    cursor: pointer;
    line-height: 1.4;
    word-break: break-word;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .edit-hint {
    font-size: 0.75rem;
    opacity: 0;
    color: var(--text-muted);
    transition: opacity 0.15s;
  }

  .editor-title:hover .edit-hint {
    opacity: 1;
  }

  .title-input {
    flex: 1;
    font-size: 1.1rem;
    font-weight: 600;
    background: var(--input-bg);
    border: 1px solid #3b82f6;
    border-radius: 6px;
    padding: 0.35rem 0.5rem;
    color: var(--text-primary);
  }

  .close-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 1rem;
    padding: 0.25rem 0.4rem;
    border-radius: 6px;
    flex-shrink: 0;
    line-height: 1;
    transition: background 0.15s;
  }

  .close-btn:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
  }

  .editor-body {
    flex: 1;
    overflow-y: auto;
    padding: 1rem 1.25rem;
  }

  .editor-section {
    margin-bottom: 1.5rem;
  }

  .section-title {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    margin: 0 0 0.6rem;
  }

  .checklist-count {
    margin-left: auto;
    font-size: 0.75rem;
    background: var(--bg-tertiary);
    padding: 0.1rem 0.5rem;
    border-radius: 20px;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0;
    color: var(--text-secondary);
  }

  .checklist-count.complete {
    background: #16a34a20;
    color: #16a34a;
  }

  .time-total {
    margin-left: auto;
    font-size: 0.75rem;
    color: var(--text-secondary);
    text-transform: none;
    letter-spacing: 0;
    font-weight: 400;
  }

  .desc-preview {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--text-primary);
    cursor: pointer;
    padding: 0.6rem 0.75rem;
    border-radius: 6px;
    border: 1px solid transparent;
    transition: border-color 0.15s, background 0.15s;
  }

  .desc-preview :global(p) { margin: 0 0 0.5em; }
  .desc-preview :global(p:last-child) { margin-bottom: 0; }
  .desc-preview :global(ul), .desc-preview :global(ol) { margin: 0 0 0.5em; padding-left: 1.5em; }
  .desc-preview :global(code) { background: var(--bg-tertiary); padding: 0.1em 0.3em; border-radius: 3px; font-size: 0.85em; }
  .desc-preview :global(pre) { background: var(--bg-tertiary); padding: 0.75em; border-radius: 6px; overflow-x: auto; }

  .desc-preview:hover {
    border-color: var(--border);
    background: var(--bg-hover);
  }

  .desc-placeholder {
    background: var(--bg-hover);
    border: 1px dashed var(--border);
    border-radius: 6px;
    padding: 0.75rem;
    font-size: 0.875rem;
    color: var(--text-muted);
    cursor: pointer;
    width: 100%;
    text-align: left;
    transition: background 0.15s, color 0.15s;
  }

  .desc-placeholder:hover {
    color: var(--text-secondary);
    background: var(--bg-tertiary);
  }

  .desc-textarea {
    width: 100%;
    background: var(--input-bg);
    border: 1px solid #3b82f6;
    border-radius: 6px;
    padding: 0.6rem 0.75rem;
    font-size: 0.875rem;
    color: var(--text-primary);
    resize: vertical;
    font-family: inherit;
    line-height: 1.5;
  }

  .desc-textarea:focus {
    outline: none;
    box-shadow: 0 0 0 3px rgba(59,130,246,0.15);
  }

  .desc-actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }

  .btn-save {
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 0.4rem 0.9rem;
    font-size: 0.85rem;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-save:hover { opacity: 0.85; }

  .btn-cancel {
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.4rem 0.9rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
    cursor: pointer;
    transition: background 0.15s;
  }

  .btn-cancel:hover { background: var(--bg-hover); }

  .checklist-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.25rem 0;
    border-radius: 4px;
  }

  .check-input {
    width: 16px;
    height: 16px;
    cursor: pointer;
    flex-shrink: 0;
    accent-color: #3b82f6;
  }

  .check-label {
    flex: 1;
    font-size: 0.875rem;
    color: var(--text-primary);
    cursor: pointer;
    line-height: 1.4;
  }

  .check-label.done {
    text-decoration: line-through;
    color: var(--text-muted);
  }

  .item-delete {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-muted);
    font-size: 0.75rem;
    padding: 0.2rem 0.4rem;
    border-radius: 4px;
    opacity: 0;
    transition: opacity 0.15s, background 0.15s;
  }

  .checklist-item:hover .item-delete,
  .time-entry:hover .item-delete {
    opacity: 1;
  }

  .item-delete:hover {
    background: #ef444420;
    color: #ef4444;
  }

  .add-item-row {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }

  .add-item-input,
  .form-input {
    flex: 1;
    background: var(--input-bg);
    border: 1px solid var(--input-border);
    border-radius: 6px;
    padding: 0.45rem 0.6rem;
    font-size: 0.85rem;
    color: var(--text-primary);
    transition: border-color 0.15s;
  }

  .add-item-input:focus,
  .form-input:focus {
    outline: none;
    border-color: #3b82f6;
  }

  .btn-add {
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.45rem 0.75rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.15s, color 0.15s;
  }

  .btn-add:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .due-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .due-complete-label {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .btn-clear-date {
    background: none;
    border: none;
    color: var(--text-muted);
    font-size: 0.8rem;
    cursor: pointer;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    transition: color 0.15s;
  }

  .btn-clear-date:hover { color: #ef4444; }

  .label-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }

  .label-btn {
    padding: 0.35rem 0.75rem;
    border-radius: 6px;
    border: 2px solid transparent;
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    transition: opacity 0.15s, transform 0.1s;
  }

  .label-btn:hover { opacity: 0.85; }

  .label-btn.selected {
    border-color: white;
    box-shadow: 0 0 0 2px rgba(59,130,246,0.4);
  }

  .priority-row {
    display: flex;
    gap: 0.4rem;
  }

  .priority-btn {
    flex: 1;
    padding: 0.4rem 0.5rem;
    border-radius: 6px;
    border: 2px solid var(--border);
    background: var(--bg-secondary);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s, background 0.15s;
  }

  .priority-btn:hover {
    border-color: var(--p-color);
    color: var(--p-color);
  }

  .priority-btn.selected {
    border-color: var(--p-color);
    color: var(--p-color);
    background: var(--bg-hover);
  }

  .time-entry {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--border-light);
    font-size: 0.85rem;
  }

  .time-duration {
    font-weight: 600;
    color: var(--text-primary);
    min-width: 40px;
  }

  .time-note {
    flex: 1;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .time-add-row {
    display: flex;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }

  .time-duration-input { max-width: 80px; flex: none; }
  .time-note-input { flex: 1; }

  .error-msg {
    color: #ef4444;
    font-size: 0.8rem;
    margin: 0.25rem 0 0;
  }

  .danger-section {
    border-top: 1px solid var(--border);
    padding-top: 1rem;
    margin-bottom: 0;
  }

  .btn-delete-card {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: none;
    border: 1px solid #ef444440;
    color: #ef4444;
    border-radius: 6px;
    padding: 0.5rem 1rem;
    font-size: 0.85rem;
    cursor: pointer;
    transition: background 0.15s;
  }

  .btn-delete-card:hover {
    background: #ef444415;
  }
</style>
