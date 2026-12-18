---
spec_id: 001-task-board-on-the-start-page
title: Task board on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard51-gitops:001-persistent-tasks-and-web-task-board
---

# 001 — Task board on the start page

## Problem

The Task API keeps tasks in memory: every restart or redeploy of the API loses all tasks, and with more than one API instance each instance holds and lists its own tasks. The web site is a fresh template with no task pages, so people can only reach tasks by calling the API directly. Durable storage and a task board in the browser make the taskboard usable by people, not only by API clients.

## System context

Slice of the system plan `001-persistent-tasks-and-web-task-board` in `ika100-demo/taskboard51-gitops` for `taskboard51-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks exist, when a person opens the web site's task board, then the page lists every task the Task API returns, in creation order, each showing its title and its due date as `YYYY-MM-DD` or the text "No due date" when it has none.
- **AC-001.5** Given no task exists, when a person opens the task board, then the page shows the text "No tasks yet." and the create form.
- **AC-001.6** Given the task board is open, when a person enters the title "Write report" and the due date 2027-01-15 and submits the form, then the task appears in the board's list without a manual page reload, the form is emptied, and `GET /tasks` on the Task API lists a task with `title` "Write report" and `due_date` "2027-01-15".
- **AC-001.7** Given the task board is open, when a person submits the form with an empty or whitespace-only title, or a title longer than 200 characters, then the page shows the message "Enter a title of 1 to 200 characters." at the title field, keeps the entered values, and no new task is created.
- **AC-001.8** Given the Task API is unreachable or answers an error, when a person opens the task board, then the page shows "Tasks could not be loaded. Try again later." instead of the list; and when a person submits the create form in that state, then the page shows "The task could not be saved. Try again." and keeps the entered values.

### Contract

The existing Task API contract (taskboard51-api spec 001) stays as it is (A2); this plan adds the `503` outage answer and the readiness behaviour. Both endpoints exchange `application/json`; no authentication. Base URL for the web site: env `API_URL` (`http://taskboard51-api` in the cluster; no trailing slash).

Task object: `{"id": string (UUID, server-generated, non-empty), "title": string (trimmed, 1 to 200 characters), "due_date": "YYYY-MM-DD" | null}`.

`GET /tasks`

- `200` → JSON array of task objects in creation order (oldest first), unpaged; `[]` when none is stored.
- `503` → `{"detail": string}` when the database cannot be reached.

`POST /tasks`

- Request body: `{"title": string, "due_date": "YYYY-MM-DD" | null}`. `due_date` optional (absent = `null`), a real calendar date, past dates accepted; unknown fields ignored.
- `201` → the created task object (title trimmed). The task is stored and listed by every following `GET /tasks` on any instance.
- `422` → FastAPI's native body, nothing stored: `{"detail": [{"loc": ["body", "<field>"], "msg": string, "type": string}, ...]}`, `<field>` is `title` or `due_date`.
- `503` → `{"detail": string}` when the database cannot be reached; nothing is stored.

`GET /ready` → `200 {"status": "ready"}` when the database answers, else `503`. `GET /health` stays `200` regardless of the database (liveness must not restart pods over a database outage).

The web site sends `due_date` from its date picker as `YYYY-MM-DD` or `null` and shows the returned `due_date` string unchanged.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard51-api
    consumers: [taskboard51-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: value_error
    provider: taskboard51-api
    consumers: [taskboard51-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: value_error
    provider: taskboard51-api
    consumers: [taskboard51-web]
```

The title is trimmed of leading and trailing whitespace before both length rules, on both sides: a whitespace-only title violates `title-min`. `due_date` must be `null`, absent or a real calendar date `YYYY-MM-DD`; the web site's date picker can only produce those, so it is no shared rule.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Try again."}
  shown: {taskboard51-web: fixed}
```

The web site shows its fixed text "Enter a title of 1 to 200 characters." at the title field for a `422` whose `detail` names `title` (A6, A8). Any other answer to `POST /tasks` (a `422` naming another field, `503`, any other status, a body that is not JSON, a network error or timeout) shows "The task could not be saved. Try again." and keeps the entered values. Any answer to `GET /tasks` other than `200` with a JSON array (including `503`, network errors and timeouts) shows "Tasks could not be loaded. Try again later." instead of the list. The web site logs the status and the API's `detail` through its logger; it does not put them on the page.

### Timeouts

- web → `GET /tasks`: 5 s; on timeout or connection error the board shows "Tasks could not be loaded. Try again later.". No retry.
- web → `POST /tasks`: 5 s; on timeout or connection error the form shows "The task could not be saved. Try again." and keeps the values. No automatic retry, because a create is not idempotent.
- API → PostgreSQL: connect timeout 3 s and statement timeout 3 s, so the API answers within the web site's 5 s; when either is exceeded or the connection fails, the request answers `503` with `detail`, and a create is rolled back (not stored). The API starts even when the database is down (readiness reports `503`) and recovers without a restart when it comes back.
- `/ready` checks the database with a timeout of at most 2 s.

### Contract rules

Copy: `contract/001-persistent-tasks-and-web-task-board.json`, from plan `001-persistent-tasks-and-web-task-board` at `ika100-demo/taskboard51-gitops@68316dd`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | value_error | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | value_error | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `API_URL=http://taskboard51-api`

### Notes for this repo

The board is the start page `/` (A5), texts in English as quoted (A8), no login (A9).
The site calls the Task API from the server only (Server Component for the list, a Server Action or route
handler for the create), at the base URL in env API_URL (in the cluster http://taskboard51-api); never from the browser.
Show `due_date` as the API's string; do not parse it into a Date (time-zone shifts).

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given `GET /tasks` on the Task API returns tasks, when a person opens `/`, then the page lists every returned task in the order returned, each showing its `title` and its `due_date` as `YYYY-MM-DD`, or the text "No due date" when `due_date` is `null` (system AC-001.4)
- **AC-001.2** Given `GET /tasks` returns `[]`, when a person opens `/`, then the page shows the text "No tasks yet." and the create form with a title field and a date-picker due date field (system AC-001.5)
- **AC-001.3** Given the board is open, when a person enters the title "Write report" and the due date 2027-01-15 and submits, then `POST /tasks` is sent with `{"title": "Write report", "due_date": "2027-01-15"}`, and on `201` the returned task appears in the list without a page reload and both fields are emptied (system AC-001.6)
- **AC-001.4** Given the board is open, when a person submits a title with an empty due date, then `POST /tasks` is sent with `due_date` `null` and on `201` the task appears showing "No due date" (system AC-001.6)
- **AC-001.5** Given the board is open, when a person submits an empty or whitespace-only title or a title longer than 200 characters after trimming, then the page shows "Enter a title of 1 to 200 characters." at the title field, keeps the entered values and sends no `POST /tasks` (system AC-001.7)
- **AC-001.6** Given the board is open, when `POST /tasks` answers `422` with a `detail` entry whose `loc` ends in `title`, then the page shows "Enter a title of 1 to 200 characters." at the title field and keeps the entered values (system AC-001.7)
- **AC-001.7** Given `GET /tasks` cannot be reached, times out or answers anything but `200` with a JSON array, when a person opens `/`, then the page shows "Tasks could not be loaded. Try again later." instead of the list (system AC-001.8)
- **AC-001.8** Given `POST /tasks` cannot be reached, times out or answers anything but `201` or a `422` naming `title`, when a person submits the form, then the page shows "The task could not be saved. Try again." and keeps the entered values (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-18 created from the system plan, with its criteria (spec 147)
- 2026-12-18 approved
- 2026-12-18 building
- 2026-12-18 done
