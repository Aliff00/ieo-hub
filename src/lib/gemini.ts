export interface GeminiRequestResult {
  ok: boolean;
  text: string;
  status: number;
  reason?: string;
}

/**
 * Call Gemini 3.5 Flash-Lite with automatic retry on transient 429 / 5xx spikes.
 */
export async function callGeminiWithRetry(
  apiKey: string,
  payload: Record<string, unknown>,
  maxAttempts = 3
): Promise<GeminiRequestResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  let lastStatus = 0;
  let lastReason = "Unknown Gemini error";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      lastStatus = res.status;

      if (res.ok) {
        const data = await res.json();
        const text =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
        if (text) {
          return { ok: true, text, status: res.status };
        }
        lastReason = "Empty response from Gemini";
        break;
      }

      const errBody = await res.text().catch(() => "");
      if (res.status === 503) {
        lastReason = "Gemini temporarily busy (503)";
      } else if (res.status === 429) {
        lastReason = "Gemini rate limit reached (429)";
      } else {
        lastReason = `Gemini error (${res.status})`;
      }

      const isRetryable = res.status === 429 || res.status >= 500;
      if (!isRetryable || attempt === maxAttempts) {
        if (errBody) {
          console.warn(`Gemini ${res.status} on attempt ${attempt}:`, errBody.slice(0, 200));
        }
        break;
      }

      await new Promise((r) => setTimeout(r, 350 * attempt));
    } catch {
      lastReason = "Network error reaching Gemini";
      if (attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 350 * attempt));
    }
  }

  return { ok: false, text: "", status: lastStatus, reason: lastReason };
}

export interface GeminiToolCallRecord {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface GeminiToolLoopResult {
  ok: boolean;
  text: string;
  status: number;
  reason?: string;
  toolCalls: GeminiToolCallRecord[];
}

/**
 * Call Gemini 3.5 Flash-Lite with function-calling support (up to 4 tool rounds).
 */
export async function callGeminiWithTools(
  apiKey: string,
  options: {
    systemInstruction: string;
    contents: unknown[];
    functionDeclarations: unknown[];
    temperature?: number;
    maxOutputTokens?: number;
  },
  onToolCall: (
    name: string,
    args: Record<string, unknown>
  ) => Promise<Record<string, unknown>>,
  maxRounds = 4
): Promise<GeminiToolLoopResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const workingContents = [...options.contents];
  const toolCalls: GeminiToolCallRecord[] = [];
  let lastStatus = 0;
  let lastReason = "Unknown Gemini error";

  for (let round = 0; round < maxRounds; round++) {
    let roundData: {
      candidates?: {
        content?: {
          role?: string;
          parts?: {
            text?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }[];
        };
      }[];
    } | null = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: options.systemInstruction }] },
            contents: workingContents,
            tools: [{ functionDeclarations: options.functionDeclarations }],
            generationConfig: {
              temperature: options.temperature ?? 0.65,
              maxOutputTokens: options.maxOutputTokens ?? 1200,
            },
          }),
        });
        lastStatus = res.status;
        if (res.ok) {
          roundData = await res.json();
          break;
        }
        lastReason =
          res.status === 503
            ? "Gemini temporarily busy (503)"
            : res.status === 429
            ? "Gemini rate limit reached (429)"
            : `Gemini error (${res.status})`;
        if ((res.status !== 429 && res.status < 500) || attempt === 3) break;
        await new Promise((r) => setTimeout(r, 350 * attempt));
      } catch {
        lastReason = "Network error reaching Gemini";
        if (attempt === 3) break;
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }

    if (!roundData) {
      return { ok: false, text: "", status: lastStatus, reason: lastReason, toolCalls };
    }

    const candidateContent = roundData.candidates?.[0]?.content;
    const parts = candidateContent?.parts ?? [];
    const fnCalls = parts.filter((p) => p.functionCall?.name);

    if (fnCalls.length === 0) {
      const text = parts
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      if (text) {
        return { ok: true, text, status: lastStatus || 200, toolCalls };
      }
      return {
        ok: false,
        text: "",
        status: lastStatus,
        reason: "Empty response from Gemini",
        toolCalls,
      };
    }

    workingContents.push({
      role: "model",
      parts,
    });

    const responseParts: unknown[] = [];
    for (const part of fnCalls) {
      const fc = part.functionCall!;
      const args = (fc.args ?? {}) as Record<string, unknown>;
      const result = await onToolCall(fc.name, args);
      toolCalls.push({ name: fc.name, args, result });
      responseParts.push({
        functionResponse: {
          name: fc.name,
          response: result,
        },
      });
    }

    workingContents.push({
      role: "user",
      parts: responseParts,
    });
  }

  return {
    ok: false,
    text: "",
    status: lastStatus,
    reason: "Exceeded max tool-call rounds",
    toolCalls,
  };
}
