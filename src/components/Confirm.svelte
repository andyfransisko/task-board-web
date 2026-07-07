<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import Modal from './Modal.svelte';

  export let title: string = 'Are you sure?';
  export let message: string = 'This action cannot be undone.';
  export let confirmLabel: string = 'Delete';
  export let cancelLabel: string = 'Cancel';
  export let danger: boolean = true;

  const dispatch = createEventDispatcher();
</script>

<Modal {title} on:close={() => dispatch('cancel')}>
  <p class="confirm-msg">{message}</p>
  <div class="confirm-actions">
    <button class="btn-cancel" on:click={() => dispatch('cancel')}>{cancelLabel}</button>
    <button class="btn-confirm" class:danger on:click={() => dispatch('confirm')}>
      {confirmLabel}
    </button>
  </div>
</Modal>

<style>
  .confirm-msg {
    color: var(--text-secondary);
    margin: 0 0 1.25rem;
    line-height: 1.5;
  }
  .confirm-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
  }
  .btn-cancel {
    padding: 0.5rem 1.25rem;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
    font-size: 0.9rem;
    transition: background 0.15s;
  }
  .btn-cancel:hover {
    background: var(--bg-hover);
  }
  .btn-confirm {
    padding: 0.5rem 1.25rem;
    border-radius: 8px;
    border: none;
    background: #3b82f6;
    color: white;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 500;
    transition: opacity 0.15s;
  }
  .btn-confirm.danger {
    background: #ef4444;
  }
  .btn-confirm:hover {
    opacity: 0.85;
  }
</style>
