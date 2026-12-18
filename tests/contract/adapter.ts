// Project-owned: wire this to your form so the contract check (tests/contract.test.ts) can drive it (spec 110).
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter } from "@/lib/contract/engine";
import { validateTaskBody } from "@/lib/task-validation";

// The contract feeds `loc` as the plain dotted field name; the API sends it as a path array (["body", "title"]).
function withPathLoc(body: unknown): unknown {
  if (typeof body !== "object" || body === null || !("detail" in body) || !Array.isArray(body.detail)) return body;
  const detail = body.detail.map((item: unknown) =>
    typeof item === "object" && item !== null && "loc" in item && typeof item.loc === "string"
      ? { ...item, loc: ["body", ...item.loc.split(".")] }
      : item,
  );
  return { ...body, detail };
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "Write report", due_date: null }),
  validate: (_endpoint, body) => validateTaskBody(body),
  showResponse: async (_endpoint, response) => {
    const previousUrl = process.env.API_URL;
    process.env.API_URL = "http://api.test";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(withPathLoc(response.body)), {
            status: response.status,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    try {
      render(createElement(TaskBoard, { initial: { ok: true, tasks: [] }, create: createTaskAction }));
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Write report" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        if (!document.getElementById("task-title-error") && !document.getElementById("task-form-error")) {
          throw new Error("no message shown yet");
        }
      });
      const fieldText = document.getElementById("task-title-error")?.textContent ?? "";
      const formText = document.getElementById("task-form-error")?.textContent ?? "";
      const fields: Record<string, string> = fieldText ? { title: fieldText } : {};
      return {
        fields,
        ...(formText ? { form: formText } : {}),
      };
    } finally {
      cleanup();
      vi.unstubAllGlobals();
      if (previousUrl === undefined) delete process.env.API_URL;
      else process.env.API_URL = previousUrl;
    }
  },
};
