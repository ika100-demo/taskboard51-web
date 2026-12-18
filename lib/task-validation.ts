export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters.";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Try again.";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Try again later.";
export const EMPTY_MESSAGE = "No tasks yet.";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;

/** TITLE_MESSAGE when title.trim() has 0 or more than 200 characters, else undefined. */
export function validateTitle(title: string): string | undefined {
  const n = title.trim().length;
  return n < 1 || n > TITLE_MAX ? TITLE_MESSAGE : undefined;
}

/** {} when valid, { title: TITLE_MESSAGE } when title is absent, not a string, or fails validateTitle. */
export function validateTaskBody(body: Record<string, unknown>): Record<string, string> {
  const title = body.title;
  if (typeof title !== "string") return { title: TITLE_MESSAGE };
  const message = validateTitle(title);
  return message ? { title: message } : {};
}
