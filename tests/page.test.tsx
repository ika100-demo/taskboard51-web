import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.API_URL;
});

describe("HomePage", () => {
  it("owns the main landmark the skip link targets", async () => {
    render(await HomePage());
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("renders a single level-1 heading", async () => {
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Task board"]);
  });

  it("orders the sections New task, then Tasks", async () => {
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["New task", "Tasks"]);
  });
});
