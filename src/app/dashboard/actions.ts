"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

const toggleSchema = z.object({ taskId: z.string().uuid(), done: z.boolean() });

export async function setTaskDone(taskId: string, done: boolean) {
  await requireUser();
  const parsed = toggleSchema.safeParse({ taskId, done });
  if (!parsed.success) return { error: "Invalid task" };
  const supabase = await createClient();
  // RLS ensures the user can only edit tasks for businesses they can edit.
  const { error } = await supabase.from("tasks").update({ status: done ? "done" : "todo" }).eq("id", parsed.data.taskId);
  if (error) return { error: "Could not update the task." };
  revalidatePath("/dashboard");
  return {};
}
