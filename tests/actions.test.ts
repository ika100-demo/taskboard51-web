import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  process.env.API_URL = "http://api.test";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.API_URL;
});

describe("createTaskAction", () => {
  it("AC-001.3 trims the title and forwards the due date", async () => {
    const fetchMock = vi.fn(async () => json({ id: "1", title: "Write report", due_date: "2027-01-15" }, 201));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createTaskAction({ title: " Write report ", due_date: "2027-01-15" });
    expect(result).toEqual({ ok: true, task: { id: "1", title: "Write report", due_date: "2027-01-15" } });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(String(init.body))).toEqual({ title: "Write report", due_date: "2027-01-15" });
  });

  it("AC-001.4 sends null for an empty due date", async () => {
    const fetchMock = vi.fn(async () => json({ id: "2", title: "T", due_date: null }, 201));
    vi.stubGlobal("fetch", fetchMock);
    await createTaskAction({ title: "T", due_date: "" });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(String(init.body))).toEqual({ title: "T", due_date: null });
  });

  it.each([[""], ["   "], ["x".repeat(201)]])("AC-001.5 rejects title %j without calling the API", async (title) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await createTaskAction({ title, due_date: "" })).toEqual({ ok: false, error: "title" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
