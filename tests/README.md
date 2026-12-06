# Tests

Run these before and after every change. A new feature should come with a test in the folder that fits it.

| Folder | What it covers | Needs | Command |
| --- | --- | --- | --- |
| `unit/` | Plain functions in `src/lib`: tags, tasks, dates, the API client (with a fake `fetch`), the palette's contrast | Nothing | `npm test` |
| `components/` | Components and hooks rendered with React Native Testing Library: Markdown, the bottom sheet, the memo cache, checklist ticks | Nothing | `npm test` |
| `api/` | The app's API client against a real Memos server: sign-in, tags, the Open tasks filter, pin, archive, delete, comments, reactions | The Docker server in `dev/` | `npm run test:api` |

```bash
npm test
```

```bash
npm run dev:server && npm run dev:seed && npm run test:api
```

Other ways to run them:

- `npm run test:watch` reruns the unit and component tests as you save.
- `npm test -- tests/unit/tasks` runs a single file. Add `-t "checks an open task"` to run a single test.
- `npm run test:all` runs everything, including the API tests.

The API tests sign in as `demo` (from `dev/seed.mjs`), create memos tagged with a unique `#apitest…` tag, and
delete them at the end. To use another server or account, set `MEMOS_URL`, `MEMOS_USER` and `MEMOS_PASSWORD`, and use
a throwaway account.

GitHub Actions runs lint, typecheck and all three folders on every push ([workflow](../.github/workflows/tests.yml)).

## Writing a test

- Name files `*.test.ts` or `*.test.tsx`. Never put tests in `src/app/`, because every file there becomes a screen.
- Import app code with the `@/` alias, as the app does: `import { toggleTask } from "@/lib/tasks"`.
- Rendering is async in React Native Testing Library 14: `await render(...)` and `await fireEvent.press(...)`.
- Find elements the way a screen reader would: `getByRole("checkbox", { name: "Eggs" })` and
  `getByLabelText("Tag home")`. Not finding a button by its role usually means it is missing an accessibility label.
- When a fix closes a bug, add a test that would have caught it. `components/memo-cache.test.tsx` does this for
  memos that stayed in "Open tasks".
- In `api/`, create memos with `createMemo` from `api/server.ts` so they are cleaned up, and include `RUN_TAG` in
  their content so filters only see this run's memos.
