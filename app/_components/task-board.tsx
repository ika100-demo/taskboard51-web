"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import type { CreateTaskInput } from "@/app/actions";
import { EMPTY_MESSAGE, LOAD_ERROR_MESSAGE, NO_DUE_DATE, SAVE_ERROR_MESSAGE, TITLE_MESSAGE, validateTitle } from "@/lib/task-validation";
import type { CreateResult, ListResult, Task } from "@/lib/tasks-api";

export type TaskBoardProps = {
  initial: ListResult;
  create: (input: CreateTaskInput) => Promise<CreateResult>;
};

type Focus = { target: "title" | "button"; n: number };

export function TaskBoard({ initial, create }: TaskBoardProps) {
  const [tasks, setTasks] = useState<Task[] | null>(initial.ok ? initial.tasks : null);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState(false);
  const [formError, setFormError] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [focus, setFocus] = useState<Focus | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!focus) return;
    (focus.target === "title" ? titleRef.current : buttonRef.current)?.focus();
  }, [focus]);

  const requestFocus = (target: Focus["target"]) => setFocus((f) => ({ target, n: (f?.n ?? 0) + 1 }));

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setFieldError(false);
    setFormError(false);
    setAnnounce("");
    if (validateTitle(title)) {
      setFieldError(true);
      requestFocus("title");
      return;
    }
    setSaving(true);
    let result: CreateResult;
    try {
      result = await create({ title, due_date: dueDate });
    } catch {
      result = { ok: false, error: "save" };
    }
    setSaving(false);
    if (result.ok) {
      const task = result.task;
      setTasks((current) => [...(current ?? []), task]);
      setTitle("");
      setDueDate("");
      setAnnounce("Task added.");
      requestFocus("title");
    } else if (result.error === "title") {
      setFieldError(true);
      requestFocus("title");
    } else {
      setFormError(true);
      requestFocus("button");
    }
  }

  return (
    <main id="main-content">
      <h1 className="section-title board-title">Task board</h1>

      <section className="section board-panel" aria-labelledby="new-task-title">
        <h2 id="new-task-title" className="section-title">
          New task
        </h2>
        <form noValidate aria-labelledby="new-task-title" onSubmit={onSubmit} className="task-form">
          <label htmlFor="task-title" className="field-label">
            Title
          </label>
          <input
            id="task-title"
            name="title"
            type="text"
            className="field-input"
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={fieldError ? "true" : undefined}
            aria-describedby={fieldError ? "task-title-error" : undefined}
          />
          <div className="message-slot">
            {fieldError && (
              <p className="message">
                <span aria-hidden="true">!</span>
                <span id="task-title-error" role="alert">
                  {TITLE_MESSAGE}
                </span>
              </p>
            )}
          </div>
          <label htmlFor="task-due-date" className="field-label">
            Due date (optional)
          </label>
          <input
            id="task-due-date"
            name="due_date"
            type="date"
            className="field-input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <div>
            <button type="submit" className="btn btn-primary" ref={buttonRef} disabled={saving}>
              {saving ? "Adding task…" : "Add task"}
            </button>
          </div>
          <div className="message-slot">
            {formError && (
              <p className="message">
                <span aria-hidden="true">!</span>
                <span id="task-form-error" role="alert">
                  {SAVE_ERROR_MESSAGE}
                </span>
              </p>
            )}
          </div>
        </form>
        <div className="visually-hidden" role="status" aria-live="polite">
          {announce}
        </div>
      </section>

      <section className="section" aria-labelledby="tasks-title">
        <h2 id="tasks-title" className="section-title">
          Tasks
        </h2>
        {tasks === null ? (
          <p className="message" role="alert">
            <span aria-hidden="true">!</span>
            <span>{LOAD_ERROR_MESSAGE}</span>
          </p>
        ) : tasks.length === 0 ? (
          <p className="muted">{EMPTY_MESSAGE}</p>
        ) : (
          <ol className="task-list">
            {tasks.map((task) => (
              <li key={task.id} className="task-row">
                <span className="task-title">{task.title}</span>
                {task.due_date === null ? (
                  <span className="task-due">{NO_DUE_DATE}</span>
                ) : (
                  <time className="task-due" dateTime={task.due_date}>
                    {task.due_date}
                  </time>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
