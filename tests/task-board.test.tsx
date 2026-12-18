import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { TaskBoard } from "@/app/_components/task-board";
import HomePage from "@/app/page";
import { LOAD_ERROR_MESSAGE, SAVE_ERROR_MESSAGE, TITLE_MESSAGE } from "@/lib/task-validation";

type Task = { id: string; title: string; due_date: string | null };
type Handler = (url: string, init: RequestInit | undefined) => Response | Promise<Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;

function stubApi(get: Handler, post: Handler = () => json({}, 500)) {
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    return (init?.method ?? "GET") === "POST" ? post(url, init) : get(url, init);
  });
  vi.stubGlobal("fetch", fetchMock);
}

const posts = () => fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "POST");
const postBodies = () => posts().map(([, init]) => JSON.parse(String((init as RequestInit).body)) as unknown);

async function openBoard() {
  render(await HomePage());
}
const titleInput = () => screen.getByLabelText("Title") as HTMLInputElement;
const dueInput = () => screen.getByLabelText("Due date (optional)") as HTMLInputElement;
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Add task" }));
function fill(title: string, due = "") {
  fireEvent.change(titleInput(), { target: { value: title } });
  fireEvent.change(dueInput(), { target: { value: due } });
}

beforeEach(() => {
  process.env.API_URL = "http://api.test";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.API_URL;
});

describe("task board: list", () => {
  it("AC-001.1 lists every returned task in order with its due date or 'No due date'", async () => {
    const tasks: Task[] = [
      { id: "1", title: "Second alphabetically", due_date: "2027-01-15" },
      { id: "2", title: "Alpha", due_date: null },
      { id: "3", title: "Zed", due_date: "2026-12-31" },
    ];
    stubApi(() => json(tasks));
    await openBoard();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Second alphabetically");
    expect(items[0]).toHaveTextContent("2027-01-15");
    expect(items[1]).toHaveTextContent("Alpha");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("Zed");
    expect(items[2]).toHaveTextContent("2026-12-31");
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://api.test/tasks");
  });

  it("AC-001.2 shows 'No tasks yet.' and the create form when the list is empty", async () => {
    stubApi(() => json([]));
    await openBoard();
    expect(screen.getByText("No tasks yet.")).toBeInTheDocument();
    expect(titleInput()).toBeInTheDocument();
    expect(dueInput()).toHaveAttribute("type", "date");
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});

describe("task board: create", () => {
  it("AC-001.3 sends title and due_date, appends the returned task and empties both fields", async () => {
    stubApi(
      () => json([]),
      () => json({ id: "n1", title: "Write report", due_date: "2027-01-15" }, 201),
    );
    await openBoard();
    fill("  Write report ", "2027-01-15");
    submit();
    await screen.findByText("Write report");
    expect(postBodies()).toEqual([{ title: "Write report", due_date: "2027-01-15" }]);
    expect(String(posts()[0][0])).toBe("http://api.test/tasks");
    const item = within(screen.getByRole("list")).getByRole("listitem");
    expect(item).toHaveTextContent("2027-01-15");
    expect(screen.queryByText("No tasks yet.")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(titleInput().value).toBe("");
      expect(dueInput().value).toBe("");
    });
  });

  it("AC-001.4 sends due_date null for an empty date and shows 'No due date'", async () => {
    stubApi(
      () => json([{ id: "o", title: "Old", due_date: "2026-01-01" }]),
      () => json({ id: "n2", title: "No date", due_date: null }, 201),
    );
    await openBoard();
    fill("No date", "");
    submit();
    const created = await screen.findByText("No date");
    expect(postBodies()).toEqual([{ title: "No date", due_date: null }]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[1]).toContainElement(created);
    expect(items[1]).toHaveTextContent("No due date");
  });

  it("AC-001.4 works through the real server action as well", async () => {
    stubApi(
      () => json([]),
      () => json({ id: "n3", title: "Via action", due_date: null }, 201),
    );
    render(<TaskBoard initial={{ ok: true, tasks: [] }} create={createTaskAction} />);
    fill("Via action");
    submit();
    await screen.findByText("Via action");
    expect(postBodies()).toEqual([{ title: "Via action", due_date: null }]);
  });
});

describe("task board: title validation", () => {
  it.each([
    ["empty", ""],
    ["whitespace-only", "   "],
    ["longer than 200 characters", "x".repeat(201)],
  ])("AC-001.5 shows the title message and sends no POST for a title that is %s", async (_name, title) => {
    stubApi(() => json([]));
    await openBoard();
    fill(title, "2027-01-15");
    submit();
    const msg = await screen.findByText(TITLE_MESSAGE);
    expect(msg).toBeInTheDocument();
    expect(titleInput()).toHaveAttribute("aria-invalid", "true");
    expect(titleInput().value).toBe(title);
    expect(dueInput().value).toBe("2027-01-15");
    expect(posts()).toHaveLength(0);
  });

  it("AC-001.5 accepts exactly 200 characters after trimming", async () => {
    const title = "y".repeat(200);
    stubApi(
      () => json([]),
      () => json({ id: "n4", title, due_date: null }, 201),
    );
    await openBoard();
    fill(`  ${title}  `);
    submit();
    await screen.findByText(title);
    expect(postBodies()).toEqual([{ title, due_date: null }]);
    expect(screen.queryByText(TITLE_MESSAGE)).not.toBeInTheDocument();
  });

  it("AC-001.6 shows the title message and keeps values when POST answers 422 naming title", async () => {
    stubApi(
      () => json([]),
      () => json({ detail: [{ loc: ["body", "title"], msg: "too short", type: "value_error" }] }, 422),
    );
    await openBoard();
    fill("Some title", "2027-02-02");
    submit();
    const message = await screen.findByText(TITLE_MESSAGE);
    expect(message).toBeInTheDocument();
    expect(message.id).toBe("task-title-error");
    expect(titleInput()).toHaveAttribute("aria-invalid", "true");
    expect(titleInput()).toHaveAttribute("aria-describedby", "task-title-error");
    expect(posts()).toHaveLength(1);
    expect(titleInput().value).toBe("Some title");
    expect(dueInput().value).toBe("2027-02-02");
    expect(screen.queryByText(SAVE_ERROR_MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });
});

describe("task board: API failures", () => {
  it.each([
    ["503", () => json({ detail: "db down" }, 503)],
    ["500", () => json({ detail: "boom" }, 500)],
    ["a non-array body", () => json({ tasks: [] })],
    ["a non-JSON body", () => new Response("<html>", { status: 200 })],
    [
      "a network error",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("AC-001.7 shows the load error instead of the list when GET /tasks gives %s", async (_name, get) => {
    stubApi(get as Handler);
    await openBoard();
    expect(screen.getByText(LOAD_ERROR_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText("No tasks yet.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("AC-001.7 shows the load error when API_URL is not set and calls nothing", async () => {
    delete process.env.API_URL;
    stubApi(() => json([]));
    await openBoard();
    expect(screen.getByText(LOAD_ERROR_MESSAGE)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["503", () => json({ detail: "db down" }, 503)],
    ["a 422 naming only due_date", () => json({ detail: [{ loc: ["body", "due_date"], msg: "bad", type: "date" }] }, 422)],
    ["a non-JSON body", () => new Response("oops", { status: 502 })],
    [
      "a network error",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("AC-001.8 shows the save error and keeps values when POST /tasks gives %s", async (_name, post) => {
    stubApi(() => json([]), post as Handler);
    await openBoard();
    fill("Keep me", "2027-03-03");
    submit();
    expect(await screen.findByText(SAVE_ERROR_MESSAGE)).toBeInTheDocument();
    expect(titleInput().value).toBe("Keep me");
    expect(dueInput().value).toBe("2027-03-03");
    expect(screen.queryByText(TITLE_MESSAGE)).not.toBeInTheDocument();
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
  });

  it("AC-001.8 shows the save error when the list is in its load-error state", async () => {
    stubApi(
      () => json({ detail: "db down" }, 503),
      () => json({ detail: "db down" }, 503),
    );
    await openBoard();
    fill("Still try");
    submit();
    expect(await screen.findByText(SAVE_ERROR_MESSAGE)).toBeInTheDocument();
    expect(titleInput().value).toBe("Still try");
    expect(screen.getByText(LOAD_ERROR_MESSAGE)).toBeInTheDocument();
  });
});
