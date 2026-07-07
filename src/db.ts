import Dexie from 'dexie';
import type { Board, List, Card } from './types';

class BoardDB extends Dexie {
  boards!: Dexie.Table<Board, string>;
  lists!: Dexie.Table<List, string>;
  cards!: Dexie.Table<Card, string>;

  constructor() {
    super('board');
    this.version(1).stores({
      boards: 'id, archived, starred, position',
      lists: 'id, boardId, position',
      cards: 'id, listId, boardId, position',
    });
  }
}

export const db = new BoardDB();

// Safe wrapper for IndexedDB operations
export async function safeDb<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    console.error('DB error:', e);
    return fallback;
  }
}
