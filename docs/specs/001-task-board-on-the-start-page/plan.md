---
spec_id: 001-task-board-on-the-start-page
shape: web-nextjs
spec_hash: fb3a08818ff8
summary: Task board at / that lists tasks from the Task API and creates them through a Server Action
tasks:
- id: t1
  title: Add the shared title check and texts
  files: [lib/task-validation.ts, tests/task-validation.test.ts]
  covers: [AC-001.5]
  parallel_safe: true
  depends_on: []
  done: true
- id: t2
  title: Add the server-side Task API client
  files: [lib/tasks-api.ts, tests/tasks-api.test.ts, docs/env-vars.md]
  covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.6, AC-001.7, AC-001.8]
  parallel_safe: true
  depends_on: []
  done: true
- id: t4
  title: Replace the template start page with the task board
  files: [app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts,
    e2e/smoke.spec.ts, app/actions.ts, app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts]
  covers: [AC-001.1, AC-001.2, AC-001.7, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.8]
  parallel_safe: true
  depends_on: [t1, t2]
  done: true
---

# Plan — 001 Task board on the start page

Contract, module signatures and behaviour: [design.md](design.md). Screen, states and a11y: [ux.md](ux.md).

## t1 — Add the shared title check and texts

**Files:** lib/task-validation.ts, tests/task-validation.test.ts
**Covers:** AC-001.5
**Goal:** One pure, client-safe module with every page text and the 1..200-after-trim title rule, so the form, the Server Action and the contract check use the same rule.

**Implementation notes:**
- Export the constants and `validateTitle` / `validateTaskBody` exactly as in design.md "Module interfaces".
- `validateTitle`: `const n = title.trim().length; return n < 1 || n > TITLE_MAX ? TITLE_MESSAGE : undefined`.
- `validateTaskBody`: title absent or not a string → `{ title: TITLE_MESSAGE }`; else `validateTitle`; `due_date` is not checked (no shared rule).
- No imports from `node:*`, `next/*` or `@/lib/logger`: the client component imports this module.
- Unit tests: "", "   ", "x", 200 × "x", 201 × "x", 200 × "x" padded with spaces (valid), missing title in `validateTaskBody`.

**Done when:** `tests/task-validation.test.ts` passes; `devbox run quality` is clean.

## t2 — Add the server-side Task API client

**Files:** lib/tasks-api.ts, tests/tasks-api.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.6, AC-001.7, AC-001.8
**Goal:** `listTasks` and `createTask` that talk to `${API_URL}/tasks` with a 5 s timeout and map every answer to the typed results in design.md.

**Implementation notes:**
- Read `process.env.API_URL` per call (not at import), so tests can set it.
- `fetch` with `cache: "no-store"`, `signal: AbortSignal.timeout(5000)`, `Accept: application/json`; POST adds `Content-Type: application/json` and a body with exactly `title` and `due_date`.
- Parse JSON in a try/catch; a parse failure is a failure result, never a throw.
- `isTask(x)` guard: `id` string, `title` string, `due_date` string or `null`. List succeeds only for `200` + array of tasks; create succeeds only for `201` + task.
- `422` title detection: `Array.isArray(detail) && detail.some(e => Array.isArray(e?.loc) && e.loc.at(-1) === "title")`.
- Log failures through `@/lib/logger` (`warn`, with `status`, `detail`, `error` name); `API_URL` unset logs `error`. Never return the API's `detail` to callers.
- Neither function throws; network errors and timeouts become `{ ok: false }` / `{ ok: false, error: "save" }`.
- `docs/env-vars.md`: add `API_URL` (no default; base URL of the Task API without trailing slash; cluster value `http://taskboard51-api`, set by the gitops repo).
- Unit tests with `vi.stubGlobal("fetch", …)`: 200 array, 200 `[]`, 200 non-array, 503, non-JSON, rejected fetch, timeout (`DOMException` "TimeoutError"), 201, 422 on title, 422 on due_date, POST body shape for a date and for `null`, unset `API_URL`.

**Done when:** `tests/tasks-api.test.ts` passes; `devbox run quality` is clean.

## t4 — Replace the template start page with the task board

**Files:** app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts, app/actions.ts, app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.7, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.8
**Goal:** `/` is the task board: the server reads the list per request and hands it to `TaskBoard`; the template content and its now unused components go.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; `async` default export; `const initial = await listTasks()`; render `main#main-content` > `h1.section-title` "Task board" and `<TaskBoard initial={initial} create={createTaskAction} />`.
- Delete `app/_components/feature-card.tsx` and `app/_components/icons.tsx` (no other importer).
- `tests/page.test.tsx`: rewrite for the board (`render(await HomePage())` with stubbed `fetch` and `API_URL`): main landmark id, single `h1` "Task board", `h2`s "New task" and "Tasks" in order.
- `e2e/home.spec.ts`: expect `h1` "Task board" instead of the template heading; replace the "Check health" link test with a request to `/api/health`; keep the 404 and phone-width tests.
- `e2e/smoke.spec.ts`: keep the root-page check; add a read-only `@smoke` test that the Tasks section shows a list or "No tasks yet." and not the load-error text; add a `@smoke @writes` test that creates `smoke-<uuid>` (no due date) via `gotoHydrated` and sees it appear last with "No due date".

**Done when:** the acceptance tests for AC-001.1, AC-001.2 and AC-001.7 pass, `devbox run test` passes with the 80% coverage gate, and `devbox run quality` is clean.

**Merged from t3 — Add the create action and the task board client component** (t3's acceptance tests render HomePage(), which only t4 changes; the split left t3 unable to go green alone):

**Files:** app/actions.ts, app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8
**Goal:** The interactive board: list/empty/load-error rendering from `initial`, the create form with every state of ux.md S1, and the Server Action it calls.

**Implementation notes:**
- `app/actions.ts` (`"use server"`): `createTaskAction` per design.md (re-check with `validateTitle`, trim title, `""` → `null`, call `createTask`).
- `task-board.tsx` (`"use client"`): state `tasks` (seeded from `initial.ok ? initial.tasks : null`), `loadFailed`, `title`, `dueDate`, `saving`, `fieldError`, `formError`, `announce`.
- `onSubmit`: `preventDefault`; clear both messages; `validateTitle` (fail → field message + focus Title, return without calling `create`); set saving; `await create({ title, due_date: dueDate })` inside try/catch (reject → `"save"`); map the result as in design.md "Submit sequence".
- Focus moves in a `useEffect` keyed on the result (Title after success or title error; button after save error), so tests use `findBy`/`waitFor`.
- Markup, ids, roles, `aria-invalid`/`aria-describedby`, `noValidate`, no `required`/`maxLength`, `<ol>` and `<time dateTime>` exactly as design.md "Rendered page" and ux.md S1; the "!" mark in an `aria-hidden` span next to the message text.
- `globals.css`: `--danger` for light and dark (at least 4.5:1 on `--surface`), label/input/date styles with `:focus-visible`, invalid-input border, the two message slots, the task list rows on `.card` tokens without hover lift, `.visually-hidden`.
- `tests/contract/adapter.ts`: `base` → `{ title: "Write report", due_date: null }`; `validate` → `validateTaskBody(body)`; `showResponse` → set `API_URL`, stub `fetch` to answer `response` (JSON body), render `<TaskBoard initial={{ ok: true, tasks: [] }} create={createTaskAction} />`, type a valid title, submit, wait for a message, return `{ fields: { title: <#task-title-error text> } }` and/or `{ form: <#task-form-error text> }` (omit empty ones), then restore the stub.
- `tests/task-board.test.tsx`: unit tests for focus, the saving state (button disabled, "Adding task…"), "Task added." status, a rejected `create`, and append after a load error.

**Done when:** the acceptance tests for AC-001.3 to AC-001.6 and AC-001.8 that render `TaskBoard` pass, `tests/contract.test.ts` passes, and `devbox run quality` is clean.

