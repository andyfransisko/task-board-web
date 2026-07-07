export interface Board {
  id: string;
  title: string;
  color: string;
  archived: boolean;
  starred: boolean;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface List {
  id: string;
  boardId: string;
  title: string;
  position: number;
  createdAt: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface TimeEntry {
  id: string;
  duration: number; // in minutes
  note: string;
  createdAt: number;
}

export type Priority = 'none' | 'low' | 'medium' | 'high';
export type Label = 'none' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink';

export interface Card {
  id: string;
  listId: string;
  boardId: string;
  title: string;
  description: string;
  checklist: ChecklistItem[];
  dueDate: number | null;
  dueDateComplete: boolean;
  label: Label;
  priority: Priority;
  timeLog: TimeEntry[];
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface RecentBoard {
  id: string;
  viewedAt: number;
}
