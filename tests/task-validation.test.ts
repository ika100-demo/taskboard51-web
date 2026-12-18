import { describe, expect, it } from "vitest";

import { TITLE_MESSAGE, validateTaskBody, validateTitle } from "@/lib/task-validation";

describe("task title validation", () => {
  it.each([[""], ["   "], ["\t\n "], ["x".repeat(201)], [` ${"x".repeat(201)} `]])(
    "AC-001.5 rejects %j with the title message",
    (title) => {
      expect(validateTitle(title)).toBe(TITLE_MESSAGE);
      expect(validateTaskBody({ title })).toEqual({ title: TITLE_MESSAGE });
    },
  );

  it.each([["a"], ["x".repeat(200)], [`  ${"x".repeat(200)}  `], ["Write report"]])(
    "AC-001.5 accepts %j",
    (title) => {
      expect(validateTitle(title)).toBeUndefined();
      expect(validateTaskBody({ title })).toEqual({});
    },
  );

  it("AC-001.6 treats an absent or non-string title as the title error", () => {
    expect(validateTaskBody({})).toEqual({ title: TITLE_MESSAGE });
    expect(validateTaskBody({ title: 5 })).toEqual({ title: TITLE_MESSAGE });
  });
});
