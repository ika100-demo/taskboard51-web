import { expect, test } from "@playwright/test";

import { gotoHydrated } from "./hydration";

test.skip(!process.env.SMOKE_BASE_URL, "SMOKE_BASE_URL not set");

// Read-only, so it runs in every environment. A smoke test that creates or changes data also carries
// @writes in its title (or { tag: "@writes" }) and then runs only in dev (#474). Open pages with gotoHydrated
// before filling or clicking: an input before hydration does a native submit and creates nothing.

test("the root page loads at the base URL @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the task list loads without an error @smoke", async ({ page }) => {
  await gotoHydrated(page, "/");
  const tasks = page.getByRole("region", { name: "Tasks" });
  await expect(tasks).toBeVisible();
  await expect(tasks.getByText("Tasks could not be loaded. Try again later.")).toHaveCount(0);
  await expect(tasks.getByRole("listitem").first().or(tasks.getByText("No tasks yet."))).toBeVisible();
});

test("a task can be added @smoke @writes", async ({ page }) => {
  const title = `smoke-${crypto.randomUUID()}`;
  await gotoHydrated(page, "/");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Add task" }).click();
  const last = page.getByRole("region", { name: "Tasks" }).getByRole("listitem").last();
  await expect(last).toContainText(title);
  await expect(last).toContainText("No due date");
});
