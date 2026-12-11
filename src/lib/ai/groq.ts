import { z } from "zod";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

export function isGroqConfigured(): boolean {
  const key = process.env.GROQ_API_KEY?.trim();
  return Boolean(key && key !== "your-groq-api-key");
}

function getGroqConfig(): { apiKey: string; model: string } {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === "your-groq-api-key") {
    throw new Error(
      "GROQ_API_KEY is not configured yet. Add your Groq API key to .env.local."
    );
  }
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  return { apiKey, model };
}

function escapeControlCharsInJsonStrings(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
  }

  return out;
}

function parseJsonLenient(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences or leading/trailing prose if present.
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = unfenced.indexOf("{");
  const lastBrace = unfenced.lastIndexOf("}");
  const candidate =
    firstBrace !== -1 && lastBrace > firstBrace
      ? unfenced.slice(firstBrace, lastBrace + 1)
      : unfenced;

  try {
    return JSON.parse(candidate);
  } catch {
    return JSON.parse(escapeControlCharsInJsonStrings(candidate));
  }
}

async function requestGroqCompletion({
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  temperature,
  maxTokens,
  useJsonMode,
}: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
  useJsonMode: boolean;
}): Promise<{ ok: true; content: string } | { ok: false; status: number; message: string }> {
  const body: Record<string, unknown> = {
    model,
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  };

  if (useJsonMode) {
    body.response_format = { type: "json_object" };
  }

  const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    const errMsg =
      errBody?.error?.message ?? `Groq API error (HTTP ${response.status}).`;
    return { ok: false, status: response.status, message: errMsg };
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };

  const rawContent = data.choices?.[0]?.message?.content;
  if (!rawContent) {
    throw new Error("Groq returned an empty response.");
  }

  return { ok: true, content: rawContent };
}

/**
 * Calls Groq Chat Completions in JSON mode, falling back cleanly if strict
 * json_object validation rejects a creative output, and validates with Zod.
 * Server-only helper — never import from Client Components.
 */
export async function generateGroqJson<T>({
  systemPrompt,
  userPrompt,
  schema,
  temperature = 0.2,
  maxTokens = 1000,
}: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  maxTokens?: number;
}): Promise<T> {
  const { apiKey, model } = getGroqConfig();

  let completion = await requestGroqCompletion({
    apiKey,
    model,
    systemPrompt,
    userPrompt,
    temperature,
    maxTokens,
    useJsonMode: true,
  });

  if (
    !completion.ok &&
    completion.status === 400 &&
    /json|failed_generation/i.test(completion.message)
  ) {
    // Retry once without strict json_object grammar enforcement and parse leniently.
    completion = await requestGroqCompletion({
      apiKey,
      model,
      systemPrompt: `${systemPrompt}\nIMPORTANT: Output ONLY a valid RFC-8259 JSON object. Do not wrap in markdown fences or add any text outside the JSON braces.`,
      userPrompt,
      temperature: Math.min(temperature, 0.5),
      maxTokens: Math.max(maxTokens, 1200),
      useJsonMode: false,
    });
  }

  if (!completion.ok) {
    throw new Error(completion.message);
  }

  let parsedJson: unknown;
  try {
    parsedJson = parseJsonLenient(completion.content);
  } catch {
    throw new Error("Groq returned invalid JSON. Please try again.");
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error("Groq response did not match expected format.");
  }

  return validated.data;
}
