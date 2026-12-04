import { NextRequest, NextResponse } from "next/server";
import {
  AI_STAFF_ROSTER,
  DEMO_ROBOT_ROSTER,
  GROUND_FLOOR_ROOMS,
  LEVEL_1_ROOMS,
  type CeoInboxItem,
} from "@/components/virtual-hub/hub-data";
import { callGeminiWithRetry, callGeminiWithTools } from "@/lib/gemini";
import {
  executeHubToolCall,
  HUB_TOOL_DECLARATIONS,
  type ToolExecutionContext,
} from "@/lib/hub-agent-tools";
import { persistChannelTurns } from "@/lib/hub-persistence";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

function buildHubContextSummary() {
  const gf = GROUND_FLOOR_ROOMS.map((r) => {
    const assets = r.assets?.map((a) => `${a.name} (${a.qty})`).join(", ");
    return `${r.number}. ${r.name} (${r.zone}, ${r.sizeSqft} sqft, ${r.capacityPax} pax${
      assets ? `; Assets: ${assets}` : ""
    })`;
  }).join("; ");
  const l1 = LEVEL_1_ROOMS.map(
    (r) => `${r.name} (${r.zone}, ${r.sizeSqft} sqft)`
  ).join("; ");
  const team = AI_STAFF_ROSTER.map(
    (s) => `${s.name} — ${s.title} (${s.department})`
  ).join("; ");

  return `IEO Hub Layout & Assets:\n- Ground Floor (Level 0): ${gf}\n- Level 1 (Staff Office): ${l1}\n- Current Leadership Team: ${team}`;
}

function generateSmartFallback(
  agentId: string,
  userMessage: string,
  hasApiKey: boolean
): string {
  const lower = userMessage.toLowerCase();
  const allAgents = [...AI_STAFF_ROSTER, ...DEMO_ROBOT_ROSTER];
  const agent = allAgents.find((a) => a.id === agentId) ?? AI_STAFF_ROSTER[0];

  if (agent.id === "may-abbott") {
    if (lower.includes("name") || lower.includes("department") || lower.includes("structure") || lower.includes("ronald") || lower.includes("phin") || lower.includes("akbar")) {
      return "Boss, I've drafted a fresh structure under me so we don't copy the old EIP org chart verbatim: (1) Roshan Pillai leading AI Sandbox & Solution Architecture, (2) Jia Hui Tan leading Digital Experience & Operations, and (3) Aiman Hakim leading Ventures & Partner Alliances. Look at their Level 1 pods—tell me which names or titles you'd like to tweak or veto.";
    }
    if (lower.includes("sandbox") || lower.includes("test lab")) {
      return "Right now Test Labs 1–4 downstairs are modeled as physical rooms, which is our biggest digital-first gap. If we let Roshan Pillai link them to the Level 1 AI Sandbox War Room, enterprises can test PoCs with synthetic data and PDPA guardrails remotely. Should I greenlight Roshan to spec that out?";
    }
    if (lower.includes("flaw") || lower.includes("improve") || lower.includes("ground")) {
      return "Looking at our 22 Ground Floor areas, we have 4,935 sqft dedicated to physical Experience & Demo zones. That's great for visual storytelling, Boss, but without remote digital demo links and live sandbox scorecards, we're capped at physical foot traffic. Let's have Jia Hui digitize the Presentation & Demo areas next.";
    }
    return hasApiKey
      ? "Understood, Boss. As Head of IEO, I'm coordinating Roshan, Jia Hui, and Aiman on Level 1 to align our digital-first strategy. (Gemini is temporarily experiencing high demand right now, so I'm answering in local simulation mode.)"
      : "Understood, Boss. As Head of IEO, I'm coordinating Roshan, Jia Hui, and Aiman on Level 1 to align our digital-first strategy. (Tip: Add GEMINI_API_KEY or OPENAI_API_KEY to .env.local to unlock my full live LLM brain—right now I'm running in local executive simulation mode.)";
  }

  if (agent.id === "roshan-pillai") {
    return "Hey Boss! Roshan Pillai here from the AI Sandbox & War Room. I'm ready to turn Test Labs 1–4 downstairs into isolated AI Sandboxes with synthetic telco/enterprise datasets and automated TRL benchmarks. Want me to coordinate with May Abbott on the architecture?";
  }
  if (agent.id === "jia-hui-tan") {
    return "Hi Boss! Jia Hui Tan here. Under May Abbott's direction, I'm overseeing the Ground Floor Presentation Area, Open Demo Area, and Demo Areas 1–2 so every demo space works seamlessly for both onsite and remote enterprise clients.";
  }
  if (agent.id === "aiman-hakim") {
    return "Hi Boss! Aiman Hakim here from Ventures & Partner Alliances. I'm focused on matching our validated AI Sandbox solutions with enterprise buyers and startup partners so we drive real commercialization.";
  }
  return `${agent.name} (${agent.title}) reporting in from ${agent.locationLabel}. All telemetry and navigation systems are nominal in Space Config #4!`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const agentId: string = body?.agentId ?? "may-abbott";
    const messages: IncomingMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];

    const allAgents = [...AI_STAFF_ROSTER, ...DEMO_ROBOT_ROSTER];
    const agent =
      allAgents.find((a) => a.id === agentId) ?? AI_STAFF_ROSTER[0];
    const lastUserMessage =
      messages.filter((m) => m.role === "user").pop()?.content ?? "";

    const catalogMeta = [
      agent.cadenceStyle ? `Cadence: ${agent.cadenceStyle}` : "",
      agent.coreMandate ? `Core Mandate: ${agent.coreMandate}` : "",
      agent.sopSteps?.length
        ? `SOP Steps: ${agent.sopSteps.join(" -> ")}`
        : "",
      agent.escalationTriggers?.length
        ? `Escalation Triggers: ${agent.escalationTriggers.join("; ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const nowStr = new Date().toLocaleString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const systemPrompt = `${agent.systemPrompt}${
      catalogMeta ? `\n\nAgent Catalog Profile:\n${catalogMeta}` : ""
    }\n\nCurrent Real Local Time: ${nowStr} (IEO Hub operates 24/7 nonstop).\n\n${buildHubContextSummary()}\n\nTerminology rules: This facility is an Innovation Hub (IEO Hub)—NEVER refer to it as a "shop" or "shop floor" (use "Innovation Hub", "IEO Hub", or "hub floor"). Refer to Roshan Pillai, Jia Hui Tan, and Aiman Hakim as "Section Heads", never "leads".\n\nKeep responses executive, candid, and directly addressed to the user as "Boss" or "CEO". Be concise by default, and switch to formal, zero-slang structured technical bullets when documenting assets, SOPs, or specs.`;

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    let fallbackReason = !geminiKey && !openaiKey ? "No API key configured" : undefined;

    // 1. Try Gemini API if configured (with function calling for leadership agents)
    if (geminiKey) {
      const contents = messages.map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      }));

      const isLeadership = AI_STAFF_ROSTER.some((s) => s.id === agent.id);
      if (isLeadership) {
        const defaultChannelMap: Record<string, string> = {
          "may-abbott": "management-exco",
          "roshan-pillai": "dept-ai-sandbox",
          "jia-hui-tan": "dept-digital-exp",
          "aiman-hakim": "dept-ventures",
        };
        const toolCtx: ToolExecutionContext = {
          actorId: agent.id,
          actorName: agent.name,
          defaultDepartment: agent.department,
          defaultChannelId: defaultChannelMap[agent.id] ?? "management-exco",
          createdDecisions: [] as CeoInboxItem[],
          toolActions: [],
        };

        const toolPrompt = `${systemPrompt}\n\nYou have live tools to read/update the Asset Register, log PoC/partner pipeline items, and post 'Decision Required' cards for the CEO. Use them whenever the CEO asks you to check/update assets, log a PoC/partner, or submit a decision for approval.`;

        const geminiResult = await callGeminiWithTools(
          geminiKey,
          {
            systemInstruction: toolPrompt,
            contents,
            functionDeclarations: HUB_TOOL_DECLARATIONS,
            temperature: 0.65,
            maxOutputTokens: 1200,
          },
          (name, args) => executeHubToolCall(name, args, toolCtx)
        );

        if (geminiResult.ok) {
          await persistChannelTurns(`dm-${agent.id}`, [
            ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
            { role: "assistant", speakerId: agent.id, content: geminiResult.text },
          ]);
          return NextResponse.json({
            reply: geminiResult.text,
            mode: "gemini",
            toolActions: toolCtx.toolActions,
            createdDecisions: toolCtx.createdDecisions,
          });
        }
        fallbackReason = geminiResult.reason;
      } else {
        const geminiResult = await callGeminiWithRetry(geminiKey, {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 1200 },
        });

        if (geminiResult.ok) {
          await persistChannelTurns(`dm-${agent.id}`, [
            ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
            { role: "assistant", speakerId: agent.id, content: geminiResult.text },
          ]);
          return NextResponse.json({ reply: geminiResult.text, mode: "gemini" });
        }
        fallbackReason = geminiResult.reason;
      }
    }

    // 2. Try OpenAI API if configured
    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
          temperature: 0.7,
          max_tokens: 350,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content?.trim() ?? "";
        if (reply) {
          await persistChannelTurns(`dm-${agent.id}`, [
            ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
            { role: "assistant", speakerId: agent.id, content: reply },
          ]);
          return NextResponse.json({ reply, mode: "openai" });
        }
      }
    }

    // 3. Fallback simulation mode if APIs are unavailable
    const fallbackReply = generateSmartFallback(
      agentId,
      lastUserMessage,
      Boolean(geminiKey || openaiKey)
    );
    await persistChannelTurns(`dm-${agent.id}`, [
      ...(lastUserMessage ? [{ role: "user" as const, content: lastUserMessage }] : []),
      { role: "assistant", speakerId: agent.id, content: fallbackReply },
    ]);
    return NextResponse.json({
      reply: fallbackReply,
      mode: "simulation",
      fallbackReason,
    });
  } catch (error) {
    console.error("Virtual Hub chat error:", error);
    return NextResponse.json(
      { error: "Failed to process virtual hub chat" },
      { status: 500 }
    );
  }
}
