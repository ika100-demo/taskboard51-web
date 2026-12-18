import { TaskBoard } from "./_components/task-board";
import { createTaskAction } from "./actions";
import { listTasks } from "@/lib/tasks-api";

export const dynamic = "force-dynamic";

// TaskBoard renders the main landmark and the h1 "Task board" itself.
export default async function HomePage() {
  const initial = await listTasks();
  return <TaskBoard initial={initial} create={createTaskAction} />;
}
