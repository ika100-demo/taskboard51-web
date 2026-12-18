"use server";

import { validateTitle } from "@/lib/task-validation";
import { createTask } from "@/lib/tasks-api";
import type { CreateResult } from "@/lib/tasks-api";

export type CreateTaskInput = { title: string; due_date: string };

export async function createTaskAction(input: CreateTaskInput): Promise<CreateResult> {
  if (validateTitle(input.title)) return { ok: false, error: "title" };
  return createTask({ title: input.title.trim(), due_date: input.due_date === "" ? null : input.due_date });
}
