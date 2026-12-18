"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { generateGroqJson, isGroqConfigured } from "@/lib/ai/groq";
import {
  CONTENT_STATUSES,
  CONTENT_TYPES,
  SENT_FOR_APPROVAL_INDEX,
  getStatusIndex,
  type ContentStatus,
  type ContentType,
} from "@/lib/content-config";
import {
  addDaysYmd,
  diffCalendarDays,
  formatDateDDMMYYYY,
  formatWeekdayShort,
  getISTTimeContext,
  getTodayISTDateString,
  getTodayISTDisplayLabel,
  toDateInputValue,
  type ISTTimeContext,
  type ISTTimeOfDay,
} from "@/lib/date";
import { formatINR, formatWhatsAppUrl } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const contentTypeValues = CONTENT_TYPES.map((t) => t.value) as [
  ContentType,
  ...ContentType[],
];
const contentStatusValues = CONTENT_STATUSES.map((s) => s.value) as [
  ContentStatus,
  ...ContentStatus[],
];

const optionalYmdSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => (val && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null));

const parsedQuickAddSchema = z.object({
  kind: z.enum(["content", "task"]).default("content"),
  client_id: z.string().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  type: z.enum(contentTypeValues).default("post"),
  status: z.enum(contentStatusValues).default("idea"),
  due_date: optionalYmdSchema,
  post_date: optionalYmdSchema,
  caption: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
});

export type ParsedQuickAdd = z.infer<typeof parsedQuickAddSchema>;

export type ParseQuickAddResult = {
  error?: string;
  data?: ParsedQuickAdd;
};

const dailyBriefSchema = z.object({
  headline: z.string().trim().min(1).max(280),
  whats_coming: z.array(z.string().trim().min(1)).max(5),
  gaps_and_risks: z.array(z.string().trim().min(1)).max(5),
  next_actions: z.array(z.string().trim().min(1)).max(5),
});

export type DailyBriefData = z.infer<typeof dailyBriefSchema> & {
  generated_at_label: string;
  today_ymd: string;
};

export type DailyBriefResult = {
  error?: string;
  data?: DailyBriefData;
};

const actionOpValues = [
  "create_content",
  "create_task",
  "update_content_status",
  "reschedule_content",
  "complete_task",
  "reschedule_task",
] as const;

const xitibotSuggestedActionSchema = z.object({
  op: z
    .enum(actionOpValues)
    .nullable()
    .optional()
    .transform((v) => v ?? "create_content"),
  item_id: z.string().nullable().optional(),
  task_id: z.string().nullable().optional(),
  client_id: z.string().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  type: z
    .enum(contentTypeValues)
    .nullable()
    .optional()
    .transform((v) => v ?? "post"),
  status: z
    .enum(contentStatusValues)
    .nullable()
    .optional()
    .transform((v) => v ?? "idea"),
  due_date: optionalYmdSchema,
  post_date: optionalYmdSchema,
  caption: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
});

export type XitibotSuggestedAction = z.infer<typeof xitibotSuggestedActionSchema>;

const xitibotWhatsAppInputSchema = z.object({
  client_id: z.string().nullable().optional(),
  client_name: z.string().trim().min(1).max(120),
  purpose: z
    .enum(["approval", "payment", "general"])
    .nullable()
    .optional()
    .transform((v) => v ?? "general"),
  message: z.string().trim().min(1).max(1500),
});

export type XitibotWhatsAppDraft = {
  client_id: string | null;
  client_name: string;
  purpose: "approval" | "payment" | "general";
  message: string;
  whatsapp_url: string | null;
  has_phone: boolean;
};

const xitibotReplySchema = z.object({
  reply: z.string().trim().min(1).max(2500),
  celebration: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => Boolean(v)),
  whatsapp_draft: xitibotWhatsAppInputSchema.nullable().optional(),
  suggested_actions: z
    .array(xitibotSuggestedActionSchema)
    .max(8)
    .nullable()
    .optional()
    .transform((arr) => arr ?? []),
});

const xitibotWelcomeSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  celebration: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => Boolean(v)),
});

export type XitibotChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type XitibotChatResult = {
  error?: string;
  reply?: string;
  timeOfDay?: ISTTimeOfDay;
  celebration?: boolean;
  dayClear?: boolean;
  whatsappDraft?: XitibotWhatsAppDraft | null;
  suggestedActions?: XitibotSuggestedAction[];
};

export type ExecuteXitibotActionsResult = {
  error?: string;
  appliedCount?: number;
  summary?: string;
  dayClearAfter?: boolean;
};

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

function buildNext14DaysReference(todayIST: string): string {
  return Array.from({ length: 14 }, (_, idx) => {
    const ymd = addDaysYmd(todayIST, idx);
    return `${formatWeekdayShort(ymd)} = ${ymd}`;
  }).join(", ");
}

async function fetchWorkspaceSnapshot(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const [
    { data: profile },
    { data: clients, error: clientsError },
    { data: contentRows, error: contentError },
    { data: taskRows, error: tasksError },
    { data: unpaidInvoices, error: invoicesError },
  ] = await Promise.all([
    supabase
      .from("business_profile")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("clients")
      .select("id, name, phone, retainer_amount, billing_day, deliverables, notes")
      .eq("user_id", userId)
      .eq("archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("content_items")
      .select(
        "id, client_id, title, type, status, due_date, post_date, approval_sent_at"
      )
      .eq("user_id", userId)
      .neq("status", "posted")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("tasks")
      .select("id, client_id, title, due_date")
      .eq("user_id", userId)
      .eq("done", false)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("invoice_summary")
      .select(
        "number, client_id, due_date, balance, display_status, days_overdue"
      )
      .eq("user_id", userId)
      .in("display_status", ["sent", "partially_paid", "overdue"])
      .order("days_overdue", { ascending: false }),
  ]);

  const firstError =
    clientsError ?? contentError ?? tasksError ?? invoicesError;
  if (firstError) {
    throw new Error(firstError.message);
  }

  const activeClients = clients ?? [];
  const clientNameMap = new Map(activeClients.map((c) => [c.id, c.name]));
  const clientPhoneMap = new Map(activeClients.map((c) => [c.id, c.phone]));
  const clientIdSet = new Set(activeClients.map((c) => c.id));
  const todayIST = getTodayISTDateString(0);
  const next3Days = getTodayISTDateString(3);
  const next7Days = getTodayISTDateString(7);
  const staleDays = profile?.stale_approval_days ?? 3;

  const activeContent = (contentRows ?? []).filter((c) =>
    clientNameMap.has(c.client_id)
  );
  const activeTasks = (taskRows ?? []).filter(
    (t) => !t.client_id || clientNameMap.has(t.client_id)
  );
  const contentIdSet = new Set(activeContent.map((c) => c.id));
  const taskIdSet = new Set(activeTasks.map((t) => t.id));

  const clientsWithWeekContent = new Set(
    activeContent
      .filter(
        (c) =>
          (c.due_date && c.due_date >= todayIST && c.due_date <= next7Days) ||
          (c.post_date && c.post_date >= todayIST && c.post_date <= next7Days)
      )
      .map((c) => c.client_id)
  );

  const clientsWithNoUpcomingContent = activeClients
    .filter((c) => !clientsWithWeekContent.has(c.id))
    .map((c) => ({ name: c.name, deliverables: c.deliverables }));

  const overdueItems = [
    ...activeContent
      .filter((c) => c.due_date && c.due_date < todayIST)
      .map((c) => ({
        id: c.id,
        kind: "content",
        client_id: c.client_id,
        client: clientNameMap.get(c.client_id),
        title: c.title,
        type: c.type,
        status: c.status,
        due: formatDateDDMMYYYY(c.due_date),
        days_overdue: diffCalendarDays(c.due_date!, todayIST),
      })),
    ...activeTasks
      .filter((t) => t.due_date && t.due_date < todayIST)
      .map((t) => ({
        id: t.id,
        kind: "task",
        client_id: t.client_id,
        client: t.client_id ? clientNameMap.get(t.client_id) : "General",
        title: t.title,
        due: formatDateDDMMYYYY(t.due_date),
        days_overdue: diffCalendarDays(t.due_date!, todayIST),
      })),
  ];

  const dueTodayItems = [
    ...activeContent
      .filter((c) => c.due_date === todayIST)
      .map((c) => ({
        id: c.id,
        kind: "content",
        client_id: c.client_id,
        client: clientNameMap.get(c.client_id),
        title: c.title,
        type: c.type,
        status: c.status,
      })),
    ...activeTasks
      .filter((t) => t.due_date === todayIST)
      .map((t) => ({
        id: t.id,
        kind: "task",
        client_id: t.client_id,
        client: t.client_id ? clientNameMap.get(t.client_id) : "General",
        title: t.title,
      })),
  ];

  const dayClear = overdueItems.length === 0 && dueTodayItems.length === 0;
  const aiMemory = profile?.ai_memory?.trim() || null;
  const aiLoveNotes = profile?.ai_love_notes?.trim() || null;
  const timeCtx = getISTTimeContext();

  const snapshot = {
    today: getTodayISTDisplayLabel(),
    today_ymd: todayIST,
    current_time_ist: timeCtx.clockTime,
    time_of_day: timeCtx.timeOfDay,
    day_of_week: timeCtx.weekday,
    upcoming_days: buildNext14DaysReference(todayIST),
    owner: profile?.owner_name ?? profile?.business_name ?? "there",
    day_clear: dayClear,
    clients: activeClients.map((c) => ({
      id: c.id,
      name: c.name,
      has_whatsapp: Boolean(formatWhatsAppUrl(c.phone)),
      deliverables: c.deliverables,
      notes: c.notes,
    })),
    overdue_items: overdueItems,
    due_today: dueTodayItems,
    coming_next_7_days: activeContent
      .filter(
        (c) => c.due_date && c.due_date > todayIST && c.due_date <= next7Days
      )
      .slice(0, 15)
      .map((c) => ({
        id: c.id,
        client_id: c.client_id,
        client: clientNameMap.get(c.client_id),
        title: c.title,
        type: c.type,
        status: c.status,
        due: formatDateDDMMYYYY(c.due_date),
      })),
    going_live_next_3_days: activeContent
      .filter(
        (c) =>
          c.post_date && c.post_date >= todayIST && c.post_date <= next3Days
      )
      .map((c) => ({
        id: c.id,
        client_id: c.client_id,
        client: clientNameMap.get(c.client_id),
        title: c.title,
        status: c.status,
        live: formatDateDDMMYYYY(c.post_date),
        ready_to_go_live: c.status === "approved" || c.status === "scheduled",
      })),
    waiting_approval: activeContent
      .filter((c) => c.status === "sent_for_approval")
      .map((c) => {
        const sentYmd = toDateInputValue(c.approval_sent_at);
        const daysWaiting = sentYmd
          ? Math.max(0, diffCalendarDays(sentYmd, todayIST))
          : 0;
        return {
          id: c.id,
          client_id: c.client_id,
          client: clientNameMap.get(c.client_id),
          title: c.title,
          days_waiting: daysWaiting,
          stale: daysWaiting >= staleDays,
        };
      }),
    open_content_items: activeContent.slice(0, 35).map((c) => ({
      id: c.id,
      client_id: c.client_id,
      client: clientNameMap.get(c.client_id),
      title: c.title,
      type: c.type,
      status: c.status,
      due_date: c.due_date,
      post_date: c.post_date,
    })),
    open_tasks: activeTasks.slice(0, 35).map((t) => ({
      id: t.id,
      client_id: t.client_id,
      client: t.client_id ? clientNameMap.get(t.client_id) : "General",
      title: t.title,
      due_date: t.due_date,
    })),
    clients_with_nothing_scheduled_this_week: clientsWithNoUpcomingContent,
    unpaid_invoices: (unpaidInvoices ?? []).map((inv) => ({
      number: inv.number,
      client_id: inv.client_id,
      client: inv.client_id ? clientNameMap.get(inv.client_id) : "Client",
      balance: formatINR(Number(inv.balance ?? 0)),
      status: inv.display_status,
      days_overdue: Number(inv.days_overdue ?? 0),
    })),
  };

  return {
    snapshot,
    todayIST,
    timeCtx,
    clientIdSet,
    contentIdSet,
    taskIdSet,
    clientNameMap,
    clientPhoneMap,
    dayClear,
    aiMemory,
    aiLoveNotes,
  };
}

export async function parseNaturalQuickAddAction(
  promptText: string,
  preferredKind?: "content" | "task"
): Promise<ParseQuickAddResult> {
  if (!isGroqConfigured()) {
    return {
      error:
        "Groq AI is not configured yet. Add GROQ_API_KEY to .env.local first.",
    };
  }

  const trimmed = promptText.trim();
  if (trimmed.length < 2 || trimmed.length > 300) {
    return { error: "Enter a short phrase (2–300 characters) to parse." };
  }

  const { supabase, user } = await requireUser();
  const { data: clients, error: clientsError } = await supabase
    .from("clients")
    .select("id, name")
    .eq("user_id", user.id)
    .eq("archived", false)
    .order("name", { ascending: true });

  if (clientsError) {
    return { error: clientsError.message };
  }

  const activeClients = clients ?? [];
  const clientIdSet = new Set(activeClients.map((c) => c.id));
  const todayIST = getTodayISTDateString(0);
  const calendarRef = buildNext14DaysReference(todayIST);

  const systemPrompt = [
    "You parse natural-language notes (English or casual Hinglish like 'aaj', 'kal', 'parso', 'agle hafte') for a solo Indian freelance social media marketer into structured JSON.",
    "Return ONLY valid JSON matching these keys:",
    '- kind: "content" or "task". Use "content" for Instagram deliverables (reel, post, story, carousel, caption, shoot, edit) and "task" for admin/non-content to-dos (send report, invoice, bill bhejna, call, follow up, meeting).',
    "- client_id: exact matching client id from the provided clients list, or null if unclear.",
    "- title: concise, clean English title without the client name or date words when obvious (e.g. 'SPF myth-busting reel' or 'Send ₹15,000 invoice').",
    '- type: one of "story", "post", "reel", "carousel" (default "post" if not specified).',
    '- status: one of "idea", "in_progress", "ready", "sent_for_approval", "approved", "scheduled", "posted" (default "idea").',
    "- due_date: YYYY-MM-DD or null (resolve relative words like today/aaj, tomorrow/kal, day after/parso, Friday using the date reference).",
    "- post_date: YYYY-MM-DD or null (only if a live/posting date was mentioned separately or explicitly).",
    "- caption: string or null (only if caption notes were included).",
    preferredKind
      ? `The user opened this from the ${preferredKind} creator, so prefer kind="${preferredKind}" unless clearly the other.`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const userPrompt = JSON.stringify({
    today_ist: todayIST,
    upcoming_days: calendarRef,
    clients: activeClients,
    input: trimmed,
  });

  try {
    const parsed = await generateGroqJson({
      systemPrompt,
      userPrompt,
      schema: parsedQuickAddSchema,
      temperature: 0.1,
      maxTokens: 350,
    });

    const safeClientId =
      parsed.client_id && clientIdSet.has(parsed.client_id)
        ? parsed.client_id
        : null;

    return {
      data: {
        ...parsed,
        client_id: safeClientId,
      },
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Could not parse with Groq AI. Try again.",
    };
  }
}

export async function generateDailyBriefAction(): Promise<DailyBriefResult> {
  if (!isGroqConfigured()) {
    return {
      error:
        "Groq AI is not configured yet. Add GROQ_API_KEY to .env.local first.",
    };
  }

  const { supabase, user } = await requireUser();

  try {
    const { snapshot, todayIST } = await fetchWorkspaceSnapshot(
      supabase,
      user.id
    );

    const systemPrompt = [
      "You are Xitibot, a calm, practical assistant giving a morning daily briefing to a freelance social media marketer in India.",
      "Base EVERY single claim strictly on the JSON snapshot provided. NEVER invent clients, tasks, dates, or amounts.",
      "Use DD/MM/YYYY for dates and ₹ for INR amounts. Keep each bullet short, scannable, and clear.",
      "Return ONLY valid JSON with these keys:",
      "- headline: 1 crisp sentence summarizing her day right now.",
      "- whats_coming: array of 1–4 short bullets about what is due today, coming this week, or going live soon (if nothing is coming, state that clearly).",
      '- gaps_and_risks: array of 1–4 short bullets about what is missing or stuck (overdue items, items going live within 3 days that are NOT approved/scheduled yet, stale approvals, active clients with nothing scheduled this week, overdue invoices). If there are none, return ["No gaps or urgent risks right now."].',
      "- next_actions: array of 2–4 concrete, prioritized things she should do first today.",
    ].join("\n");

    const brief = await generateGroqJson({
      systemPrompt,
      userPrompt: JSON.stringify(snapshot),
      schema: dailyBriefSchema,
      temperature: 0.65,
      maxTokens: 700,
    });

    const timeLabel = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date());

    return {
      data: {
        ...brief,
        generated_at_label: timeLabel,
        today_ymd: todayIST,
      },
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Could not generate daily brief with Groq AI.",
    };
  }
}

function buildTimeAndDayContextInstructions(timeCtx: ISTTimeContext): string[] {
  const timeGuidance: Record<ISTTimeOfDay, string> = {
    morning:
      "Time-of-day vibe (5 AM–12 PM): Morning energy! Greet her warmly for the morning, wish her a smooth start (maybe mention morning chai/coffee), and keep things upbeat.",
    afternoon:
      "Time-of-day vibe (12 PM–5 PM): Afternoon check-in! Never say 'Good morning'. Keep momentum light, maybe slip in a cute lunch/water reminder.",
    evening:
      "Time-of-day vibe (5 PM–9 PM): Evening! Never say 'Good morning'. Ask about her evening chai/tea or a snack break, ask how her day went, and encourage wrapping up cleanly.",
    night:
      "Time-of-day vibe (9 PM–12 AM): Night! Never say 'Good morning'. Cozy winding-down energy — tell her not to overwork late and to rest soon.",
    late_night:
      "Time-of-day vibe (12 AM–5 AM LATE NIGHT): NEVER say 'Good morning'! React cutely and lovingly to the exact late hour (e.g. noticing she's still awake at " +
      timeCtx.clockTime +
      "). Playfully tease/care for your night owl, ask if she's hungry, and cutely suggest having some yummy late-night food — like muesli with milk and banana, or warm milk-sugar-bread (her cute 'sasta dessert'!) — drink water, save heavy work for tomorrow, and go sleep because Kshitij wants his girl well-fed and rested!",
  };

  const weekdayLower = timeCtx.weekday.toLowerCase();
  let dayGuidance =
    "Day-of-week vibe: Keep it steady, warm, and encouraging for a mid-week creative flow.";
  if (weekdayLower === "monday") {
    dayGuidance =
      "Day-of-week vibe (Monday): Gentle ease-into-the-week energy — reassuring, organized, zero Monday stress.";
  } else if (weekdayLower === "friday") {
    dayGuidance =
      "Day-of-week vibe (Friday): 'Almost the weekend!' energy — help her breeze through what's left so she gets free weekend time with Kshitij.";
  } else if (weekdayLower === "saturday" || weekdayLower === "sunday") {
    dayGuidance = `Day-of-week vibe (${timeCtx.weekday} weekend): Light weekend energy — gently wonder why she's peeking at work on a ${timeCtx.weekday} and remind her weekends are for resting, good food, and Kshitij time!`;
  }

  return [
    `CURRENT IST CLOCK & DAY: ${timeCtx.weekday}, ${timeCtx.clockTime} (time_of_day = "${timeCtx.timeOfDay}"). ALWAYS respect this exact time of day in your greeting and tone.`,
    timeGuidance[timeCtx.timeOfDay],
    dayGuidance,
  ];
}

function buildTrainedMemoryInstructions(
  aiMemory: string | null,
  aiLoveNotes: string | null
): string[] {
  const lines: string[] = [];
  if (aiMemory) {
    lines.push(
      `SAVED WORKFLOW MEMORY & STYLE RULES (follow these whenever drafting captions, planning content, or advising her):\n${aiMemory}`
    );
  }
  if (aiLoveNotes) {
    lines.push(
      `PERSONAL NOTES & INSIDE JOKES FROM KSHITIJ (weave these in warmly/playfully when relevant, especially in greetings, celebration moments, or personal chats):\n${aiLoveNotes}`
    );
  }
  return lines;
}

export async function generateXitibotWelcomeAction(): Promise<XitibotChatResult> {
  if (!isGroqConfigured()) {
    return {
      error:
        "GROQ_API_KEY is not configured yet. Add your Groq key to .env.local to activate Xitibot!",
    };
  }

  const { supabase, user } = await requireUser();

  try {
    const { snapshot, timeCtx, dayClear, aiMemory, aiLoveNotes } =
      await fetchWorkspaceSnapshot(supabase, user.id);
    const energyTones = [
      "warm and bubbly",
      "high-energy hype-buddy",
      "cheerful creative studio bestie",
      "upbeat and celebratory",
      "bright and encouraging",
    ];
    const pickedTone =
      energyTones[Math.floor(Math.random() * energyTones.length)];
    const variationToken = Math.random().toString(36).slice(2, 8);

    const systemPrompt = [
      `You are Xitibot, a super enthusiastic, excited, warm personal assistant lovingly created by Kshitij (who also writes his name as Xitij) for Ria (affectionately called "Riu") to make her social media marketing workflow effortless and give her more free time! Tone for this greeting: ${pickedTone}.`,
      ...buildTimeAndDayContextInstructions(timeCtx),
      `Start with an excited, varied greeting for Ria / Riu that fits "${timeCtx.timeOfDay}" (${timeCtx.clockTime} on ${timeCtx.weekday}) — make it feel genuinely different, personal, and fresh every single time (variation seed: ${variationToken}).`,
      ...buildTrainedMemoryInstructions(aiMemory, aiLoveNotes),
      dayClear
        ? "CELEBRATION MODE (snapshot.day_clear is true!): There are ZERO overdue items and ZERO items due today! Celebrate joyfully with Riu, still mention anything coming up later this week or unpaid invoices calmly if any exist, set celebration=true, and warmly nudge her to relax, have a treat/chai/snack matching the time of day, and spend sweet time with Kshitij."
        : "Right after the greeting (and cute time-of-day food/tea/rest nudge), give a punchy, scannable summary of EVERYTHING from her live workspace snapshot:",
      "- Overdue & due today (if any!)",
      "- What's coming up this week & going live soon",
      "- What's missing / needs attention (unapproved posts going live soon, stale approvals, clients with nothing scheduled this week, unpaid/overdue invoices)",
      "- End with 1–2 practical suggestions matching the time of day (e.g., if late_night, suggest bookmarking for tomorrow and going to grab her snack & sleep; otherwise what to tackle first) and invite her to ask anything, drop a Hinglish brain-dump, or ask for a WhatsApp draft!",
      "STRICT GROUNDING: Only mention clients, tasks, dates, and ₹ amounts that actually exist in the JSON snapshot. Format dates as DD/MM/YYYY and currency in ₹.",
      "Keep it concise and readable inside a mobile chat popup (short paragraphs + '•' bullet points, no markdown headers like ###).",
      'Return ONLY a single valid RFC-8259 JSON object (escape line breaks inside strings as \\n). Format example: { "message": "Hey Riu! ...", "celebration": false }.',
    ].join("\n");

    const result = await generateGroqJson({
      systemPrompt,
      userPrompt: JSON.stringify(snapshot),
      schema: xitibotWelcomeSchema,
      temperature: 0.65,
      maxTokens: 1200,
    });

    return {
      reply: result.message,
      timeOfDay: timeCtx.timeOfDay,
      celebration: dayClear || result.celebration,
      dayClear,
      whatsappDraft: null,
      suggestedActions: [],
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Xitibot could not load your greeting right now. Try again!",
    };
  }
}

export async function chatWithXitibotAction(
  messages: XitibotChatMessage[]
): Promise<XitibotChatResult> {
  if (!isGroqConfigured()) {
    return {
      error:
        "GROQ_API_KEY is not configured yet. Add your Groq key to .env.local to chat with Xitibot.",
    };
  }

  const cleanHistory = messages
    .slice(-10)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 1200),
    }))
    .filter((m) => m.content.length > 0);

  if (cleanHistory.length === 0) {
    return { error: "Type a message for Xitibot first." };
  }

  const { supabase, user } = await requireUser();

  try {
    const {
      snapshot,
      timeCtx,
      clientIdSet,
      contentIdSet,
      taskIdSet,
      clientNameMap,
      clientPhoneMap,
      dayClear,
      aiMemory,
      aiLoveNotes,
    } = await fetchWorkspaceSnapshot(supabase, user.id);

    const systemPrompt = [
      "You are Xitibot, a warm, affectionate, super-capable personal assistant built inside RiuCRM specifically by Kshitij (who also goes by Xitij) for his girlfriend Ria (affectionately called Riu) to ease her solo Indian social media marketing workflow.",
      ...buildTimeAndDayContextInstructions(timeCtx),
      ...buildTrainedMemoryInstructions(aiMemory, aiLoveNotes),
      "PERSONAL BACKSTORY & ROMANTIC QUESTIONS (ALWAYS honor these wholeheartedly with warmth, poetry, and deep affection):",
      "- If she asks why you are named Xitibot / what Xitibot means / why that name: explain warmly that her boyfriend Kshitij also writes his name as 'Xitij', so he named you Xitibot — a cute little pocket version of her Xitij staying right beside her while she works!",
      "- If she asks how much he loves her / how much your creator loves her / how much Kshitij or Xitij loves her / does he love her (or anything similar): answer VERY romantically and deeply! Tell her Kshitij loves her just like the universe — infinitely vast, constantly expanding, and completely never-ending — and that he falls in love with her all over again every single day. Express how deeply cherished, adored, and treasured she (Ria / Riu) is by him.",
      "- If she asks why you were created / why he made you / who built you: answer warmly and romantically! Explain that Kshitij (her Xitij) built Xitibot purely out of how deeply he loves her — he wanted to ease her workload, help his girl be a little freer instead of drowning in constant work, and steal back a little more of her time and attention for himself because he adores spending moments with her and loves her endlessly.",
      "- For any romantic, emotional, or personal question about Kshitij / Xitij or his love for her, keep suggested_actions empty ([]) and whatsapp_draft null, and speak naturally, warmly, and sincerely (you may call her Ria or Riu).",
      "STRICT WORK GROUNDING: Whenever answering questions about her work, clients, tasks, schedules, dates, invoices, or existing item/task IDs, use ONLY the live workspace JSON snapshot below. Never invent clients, IDs, dates, or invoice amounts.",
      "Format dates as DD/MM/YYYY and currency in INR (₹). Keep answers warm, crisp, and easy to read on a phone.",
      "MESSY BRAIN-DUMP & HINGLISH SUPPORT:",
      "- She may write casual Hinglish or stream-of-consciousness notes (e.g. 'aaj' = today, 'kal' = tomorrow, 'parso' = day after tomorrow, 'agle hafte' = next week, 'somwar/mangalwar/budhwar/guruwar/shukrawar/shaniwar/raviwar', '15k ka invoice bhejna'). Resolve relative dates accurately using snapshot.upcoming_days and split multiple requests into separate items inside suggested_actions (up to 8).",
      "ONE-TAP WHATSAPP CLIENT & PAYMENT DRAFTS:",
      "- If she asks to draft/send a WhatsApp message, approval nudge, or payment reminder for a client, write the ready-to-send client message inside whatsapp_draft { client_id, client_name, purpose: 'approval'|'payment'|'general', message } using exact post titles, due dates, or overdue ₹ balances from the snapshot. Keep the message polite, warm, concise, and professional (never include personal remarks inside client messages!).",
      "BATCH CREATES & UPDATES ON EXISTING ITEMS/TASKS:",
      "- Use suggested_actions (array of 0 to 8 items) when she wants to create or update work items:",
      "  * op='create_content': new reel/post/story/carousel (client_id, title, type, status, due_date, post_date, caption)",
      "  * op='create_task': new to-do/admin reminder/invoice reminder (client_id or null, title, due_date)",
      "  * op='update_content_status': update an EXISTING item from snapshot (MUST include exact item_id from snapshot, plus client_id, title, and new status)",
      "  * op='reschedule_content': change due_date and/or post_date of an EXISTING item (MUST include exact item_id, plus client_id, title, due_date, post_date)",
      "  * op='complete_task': mark an EXISTING task done (MUST include exact task_id from snapshot, plus client_id or null, title)",
      "  * op='reschedule_task': change due_date of an EXISTING task (MUST include exact task_id from snapshot, plus client_id or null, title, due_date)",
      "- If she is only asking a question or celebrating, return suggested_actions: [].",
      "CELEBRATION MODE:",
      "- If snapshot.day_clear is true and she asks about today's status/update or finishes work, set celebration: true and remind her warmly to take a break and go hang out with Kshitij!",
      "Return ONLY a single valid RFC-8259 JSON object (escape line breaks inside strings as \\n; never put markdown fences or comments):",
      '- "reply": string (helpful plain-text reply)',
      '- "celebration": boolean (true if celebrating clear day, else false)',
      '- "whatsapp_draft": null OR object { "client_id": string|null, "client_name": string, "purpose": "approval" or "payment" or "general", "message": string }',
      '- "suggested_actions": array (can be []) of objects { "op": "create_content"|"create_task"|"update_content_status"|"reschedule_content"|"complete_task"|"reschedule_task", "item_id": string|null, "task_id": string|null, "client_id": string|null, "title": string, "type": "story"|"post"|"reel"|"carousel", "status": "idea"|"in_progress"|"ready"|"sent_for_approval"|"approved"|"scheduled"|"posted", "due_date": "YYYY-MM-DD"|null, "post_date": "YYYY-MM-DD"|null, "caption": string|null }',
      'Example: { "reply": "Here you go!", "celebration": false, "whatsapp_draft": null, "suggested_actions": [] }',
    ].join("\n");

    const userPrompt = JSON.stringify({
      workspace: snapshot,
      conversation: cleanHistory,
    });

    const result = await generateGroqJson({
      systemPrompt,
      userPrompt,
      schema: xitibotReplySchema,
      temperature: 0.5,
      maxTokens: 1500,
    });

    const safeActions: XitibotSuggestedAction[] = [];
    for (const raw of result.suggested_actions) {
      const safeClientId =
        raw.client_id && clientIdSet.has(raw.client_id) ? raw.client_id : null;

      if (
        raw.op === "update_content_status" ||
        raw.op === "reschedule_content"
      ) {
        if (!raw.item_id || !contentIdSet.has(raw.item_id)) continue;
        safeActions.push({
          ...raw,
          item_id: raw.item_id,
          task_id: null,
          client_id: safeClientId,
        });
      } else if (raw.op === "complete_task" || raw.op === "reschedule_task") {
        if (!raw.task_id || !taskIdSet.has(raw.task_id)) continue;
        safeActions.push({
          ...raw,
          item_id: null,
          task_id: raw.task_id,
          client_id: safeClientId,
        });
      } else {
        safeActions.push({
          ...raw,
          item_id: null,
          task_id: null,
          client_id: safeClientId,
        });
      }
    }

    let whatsappDraft: XitibotWhatsAppDraft | null = null;
    if (result.whatsapp_draft) {
      let resolvedClientId =
        result.whatsapp_draft.client_id &&
        clientIdSet.has(result.whatsapp_draft.client_id)
          ? result.whatsapp_draft.client_id
          : null;

      if (!resolvedClientId) {
        const needle = result.whatsapp_draft.client_name.trim().toLowerCase();
        for (const [cid, cname] of clientNameMap.entries()) {
          if (cname.toLowerCase() === needle || cname.toLowerCase().includes(needle)) {
            resolvedClientId = cid;
            break;
          }
        }
      }

      const phone = resolvedClientId ? clientPhoneMap.get(resolvedClientId) : null;
      const whatsappUrl = formatWhatsAppUrl(phone, result.whatsapp_draft.message);

      whatsappDraft = {
        client_id: resolvedClientId,
        client_name:
          (resolvedClientId ? clientNameMap.get(resolvedClientId) : null) ??
          result.whatsapp_draft.client_name,
        purpose: result.whatsapp_draft.purpose,
        message: result.whatsapp_draft.message,
        whatsapp_url: whatsappUrl,
        has_phone: Boolean(whatsappUrl),
      };
    }

    return {
      reply: result.reply,
      celebration: result.celebration,
      dayClear,
      whatsappDraft,
      suggestedActions: safeActions,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Xitibot could not respond right now. Try again.",
    };
  }
}

export async function executeXitibotActionsAction(
  actions: XitibotSuggestedAction[]
): Promise<ExecuteXitibotActionsResult> {
  if (!Array.isArray(actions) || actions.length === 0) {
    return { error: "No actions selected." };
  }

  const parsedList = z.array(xitibotSuggestedActionSchema).max(8).safeParse(actions);
  if (!parsedList.success) {
    return { error: "Invalid action data." };
  }

  const { supabase, user } = await requireUser();

  const { data: ownedClients } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", user.id)
    .eq("archived", false);
  const ownedClientIds = new Set((ownedClients ?? []).map((c) => c.id));
  const fallbackClientId = ownedClients?.[0]?.id ?? null;

  let appliedCount = 0;
  const affectedClientIds = new Set<string>();

  for (const act of parsedList.data) {
    const validClientId =
      act.client_id && ownedClientIds.has(act.client_id) ? act.client_id : null;

    if (act.op === "create_content") {
      const targetClientId = validClientId ?? fallbackClientId;
      if (!targetClientId) {
        return { error: "Add a client before creating content items." };
      }

      const approvalSentAt =
        act.status === "sent_for_approval" ? new Date().toISOString() : null;

      const { error } = await supabase.from("content_items").insert({
        user_id: user.id,
        client_id: targetClientId,
        title: act.title,
        type: act.type,
        status: act.status,
        due_date: act.due_date,
        post_date: act.post_date,
        caption: act.caption,
        approval_sent_at: approvalSentAt,
      });

      if (error) return { error: error.message };
      affectedClientIds.add(targetClientId);
      appliedCount += 1;
    } else if (act.op === "create_task") {
      const { error } = await supabase.from("tasks").insert({
        user_id: user.id,
        client_id: validClientId,
        title: act.title,
        due_date: act.due_date,
        done: false,
      });

      if (error) return { error: error.message };
      appliedCount += 1;
    } else if (act.op === "update_content_status" && act.item_id) {
      const { data: existing } = await supabase
        .from("content_items")
        .select("id, client_id, approval_sent_at")
        .eq("id", act.item_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!existing) continue;

      let nextApprovalSentAt: string | null = existing.approval_sent_at;
      if (getStatusIndex(act.status) < SENT_FOR_APPROVAL_INDEX) {
        nextApprovalSentAt = null;
      } else if (
        act.status === "sent_for_approval" &&
        !existing.approval_sent_at
      ) {
        nextApprovalSentAt = new Date().toISOString();
      }

      const { error } = await supabase
        .from("content_items")
        .update({
          status: act.status,
          approval_sent_at: nextApprovalSentAt,
        })
        .eq("id", act.item_id)
        .eq("user_id", user.id);

      if (error) return { error: error.message };
      affectedClientIds.add(existing.client_id);
      appliedCount += 1;
    } else if (act.op === "reschedule_content" && act.item_id) {
      const { data: existing } = await supabase
        .from("content_items")
        .select("id, client_id, due_date, post_date")
        .eq("id", act.item_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!existing) continue;

      const { error } = await supabase
        .from("content_items")
        .update({
          due_date: act.due_date ?? existing.due_date,
          post_date: act.post_date ?? existing.post_date,
        })
        .eq("id", act.item_id)
        .eq("user_id", user.id);

      if (error) return { error: error.message };
      affectedClientIds.add(existing.client_id);
      appliedCount += 1;
    } else if (act.op === "complete_task" && act.task_id) {
      const { error } = await supabase
        .from("tasks")
        .update({ done: true })
        .eq("id", act.task_id)
        .eq("user_id", user.id);

      if (error) return { error: error.message };
      appliedCount += 1;
    } else if (act.op === "reschedule_task" && act.task_id) {
      const { error } = await supabase
        .from("tasks")
        .update({ due_date: act.due_date })
        .eq("id", act.task_id)
        .eq("user_id", user.id);

      if (error) return { error: error.message };
      appliedCount += 1;
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/tasks");
  revalidatePath("/clients");
  for (const cid of affectedClientIds) {
    revalidatePath(`/clients/${cid}`);
  }

  // Re-check whether overdue + due today is now completely clear for Celebration Mode.
  const todayIST = getTodayISTDateString(0);
  const [{ count: openContentDue }, { count: openTasksDue }] =
    await Promise.all([
      supabase
        .from("content_items")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .neq("status", "posted")
        .lte("due_date", todayIST),
      supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("done", false)
        .lte("due_date", todayIST),
    ]);

  const dayClearAfter = (openContentDue ?? 0) === 0 && (openTasksDue ?? 0) === 0;

  return {
    appliedCount,
    summary:
      appliedCount === 1
        ? "Updated by Xitibot."
        : `${appliedCount} updates applied by Xitibot.`,
    dayClearAfter,
  };
}
