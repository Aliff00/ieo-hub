import { NextRequest, NextResponse } from "next/server";
import {
  AI_STAFF_ROSTER,
  COMMS_CHANNELS,
  GROUND_FLOOR_ROOMS,
  LEVEL_1_ROOMS,
  type CeoInboxItem,
} from "@/components/virtual-hub/hub-data";
import { callGeminiWithTools } from "@/lib/gemini";
import {
  executeHubToolCall,
  HUB_TOOL_DECLARATIONS,
  type ToolExecutionContext,
} from "@/lib/hub-agent-tools";
import { persistChannelTurns } from "@/lib/hub-persistence";

interface IncomingGroupMessage {
  role: "user" | "assistant";
  speakerId?: string;
  content: string;
}

interface GroupSpeakerTurn {
  speakerId: string;
  text: string;
}

function buildHubSummary() {
  const gf = GROUND_FLOOR_ROOMS.map(
    (r) => `${r.number}. ${r.name} (${r.zone}, ${r.sizeSqft} sqft, ${r.capacityPax} pax)`
  ).join("; ");
  const l1 = LEVEL_1_ROOMS.map(
    (r) => `${r.name} (${r.zone}, ${r.sizeSqft} sqft)`
  ).join("; ");
  return `Ground Floor: ${gf}\nLevel 1: ${l1}`;
}

function generateGroupFallback(
  channelId: string,
  userMessage: string,
  mentionIds: string[],
  hasApiKey: boolean
): GroupSpeakerTurn[] {
  const lower = userMessage.toLowerCase();
  const channel =
    COMMS_CHANNELS.find((c) => c.id === channelId) ?? COMMS_CHANNELS[0];

  const wantsAll = mentionIds.includes("all");
  const targetIds =
    mentionIds.length > 0 && !wantsAll
      ? mentionIds.filter((id) => channel.memberIds.includes(id))
      : [];

  const note = hasApiKey
    ? " *(Simulation mode — Gemini is temporarily busy.)*"
    : "";

  if (channel.id === "management-exco") {
    if (wantsAll) {
      return [
        {
          speakerId: "may-abbott",
          text: `Boss, I've convened all three Section Heads here in **#management-exco**. Let's go around the table:${note}`,
        },
        {
          speakerId: "roshan-pillai",
          text: "**AI Sandbox:** Test Labs 1–4 are mapped to Level 1 War Room telemetry; ready to benchmark synthetic enterprise PoCs.",
        },
        {
          speakerId: "jia-hui-tan",
          text: "**Digital Experience:** Reviewing Presentation Area and Demo Areas 1–2 so hybrid/remote enterprise demos run seamlessly.",
        },
        {
          speakerId: "aiman-hakim",
          text: "**Ventures:** Standardizing the partner pilot gate before granting robotics & 5G SIM access.",
        },
      ];
    }

    if (targetIds.length > 0) {
      return targetIds.map((id) => {
        if (id === "roshan-pillai") {
          return {
            speakerId: id,
            text: `On it, Boss. From **AI Sandbox & Architecture**, I'll scope the Test Labs 1–4 virtualization and guardrail benchmarks and sync with May.${note}`,
          };
        }
        if (id === "jia-hui-tan") {
          return {
            speakerId: id,
            text: `Understood, Boss. From **Digital Experience**, I'll align the Ground Floor demo flow and asset readiness with May.${note}`,
          };
        }
        if (id === "aiman-hakim") {
          return {
            speakerId: id,
            text: `Got it, Boss. From **Ventures & Alliances**, I'll match this with our enterprise buyer pipeline and partner intake criteria.${note}`,
          };
        }
        return {
          speakerId: "may-abbott",
          text: `Noted, Boss. I'll coordinate the Section Heads on this and drop any formal sign-off items into your CEO Inbox.${note}`,
        };
      });
    }

    if (lower.includes("test lab") || lower.includes("sandbox")) {
      return [
        {
          speakerId: "roshan-pillai",
          text: "Boss, Test Labs 1–4 downstairs can act as physical edge nodes wired straight into our Level 1 AI Sandbox War Room with synthetic data & PDPA guardrails.",
        },
        {
          speakerId: "aiman-hakim",
          text: "Once Roshan validates a PoC there, my team can package the benchmark scorecard for enterprise buyers.",
        },
        {
          speakerId: "may-abbott",
          text: `Clean handoff, Boss—Roshan owns the architecture, Aiman owns partner intake. Ready for your greenlight.${note}`,
        },
      ];
    }

    return [
      {
        speakerId: "may-abbott",
        text: `Boss, I've noted that for **#management-exco**. Let me pull in the right Section Head to weigh in.${note}`,
      },
      {
        speakerId: "roshan-pillai",
        text: "Ready on the technical & AI Sandbox side—just tag `@Roshan` or `@All` if you want a full department breakdown.",
      },
    ];
  }

  // Department channels
  const lead =
    AI_STAFF_ROSTER.find((s) => s.id === channel.leadId) ?? AI_STAFF_ROSTER[1];
  const turns: GroupSpeakerTurn[] = [
    {
      speakerId: lead.id,
      text: `Copy that, Boss. In **#${channel.name}**, I'm leading this workstream for ${lead.department}. I'll prepare a crisp action plan and flag any cross-floor dependencies.${note}`,
    },
  ];
  if (wantsAll || targetIds.includes("may-abbott")) {
    turns.push({
      speakerId: "may-abbott",
      text: `I'm aligned with ${lead.name} here—once the plan is ready, we'll surface any budget or space sign-offs in your CEO Inbox.`,
    });
  }
  return turns;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const channelId: string = body?.channelId ?? "management-exco";
    const messages: IncomingGroupMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];
    const mentionIds: string[] = Array.isArray(body?.mentionIds)
      ? body.mentionIds
      : [];

    const channel =
      COMMS_CHANNELS.find((c) => c.id === channelId) ?? COMMS_CHANNELS[0];
    const members = AI_STAFF_ROSTER.filter((s) =>
      channel.memberIds.includes(s.id)
    );
    const lastUserMessage =
      messages.filter((m) => m.role === "user").pop()?.content ?? "";

    const geminiKey = process.env.GEMINI_API_KEY;
    let fallbackReason = !geminiKey ? "No API key configured" : undefined;

    if (geminiKey) {
      const memberRoster = members
        .map(
          (m) =>
            `- ${m.id} (${m.name}, ${m.title}, ${m.department}): ${m.systemPrompt}`
        )
        .join("\n");

      const mentionInstruction = mentionIds.includes("all")
        ? "The CEO tagged @all — every member in this channel should give a concise 1-2 sentence response in character."
        : mentionIds.length > 0
        ? `The CEO specifically tagged: ${mentionIds.join(
            ", "
          )}. Have those tagged members respond (and optionally May Abbott if strategic coordination is needed).`
        : channel.kind === "management"
        ? "Pick the most relevant 1-3 speakers (typically May Abbott as Head of IEO plus 1-2 relevant Section Heads) so the discussion feels natural and not noisy."
        : `Have the channel lead (${channel.leadId}) respond primarily, and optionally have May Abbott chime in briefly only if executive alignment is needed.`;

      const transcript = messages
        .slice(-10)
        .map((m) => {
          if (m.role === "user") return `CEO (Boss): ${m.content}`;
          const sp = AI_STAFF_ROSTER.find((s) => s.id === m.speakerId);
          return `${sp?.name ?? "Staff"}: ${m.content}`;
        })
        .join("\n");

      const prompt = `Channel: #${channel.name} (${channel.description})
Channel Members:
${memberRoster}

Hub Context:
${buildHubSummary()}

Conversation so far:
${transcript}

Routing instruction:
${mentionInstruction}

Return ONLY raw valid JSON (no markdown code fences) with this exact shape:
{
  "responses": [
    { "speakerId": "<valid member id from channel>", "text": "<concise executive response addressed to Boss/CEO, markdown bullets allowed>" }
  ]
}`;

      const leadMember =
        AI_STAFF_ROSTER.find((s) => s.id === channel.leadId) ?? AI_STAFF_ROSTER[0];
      const toolCtx: ToolExecutionContext = {
        actorId: leadMember.id,
        actorName: leadMember.name,
        defaultDepartment: leadMember.department,
        defaultChannelId: channel.id,
        createdDecisions: [] as CeoInboxItem[],
        toolActions: [],
      };

      const geminiResult = await callGeminiWithTools(
        geminiKey,
        {
          systemInstruction:
            "You orchestrate multi-agent executive group chats at IEO Hub. Keep each speaker's turn sharp, distinct, candid, and concise. You have live tools to read/update the Asset Register, log PoC/partner pipeline items, and post 'Decision Required' action cards into this channel whenever requested or warranted.",
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          functionDeclarations: HUB_TOOL_DECLARATIONS,
          temperature: 0.65,
          maxOutputTokens: 1100,
        },
        (name, args) => executeHubToolCall(name, args, toolCtx)
      );

      if (geminiResult.ok) {
        try {
          const cleaned = geminiResult.text
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();
          const parsed = JSON.parse(cleaned);
          const validIds = new Set(channel.memberIds);
          const responses: GroupSpeakerTurn[] = Array.isArray(parsed?.responses)
            ? parsed.responses
                .filter(
                  (r: GroupSpeakerTurn) =>
                    r &&
                    typeof r.speakerId === "string" &&
                    typeof r.text === "string" &&
                    validIds.has(r.speakerId) &&
                    r.text.trim().length > 0
                )
                .map((r: GroupSpeakerTurn) => ({
                  speakerId: r.speakerId,
                  text: r.text.trim(),
                }))
            : [];

          if (responses.length > 0) {
            await persistChannelTurns(channel.id, [
              ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
              ...responses.map((r) => ({
                role: "assistant" as const,
                speakerId: r.speakerId,
                content: r.text,
              })),
            ]);
            return NextResponse.json({
              responses,
              mode: "gemini",
              toolActions: toolCtx.toolActions,
              createdDecisions: toolCtx.createdDecisions,
            });
          }
        } catch {
          fallbackReason = "Invalid JSON from Gemini";
        }
      } else {
        fallbackReason = geminiResult.reason;
      }
    }

    const fallbackResponses = generateGroupFallback(
      channel.id,
      lastUserMessage,
      mentionIds,
      Boolean(geminiKey)
    );
    await persistChannelTurns(channel.id, [
      ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
      ...fallbackResponses.map((r) => ({
        role: "assistant" as const,
        speakerId: r.speakerId,
        content: r.text,
      })),
    ]);

    return NextResponse.json({
      responses: fallbackResponses,
      mode: "simulation",
      fallbackReason,
    });
  } catch (error) {
    console.error("Group chat error:", error);
    return NextResponse.json(
      { error: "Failed to process group chat" },
      { status: 500 }
    );
  }
}
