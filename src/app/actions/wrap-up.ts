"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getTodayISTDateString } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

const rollWorkSchema = z.object({
  contentIds: z.array(z.string().uuid()).max(100),
  taskIds: z.array(z.string().uuid()).max(100),
});

export type RollWorkResult = {
  error?: string;
  movedCount?: number;
  tomorrowYmd?: string;
};

export async function rollWorkToTomorrowAction(input: {
  contentIds: string[];
  taskIds: string[];
}): Promise<RollWorkResult> {
  const parsed = rollWorkSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid items selected to reschedule." };
  }

  const { contentIds, taskIds } = parsed.data;
  if (contentIds.length === 0 && taskIds.length === 0) {
    return { error: "Everything for today is already clear!" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const tomorrowYmd = getTodayISTDateString(1);
  let movedCount = 0;

  if (contentIds.length > 0) {
    const { data: updatedContent, error: contentError } = await supabase
      .from("content_items")
      .update({ due_date: tomorrowYmd })
      .eq("user_id", user.id)
      .in("id", contentIds)
      .select("id");

    if (contentError) {
      return { error: contentError.message };
    }
    movedCount += updatedContent?.length ?? 0;
  }

  if (taskIds.length > 0) {
    const { data: updatedTasks, error: taskError } = await supabase
      .from("tasks")
      .update({ due_date: tomorrowYmd })
      .eq("user_id", user.id)
      .in("id", taskIds)
      .select("id");

    if (taskError) {
      return { error: taskError.message };
    }
    movedCount += updatedTasks?.length ?? 0;
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/clients");

  return {
    movedCount,
    tomorrowYmd,
  };
}
