# Board

A local-first Kanban board built with Svelte and TypeScript. All data is stored in the browser via IndexedDB — no server, no account, no sign-up.

## Features

- Multiple boards with custom colors, starring, and archiving
- Lists and cards with drag-and-drop reordering (within and across lists)
- Card details: description, checklist, due date, priority, label, and time tracking
- **Zen mode** — a cross-board focus view of your cards
- Command palette (search) for quickly jumping to boards and cards
- Light and dark theme
- Fully offline, data persisted locally with IndexedDB (via Dexie)

## Getting started

```bash
npm install
npm run build
npm start
```

This builds the app into `public/build` and serves the `public` directory at `http://localhost:3000`.

For active development, use Rollup's watch mode instead of `npm run build`:

```bash
npx rollup -c -w
```

Then in a separate terminal, run `npm start` to serve the app.

## Tech stack

- [Svelte](https://svelte.dev/) + TypeScript
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [Dexie](https://dexie.org/) (IndexedDB wrapper) for local persistence
- [Rollup](https://rollupjs.org/) for bundling
- [Sortable.js](https://sortablejs.github.io/Sortable/) for drag-and-drop

## Demo
[Demo Website](https://task-board.andyfransisko.com)

## License

MIT — see [LICENSE](LICENSE).
