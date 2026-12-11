"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { collectFieldErrors, type ActionState } from "@/lib/validations/helpers";
import { parseTaskFormData } from "@/lib/validations/task";

export type TaskActionState = ActionState & {
  taskId?: string;
};

const uuidSchema = z.string().uuid("Invalid task ID.");

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { supabase, user };
}

function revalidateTaskPaths() {
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
}

export async function createTaskAction(
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const parsed = parseTaskFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  if (parsed.data.client_id) {
    const { data: ownedClient } = await supabase
      .from("clients")
      .select("id")
      .eq("id", parsed.data.client_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedClient) {
      return { error: "Selected client was not found." };
    }
  }

  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      client_id: parsed.data.client_id,
      due_date: parsed.data.due_date,
      done: false,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidateTaskPaths();
  return {
    successMessage: "Task added.",
    taskId: created.id,
  };
}

export async function updateTaskAction(
  taskId: string,
  _prevState: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  if (!uuidSchema.safeParse(taskId).success) {
    return { error: "Invalid task ID." };
  }

  const parsed = parseTaskFormData(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = await requireUser();

  if (parsed.data.client_id) {
    const { data: ownedClient } = await supabase
      .from("clients")
      .select("id")
      .eq("id", parsed.data.client_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!ownedClient) {
      return { error: "Selected client was not found." };
    }
  }

  const { error } = await supabase
    .from("tasks")
    .update({
      title: parsed.data.title,
      client_id: parsed.data.client_id,
      due_date: parsed.data.due_date,
    })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateTaskPaths();
  return {
    successMessage: "Task updated.",
    taskId,
  };
}

export async function setTaskDoneAction(
  taskId: string,
  done: boolean
): Promise<ActionState> {
  if (!uuidSchema.safeParse(taskId).success) {
    return { error: "Invalid task ID." };
  }

  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("tasks")
    .update({ done })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateTaskPaths();
  return {
    successMessage: done ? "Task completed." : "Task reopened.",
  };
}

export async function deleteTaskAction(taskId: string): Promise<ActionState> {
  if (!uuidSchema.safeParse(taskId).success) {
    return { error: "Invalid task ID." };
  }

  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidateTaskPaths();
  return { successMessage: "Task deleted." };
}
