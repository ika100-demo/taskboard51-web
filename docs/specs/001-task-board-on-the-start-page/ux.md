---
spec_id: 001-task-board-on-the-start-page
spec_hash: fb3a08818ff8
---

# UX — 001 Task board on the start page

One screen: the task board replaces the template's start page at `/`. No login, no other routes, no dialogs. All texts in English, exactly as quoted below; quoted texts in the criteria must appear verbatim (no extra words inside the same text node).

The spec has no stories, so the flows below are organised by what a person does on the board (open it, add a task, fix a rejected title, meet an outage).

## Flows

### F1 Open the board

1. The person opens `/` (or clicks the brand link in the header). The server fetches `GET /tasks` (5 s timeout) before the page is sent. (AC-001.1, AC-001.2, AC-001.7)
2. With tasks: the page shows the create form, then the list of every returned task in the order returned (oldest first), each with its title and its due date `YYYY-MM-DD` or "No due date". (AC-001.1)
3. With `[]`: the page shows the create form and, in place of the list, "No tasks yet.". (AC-001.2)
4. With an unreachable API, a timeout, or any answer other than `200` with a JSON array: the page shows the create form and, in place of the list, "Tasks could not be loaded. Try again later.". The form stays usable. (AC-001.7)

### F2 Add a task with a due date

1. The person types "Write report" in Title and picks 2027-01-15 in Due date. (AC-001.3)
2. The person presses Enter in a field or activates "Add task". The button shows "Adding task…" and is disabled until the answer arrives; the fields keep their values. (AC-001.3)
3. The server sends `POST /tasks` with `{"title": "Write report", "due_date": "2027-01-15"}` (5 s timeout, no retry). (AC-001.3)
4. On `201`: the returned task appears as the last item of the list without a page reload ("No tasks yet." disappears if it was shown), both fields are emptied, and focus returns to Title so the next task can be typed. (AC-001.3)

### F3 Add a task without a due date

1. The person types a title and leaves Due date empty, then submits. (AC-001.4)
2. The server sends `POST /tasks` with `due_date` `null`. (AC-001.4)
3. On `201`: the task appears last in the list showing "No due date"; fields emptied, focus on Title. (AC-001.4)

### F4 Fix a rejected title

1. The person submits with an empty or whitespace-only title, or a title longer than 200 characters after trimming. (AC-001.5)
2. The page checks this before any request: no `POST /tasks` is sent. "Enter a title of 1 to 200 characters." appears directly under the Title field, both fields keep what was entered, focus moves to Title. (AC-001.5)
3. If the title passes the page's check but the API answers `422` with a `detail` entry whose `loc` ends in `title`, the page shows the same message at the same place and keeps the values. (AC-001.6)
4. The person corrects the title and submits again; on the next submit the message is removed first, and on `201` F2 step 4 follows. (AC-001.3, AC-001.5)

### F5 Save fails

1. The person submits a valid title; `POST /tasks` is unreachable, times out, or answers anything but `201` or a `422` naming `title` (including a `422` naming `due_date`, `503`, non-JSON). (AC-001.8)
2. The page shows "The task could not be saved. Try again." under the form's button, keeps both values, and focus stays on the button. Nothing is added to the list. (AC-001.8)
3. The person may submit again; the message is cleared on that submit. This works the same when the list is in its load-error state (F1 step 4). (AC-001.8)

## Screens

### S1 Task board — route `/`

Purpose: see all tasks and add one. Criteria: AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8.

Replaces the whole template content of `app/page.tsx` (hero, "What's included" grid, "Get started" steps): no criterion asks for it and the board is the start page. The root layout (skip link, `SiteHeader` with its Health/Ready/Metrics links, `SiteFooter`, `HydrationMarker`) stays unchanged.

Elements in order, inside `<main id="main-content">`:

1. Page heading `h1` "Task board" (`.section-title` sizing, not the large gradient `.hero-title`).
2. Section "New task" (`h2` "New task"), a form with `noValidate`:
   1. Label "Title", text input `name="title"`, full width. No `required` and no `maxLength` attribute: the browser must neither show its own bubble nor cut a long title, so the page's own message is the only feedback.
   2. Field message slot under Title: "Enter a title of 1 to 200 characters." when invalid, empty otherwise.
   3. Label "Due date (optional)", date picker `type="date"` `name="due_date"`; it yields `YYYY-MM-DD` or empty (empty is sent as `null`).
   4. Button "Add task" (`.btn .btn-primary`), type submit.
   5. Form message slot under the button: "The task could not be saved. Try again." or empty.
3. Section "Tasks" (`h2` "Tasks"), exactly one of:
   - an ordered list (`<ol>`) of tasks in the order the API returned them, new ones appended at the end; each item shows the title (wraps, never truncated) and below it, muted, the due date as the API's string unchanged in a `<time dateTime="YYYY-MM-DD">`, or the text "No due date";
   - the text "No tasks yet.";
   - the text "Tasks could not be loaded. Try again later.".

Sketch (wide screen; on narrow screens the form fields stack the same way, full width):

```
+------------------------------------------------------------+
| [T] taskboard51-web                 Health  Ready  Metrics |  SiteHeader (unchanged)
+------------------------------------------------------------+
| Task board                                         (h1)    |
|                                                            |
| +-- New task (h2) ----------------------------------------+ |
| | Title                                                  | |
| | [______________________________________________]       | |
| | ! Enter a title of 1 to 200 characters.   (when invalid)| |
| | Due date (optional)                                    | |
| | [ yyyy-mm-dd  v ]                                      | |
| | [ Add task ]                                           | |
| | ! The task could not be saved. Try again. (on failure) | |
| +--------------------------------------------------------+ |
|                                                            |
| Tasks (h2)                                                 |
| +--------------------------------------------------------+ |
| | Write report                                           | |
| | 2027-01-15                                             | |
| +--------------------------------------------------------+ |
| | Call the bank                                          | |
| | No due date                                            | |
| +--------------------------------------------------------+ |
+------------------------------------------------------------+
| SiteFooter (unchanged)                                     |
+------------------------------------------------------------+
```

Reuses: root layout, `SiteHeader`, `SiteFooter`, `HydrationMarker`; CSS `.section`, `.section-head`, `.section-title`, `.btn`, `.btn-primary`, the surface/border/radius/shadow tokens of `.card` for the form panel and list rows (without the hover lift, since rows are not interactive), `--muted` for due dates and the empty text, `:focus-visible` ring. `FeatureCard`, `icons` and the hero styles are no longer used on this page. New in `globals.css`: a danger colour token for light and dark (contrast at least 4.5:1 on `--surface`), styles for labels, inputs, the two message slots and the task list, and a visually-hidden utility class.

## States

### S1 Task board

| State | Where | What the person reads |
|---|---|---|
| Loading (initial) | whole page | Nothing partial: the server renders the page after `GET /tasks` answers or times out (at most 5 s); the browser's own loading indicator shows meanwhile. No skeleton, since the list arrives together with the page. |
| Success, tasks | Tasks section | One row per task: title, then `YYYY-MM-DD` or "No due date". (AC-001.1) |
| Empty | Tasks section | "No tasks yet." in muted text; the form above is shown as always. (AC-001.2) |
| Load error | Tasks section | "Tasks could not be loaded. Try again later." in place of the list, in the danger colour with a leading "!" mark (decorative, `aria-hidden`). No list, no "No tasks yet.", no API status or detail on the page. Form stays shown and usable. (AC-001.7) |
| Saving | form | Button text "Adding task…", button disabled (prevents a double create, since a create is not idempotent); field values stay. |
| Saved | form + list | New task appended last in the list; "No tasks yet." removed if it was there; both fields empty; previous messages cleared. A visually hidden polite status announces "Task added." (screen readers only). (AC-001.3, AC-001.4) |
| Title invalid (page check or `422` on title) | under Title | "Enter a title of 1 to 200 characters." in the danger colour with the "!" mark; Title has a danger-coloured border; both values kept; list unchanged. (AC-001.5, AC-001.6) |
| Save error | under the button | "The task could not be saved. Try again." in the danger colour with the "!" mark; both values kept; list unchanged. (AC-001.8) |

At most one of the two form messages is shown at a time; each submit clears both before the new result is shown. The title check trims leading and trailing whitespace before counting characters; the entered value itself is kept untrimmed in the field.

## Accessibility

- Headings: one `h1` "Task board"; `h2` "New task" (the form section, `aria-labelledby` its heading) and `h2` "Tasks" (the list section, `aria-labelledby` its heading). No skipped levels.
- Landmarks: the layout's skip link "Skip to content" targets `main#main-content`; the form has `aria-labelledby` pointing at "New task", so it is a named form region.
- Keyboard order: skip link, brand, Health, Ready, Metrics (layout), then Title, Due date, Add task, then the footer. Task rows hold no controls and are not focusable. Enter in Title or Due date submits.
- Labels: every control has a visible `<label for>`: "Title", "Due date (optional)". The button's name is its text "Add task" ("Adding task…" while saving).
- Field error: when shown, Title gets `aria-invalid="true"` and `aria-describedby` pointing at the message element; the message element has `role="alert"` so it is announced. Removed together when the message clears.
- Save error: the message under the button has `role="alert"`.
- Load error: the text in the Tasks section has `role="alert"` so it is announced on page load; the empty text "No tasks yet." is plain text (not an alert).
- Success: a visually hidden `role="status"` (`aria-live="polite"`) region announces "Task added." after a `201`.
- Focus after each action: after a successful create, focus moves to Title; after a title error (page check or `422`), focus moves to Title; after a save error, focus stays on "Add task" (re-enabled); after the page loads, no focus is set by the page.
- Colour independence: every error is a full sentence of text with a leading "!" mark, never only a red border or colour; "No due date" is text, not a missing value or a grey dash.
- Lists: tasks are an `<ol>` (order is meaningful); due dates use `<time dateTime>` with the API string unchanged, never parsed into a `Date`.
- Motion: no new animation; the existing `prefers-reduced-motion` rules apply.
- Contrast: body text, muted text and the new danger colour meet 4.5:1 on their backgrounds in both light and dark themes.
