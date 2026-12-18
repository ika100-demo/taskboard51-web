import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask, listTasks } from "@/lib/tasks-api";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env.API_URL = "http://api.test";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.API_URL;
});

describe("listTasks", () => {
  it("AC-001.1 returns the tasks in the order the API returned them", async () => {
    const tasks = [
      { id: "b", title: "B", due_date: null },
      { id: "a", title: "A", due_date: "2027-01-15" },
    ];
    const fetchMock = vi.fn(async () => json(tasks));
    vi.stubGlobal("fetch", fetchMock);
    expect(await listTasks()).toEqual({ ok: true, tasks });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeDefined();
  });

  it.each([
    ["503", () => json({ detail: "x" }, 503)],
    ["a malformed item", () => json([{ id: 1, title: "A", due_date: null }])],
    ["an object", () => json({})],
    [
      "a timeout",
      () => {
        throw new DOMException("timed out", "TimeoutError");
      },
    ],
  ])("AC-001.7 returns ok:false for %s", async (_n, handler) => {
    vi.stubGlobal("fetch", vi.fn(async () => handler()));
    expect(await listTasks()).toEqual({ ok: false });
  });
});

describe("createTask", () => {
  it("AC-001.3 posts exactly title and due_date and returns the created task", async () => {
    const task = { id: "1", title: "Write report", due_date: "2027-01-15" };
    const fetchMock = vi.fn(async () => json(task, 201));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTask({ title: "Write report", due_date: "2027-01-15" })).toEqual({ ok: true, task });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe("http://api.test/tasks");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ title: "Write report", due_date: "2027-01-15" });
  });

  it("AC-001.6 maps a 422 whose loc ends in title to error title", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ detail: [{ loc: ["body", "title"], msg: "m", type: "value_error" }] }, 422)),
    );
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "title" });
  });

  it.each([
    ["422 naming due_date", () => json({ detail: [{ loc: ["body", "due_date"], msg: "m", type: "t" }] }, 422)],
    ["503", () => json({ detail: "db" }, 503)],
    ["201 with an invalid body", () => json({ nope: true }, 201)],
    [
      "a network error",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("AC-001.8 maps %s to error save", async (_n, handler) => {
    vi.stubGlobal("fetch", vi.fn(async () => handler()));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "save" });
  });

  it("AC-001.8 returns error save without calling fetch when API_URL is unset", async () => {
    delete process.env.API_URL;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTask({ title: "x", due_date: null })).toEqual({ ok: false, error: "save" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
