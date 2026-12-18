# Design — 001 Task board on the start page

## Decisions

- The Task API is called from the server only, through one module `lib/tasks-api.ts`: the page (an async Server Component) reads the list, a Server Action creates a task. The browser never sees `API_URL` and never calls the Task API (spec "Notes for this repo").
- The create goes through a Server Action called from the client form's `onSubmit` handler (not a route handler and not `<form action>`): the client runs the title check first and calls nothing when it fails, so no `POST /tasks` is sent (AC-001.5), and the action returns a typed result the form maps to its states without a reload (AC-001.3, AC-001.4).
- The title check lives in one pure module `lib/task-validation.ts` imported by both the client form and the Server Action (the action re-checks before calling the API), so the contract check, the form and the server cannot disagree on the 1..200-after-trim rule.
- The client keeps the list in state, seeded from the server's result; a `201` appends the returned task. No `router.refresh()`: the board shows what the API returned, in order, and a refresh would re-fetch the whole list for every create.
- `due_date` is carried as the API's string end to end and rendered in `<time dateTime>` unchanged; it is never parsed into a `Date` (spec note, AC-001.1).
- Every fetch uses `AbortSignal.timeout(5000)` and `cache: "no-store"`; no retry (spec Timeouts). The page is `dynamic = "force-dynamic"` so the list is read per request, never at build time.
- `/api/ready` stays independent of the Task API: an API outage must show the load-error text (AC-001.7), not take the web pods out of the Service.
- No `server-only` package: `lib/tasks-api.ts` is imported only by `app/page.tsx` and `app/actions.ts`; adding a dependency for one guard is not worth a manifest task.
- `FeatureCard` and `icons` are deleted with the template page (UX S1): nothing else uses them and, under the `app/**` coverage include, unused files would pull coverage below the 80% gate.
- No ADR: the server-only call pattern is fixed by the system plan; everything else is local to this feature.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/task-validation.ts` | texts, `validateTitle`, `validateTaskBody` (pure, client-safe) | new |
| `lib/tasks-api.ts` | `listTasks`, `createTask`: fetch with 5 s timeout, response checks, logging | new |
| `app/actions.ts` | `"use server"` `createTaskAction`: re-check title, call `createTask` | new |
| `app/_components/task-board.tsx` | `"use client"` form + list + all S1 states, focus, live regions | new |
| `app/page.tsx` | async Server Component: `listTasks()` then `<TaskBoard>` | changed (template content replaced) |
| `app/globals.css` | `--danger` token (light/dark), form, message, list styles, `.visually-hidden` | changed |
| `app/_components/feature-card.tsx`, `app/_components/icons.tsx` | — | deleted |
| `tests/contract/adapter.ts` | wires the contract check to `validateTaskBody` and `TaskBoard` | changed |

## Contract

### Upstream (consumed, binding from the system plan)

`GET ${API_URL}/tasks` and `POST ${API_URL}/tasks` exactly as in spec.md "Contract"; `API_URL` has no trailing slash. Request headers: `Accept: application/json`; POST adds `Content-Type: application/json`.

### Module interfaces (testers write against these)

```ts
// lib/task-validation.ts  (no imports from node or next; safe in the browser)
export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters.";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Try again.";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Try again later.";
export const EMPTY_MESSAGE = "No tasks yet.";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;
/** TITLE_MESSAGE when title.trim() has 0 or more than 200 characters, else undefined. */
export function validateTitle(title: string): string | undefined;
/** Contract-check form: {} when valid, { title: TITLE_MESSAGE } when title is absent, not a string, or fails validateTitle. */
export function validateTaskBody(body: Record<string, unknown>): Record<string, string>;

// lib/tasks-api.ts  (server only)
export type Task = { id: string; title: string; due_date: string | null };
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" }   // 422 whose detail has an entry with loc ending in "title"
  | { ok: false; error: "save" };   // everything else
export async function listTasks(): Promise<ListResult>;
export async function createTask(input: { title: string; due_date: string | null }): Promise<CreateResult>;

// app/actions.ts
"use server";
export type CreateTaskInput = { title: string; due_date: string };     // due_date "" = none
export async function createTaskAction(input: CreateTaskInput): Promise<CreateResult>;

// app/_components/task-board.tsx
"use client";
export function TaskBoard(props: {
  initial: ListResult;
  create: (input: CreateTaskInput) => Promise<CreateResult>;   // the page passes createTaskAction
}): JSX.Element;

// app/page.tsx
export const dynamic = "force-dynamic";
export default async function HomePage(): Promise<JSX.Element>;  // render(await HomePage()) in tests
```

### Behaviour of `listTasks` (AC-001.1, AC-001.2, AC-001.7)

- `API_URL` unset or empty → `{ ok: false }`, logs `error` "API_URL is not set"; no fetch.
- `fetch(`${API_URL}/tasks`, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(5000) })`.
- `{ ok: true, tasks }` only for status `200` with a body that parses as a JSON array whose every item has `id: string`, `title: string`, `due_date: string | null`; order kept as returned.
- Anything else (other status incl. `503`, non-JSON, not an array, a malformed item, network error, timeout) → `{ ok: false }`, logs `warn` "task list failed" with `{ status?, detail?, error? }` (`detail` is the API's `detail` when the body has one; never shown on the page).

### Behaviour of `createTask` (AC-001.3, AC-001.4, AC-001.6, AC-001.8)

- `API_URL` unset → `{ ok: false, error: "save" }` with an `error` log; no fetch.
- `fetch(`${API_URL}/tasks`, { method: "POST", cache: "no-store", body: JSON.stringify({ title, due_date }), signal: AbortSignal.timeout(5000) })`; the body has exactly the keys `title` and `due_date`.
- `201` with a body that is a valid task → `{ ok: true, task }`.
- `422` with `detail` an array containing an entry whose `loc` is an array with last element `"title"` → `{ ok: false, error: "title" }`.
- Anything else (`422` naming only `due_date` or with no usable `detail`, `201` with an invalid body, `503`, any other status, non-JSON, network error, timeout) → `{ ok: false, error: "save" }`.
- Every non-`ok` result logs `warn` "task create failed" with `{ status?, detail?, error? }`.

### Behaviour of `createTaskAction`

- `validateTitle(input.title)` fails → `{ ok: false, error: "title" }` without calling `createTask`.
- Else `createTask({ title: input.title.trim(), due_date: input.due_date === "" ? null : input.due_date })`. For AC-001.3 this sends `{"title": "Write report", "due_date": "2027-01-15"}`; for AC-001.4 `due_date: null`.

### Rendered page (S1 in ux.md is binding for structure, texts and a11y)

- `main#main-content` > `h1` "Task board"; `section[aria-labelledby]` with `h2` "New task" and `form[noValidate][aria-labelledby]`; `section[aria-labelledby]` with `h2` "Tasks".
- Controls: `input#task-title[name=title]` labelled "Title" (no `required`, no `maxLength`); `input#task-due-date[type=date][name=due_date]` labelled "Due date (optional)"; `button[type=submit]` "Add task" / "Adding task…" (disabled while saving).
- Field message: element `#task-title-error` with `role="alert"` and text exactly `TITLE_MESSAGE` (the decorative "!" sits in a sibling `aria-hidden` span, not in the same text node); while shown the title input has `aria-invalid="true"` and `aria-describedby="task-title-error"`.
- Form message: element `#task-form-error`, `role="alert"`, text exactly `SAVE_ERROR_MESSAGE`.
- Tasks section holds exactly one of: `ol` of `li` (title, then `<time dateTime={due_date}>{due_date}</time>` or the text `NO_DUE_DATE`); a `p` with `EMPTY_MESSAGE`; a `p[role=alert]` with `LOAD_ERROR_MESSAGE`.
- Visually hidden `role="status"` `aria-live="polite"` region: "Task added." after a `201`, empty otherwise.
- Submit sequence: clear both messages → `validateTitle` (fail: field message, focus Title, no `create` call) → saving state → `await create(...)` → `ok`: append, empty both fields, focus Title, status "Task added."; `error: "title"`: field message, focus Title; `error: "save"`: form message, focus stays on the button. Values are kept on every failure. A rejected `create` promise is treated as `"save"`.
- A `201` while the board is in the load-error state appends to a fresh list (the load-error text is replaced by the list).

## Testing seam

Acceptance tests stub `globalThis.fetch` (Vitest `vi.stubGlobal`) and set `process.env.API_URL`, then `render(await HomePage())` or render `TaskBoard` with `create = createTaskAction`; the stubbed fetch is the Task API boundary, so "no `POST /tasks` is sent" is asserted on the stub's calls. No e2e stub API is needed for the criteria; `e2e/home.spec.ts` runs with `API_URL` unset and sees the load-error state.

## Configuration

`API_URL` (required in deployment; set by the system's gitops repo to `http://taskboard51-api`). Documented in `docs/env-vars.md`. Unset locally means the board shows the load-error text and saves fail with the save-error text.
