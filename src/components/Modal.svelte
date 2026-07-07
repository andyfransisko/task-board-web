<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  export let title: string = '';
  export let width: string = '420px';

  const dispatch = createEventDispatcher();

  function close() {
    dispatch('close');
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') close();
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<div class="modal-overlay" on:click|self={close} role="dialog" aria-modal="true">
  <div class="modal-box" style="max-width:{width}">
    {#if title}
      <div class="modal-header">
        <h2 class="modal-title">{title}</h2>
        <button class="modal-close" on:click={close} aria-label="Close">✕</button>
      </div>
    {:else}
      <button class="modal-close-abs" on:click={close} aria-label="Close">✕</button>
    {/if}
    <div class="modal-body">
      <slot />
    </div>
  </div>
</div>

<style>
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: var(--bg-modal);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 1rem;
  }
  .modal-box {
    background: var(--bg-primary);
    border-radius: 12px;
    box-shadow: 0 20px 60px var(--shadow);
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
  }
  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.25rem 1.5rem 0;
  }
  .modal-title {
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }
  .modal-close {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 1rem;
    padding: 0.25rem 0.5rem;
    border-radius: 6px;
    line-height: 1;
    transition: background 0.15s, color 0.15s;
  }
  .modal-close:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
  }
  .modal-close-abs {
    position: absolute;
    top: 0.75rem;
    right: 0.75rem;
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 1rem;
    padding: 0.25rem 0.5rem;
    border-radius: 6px;
    transition: background 0.15s, color 0.15s;
    z-index: 1;
  }
  .modal-close-abs:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
  }
  .modal-body {
    padding: 1.25rem 1.5rem 1.5rem;
  }
</style>
