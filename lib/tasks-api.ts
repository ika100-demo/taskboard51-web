import { logger } from "@/lib/logger";

export type Task = { id: string; title: string; due_date: string | null };
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { ok: true; task: Task }
  | { ok: false; error: "title" }
  | { ok: false; error: "save" };

const TIMEOUT_MS = 5000;

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    (v.due_date === null || typeof v.due_date === "string")
  );
}

async function readJson(res: Response): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await res.json() };
  } catch {
    return { ok: false };
  }
}

function detailOf(body: unknown): unknown {
  return typeof body === "object" && body !== null && "detail" in body
    ? (body as { detail: unknown }).detail
    : undefined;
}

function errorText(err: unknown): string {
  return err instanceof Error ? `${err.name}: ${err.message}` : String(err);
}

export async function listTasks(): Promise<ListResult> {
  const base = process.env.API_URL;
  if (!base) {
    logger.error("API_URL is not set");
    return { ok: false };
  }
  try {
    const res = await fetch(`${base}/tasks`, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const parsed = await readJson(res);
    if (res.status === 200 && parsed.ok && Array.isArray(parsed.body) && parsed.body.every(isTask)) {
      return { ok: true, tasks: parsed.body };
    }
    logger.warn("task list failed", {
      status: res.status,
      detail: parsed.ok ? detailOf(parsed.body) : undefined,
    });
    return { ok: false };
  } catch (err) {
    logger.warn("task list failed", { error: errorText(err) });
    return { ok: false };
  }
}

export async function createTask(input: {
  title: string;
  due_date: string | null;
}): Promise<CreateResult> {
  const base = process.env.API_URL;
  if (!base) {
    logger.error("API_URL is not set");
    return { ok: false, error: "save" };
  }
  try {
    const res = await fetch(`${base}/tasks`, {
      method: "POST",
      cache: "no-store",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ title: input.title, due_date: input.due_date }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const parsed = await readJson(res);
    if (res.status === 201 && parsed.ok && isTask(parsed.body)) {
      return { ok: true, task: parsed.body };
    }
    const detail = parsed.ok ? detailOf(parsed.body) : undefined;
    logger.warn("task create failed", { status: res.status, detail });
    if (
      res.status === 422 &&
      Array.isArray(detail) &&
      detail.some(
        (e: unknown) =>
          typeof e === "object" &&
          e !== null &&
          Array.isArray((e as { loc?: unknown }).loc) &&
          (e as { loc: unknown[] }).loc.at(-1) === "title",
      )
    ) {
      return { ok: false, error: "title" };
    }
    return { ok: false, error: "save" };
  } catch (err) {
    logger.warn("task create failed", { error: errorText(err) });
    return { ok: false, error: "save" };
  }
}
