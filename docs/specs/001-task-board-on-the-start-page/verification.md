# Verification — 001 Task board on the start page

**Result:** pass
**Commit:** 50d2fc0 · **Base:** 03985c9 · **Trace:** 8/8 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/task-board.test.tsx::AC-001.1 lists every returned task in order…`, `tests/tasks-api.test.ts::AC-001.1 returns the tasks in the order the API returned them` | `lib/tasks-api.ts:54`, `app/_components/task-board.tsx:148-161`, `app/page.tsx:9` | non-alphabetical order kept, title plus `YYYY-MM-DD` or "No due date" asserted per item; URL `${API_URL}/tasks` asserted; `due_date` rendered unparsed in `<time dateTime>` |
| AC-001.2 | met | `tests/task-board.test.tsx::AC-001.2 shows 'No tasks yet.' and the create form…` | `app/_components/task-board.tsx:145-146`, `:83-118` | asserts the text, the Title field, `type="date"` due date and the "Add task" button |
| AC-001.3 | met | `tests/task-board.test.tsx::AC-001.3 sends title and due_date…`, `tests/actions.test.ts::AC-001.3 trims the title…`, `tests/tasks-api.test.ts::AC-001.3 posts exactly title and due_date…` | `app/actions.ts:11`, `lib/tasks-api.ts:78-87`, `app/_components/task-board.tsx:55-61` | POST body equals `{"title":"Write report","due_date":"2027-01-15"}`, task appended in the list, "No tasks yet." gone, both fields `""`; no reload (client state append) |
| AC-001.4 | met | `tests/task-board.test.tsx::AC-001.4 sends due_date null…`, `::AC-001.4 works through the real server action as well`, `tests/actions.test.ts::AC-001.4 sends null for an empty due date` | `app/actions.ts:11`, `app/_components/task-board.tsx:152-153` | body `due_date: null`; new task is the last of two items and shows "No due date" |
| AC-001.5 | met | `tests/task-board.test.tsx::AC-001.5 shows the title message and sends no POST…` (empty, whitespace-only, 201 chars), `::AC-001.5 accepts exactly 200 characters after trimming`, `tests/task-validation.test.ts::AC-001.5 rejects/accepts …`, `tests/actions.test.ts::AC-001.5 rejects title …` | `lib/task-validation.ts:9-12`, `app/_components/task-board.tsx:42-46`, `:91-101`, `app/actions.ts:10` | message text, Title `aria-invalid="true"`, both values kept, zero POST calls asserted; 200-after-trim boundary accepted |
| AC-001.6 | met | `tests/task-board.test.tsx::AC-001.6 shows the title message and keeps values when POST answers 422 naming title`, `tests/tasks-api.test.ts::AC-001.6 maps a 422 whose loc ends in title…`, `tests/task-validation.test.ts::AC-001.6 …` | `lib/tasks-api.ts:91-103`, `app/_components/task-board.tsx:62-64` | message at `#task-title-error`, `aria-describedby` on Title, values kept, no save error, list unchanged |
| AC-001.7 | met | `tests/task-board.test.tsx::AC-001.7 shows the load error instead of the list when GET /tasks gives %s` (503, 500, non-array, non-JSON, network error), `::AC-001.7 … API_URL is not set`, `tests/tasks-api.test.ts::AC-001.7 returns ok:false for %s` (503, malformed item, object, timeout) | `lib/tasks-api.ts:40-66`, `app/_components/task-board.tsx:140-144` | text shown, no list, no "No tasks yet.", form still present; 5 s signal set at `lib/tasks-api.ts:51` (presence asserted, value not) |
| AC-001.8 | met | `tests/task-board.test.tsx::AC-001.8 shows the save error and keeps values when POST /tasks gives %s` (503, 422 due_date, non-JSON 502, network error), `::AC-001.8 … load-error state`, `tests/tasks-api.test.ts::AC-001.8 maps %s to error save`, `::AC-001.8 … API_URL is unset` | `lib/tasks-api.ts:72-108`, `app/_components/task-board.tsx:49-53`, `:65-67` | save text shown, both values kept, no title message, list unchanged; a timeout takes the same `catch` path as the network-error case (`lib/tasks-api.ts:105`), 5 s signal at `:83` |

## Non-goals

The spec lists none. The template-owned layout (`app/layout.tsx`: skip link, `SiteHeader`, `SiteFooter`, `HydrationMarker`) is unchanged; `app/globals.css` only adds the `--danger` token and new board classes, no header/footer/navigation rule changed. ✔

## Deviations from the plan

- `tests/actions.test.ts` is in no task's `files`: an acceptance test written in the red phase (commit `af406eb`); acceptable.
- `contract/001-persistent-tasks-and-web-task-board.json`, `docs/backlog.md`, `docs/specs/001-…/{spec,plan,design,ux}.md` are in no task's `files`: written by the spec/plan tooling; acceptable.
- `TaskBoard` renders `main#main-content` and the `h1` itself instead of `app/page.tsx` (plan t4 notes); the rendered structure is the same as design.md "Rendered page" and `tests/page.test.tsx` asserts it; acceptable.
- t3 was merged into t4 (recorded in plan.md); all tasks `done: true`. ✔
- ux.md S1: every state (success, empty, load error, saving, saved with "Task added." status, title invalid, save error) is present in `app/_components/task-board.tsx`. ✔

## Contract

`lib/tasks-api.ts` matches design.md and spec "Contract": `GET`/`POST ${API_URL}/tasks`, `Accept`/`Content-Type: application/json`, body with exactly `title` and `due_date`, 5 s timeout, `cache: "no-store"`, `422` on `loc[-1] === "title"` → title error, everything else → save error; API `detail` only logged. `tests/contract/adapter.ts` wires the contract check to `validateTaskBody` and `TaskBoard`. ✔

## Smoke

- `e2e/smoke.spec.ts` — "the root page loads at the base URL @smoke" (pre-existing) checks any `h1`, so it passes without the board; the feature's read-only check is the new "the task list loads without an error @smoke".

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
