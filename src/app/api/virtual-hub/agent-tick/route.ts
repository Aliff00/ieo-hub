import { NextRequest, NextResponse } from "next/server";
import {
  AI_STAFF_ROSTER,
  type CeoInboxItem,
} from "@/components/virtual-hub/hub-data";
import { callGeminiWithTools } from "@/lib/gemini";
import {
  executeHubToolCall,
  HUB_TOOL_DECLARATIONS,
  type ToolExecutionContext,
} from "@/lib/hub-agent-tools";
import {
  HOME_DESK_SEATS,
  LEVEL_1_ZONE_SPOTS,
  type Level1ZoneKey,
} from "@/lib/hub-simulation";

const AUTONOMOUS_FALLBACKS: Record<
  string,
  {
    zone: Level1ZoneKey;
    thought: string;
    speech?: string;
    activity: string;
  }[]
> = {
  "may-abbott": [
    {
      zone: "desk",
      thought: "Reviewing 24/7 ops queue",
      activity: "Reviewed active Ground Floor & Level 1 operational readiness.",
    },
    {
      zone: "workspace",
      thought: "Checking Section Head progress",
      speech: "Keep the sandbox and floor logs tight—no surprises for the Boss.",
      activity: "Checked in with Section Heads at the Staff Open Workspace.",
    },
    {
      zone: "boardroom",
      thought: "Auditing ExCo agenda",
      activity: "Reviewed upcoming CEO escalation items in the Executive Boardroom.",
    },
  ],
  "roshan-pillai": [
    {
      zone: "meeting-2",
      thought: "Testing synthetic sandbox",
      activity: "Ran continuous synthetic dataset & latency checks for Test Labs 1–4.",
    },
    {
      zone: "lounge",
      thought: "Grabbing coffee break",
      speech: "Taking 5 for kopi lah—synthetic sandbox pipelines are holding steady.",
      activity: "Stepped into Staff Lounge & Pantry while background benchmarks ran.",
    },
    {
      zone: "may-office",
      thought: "Syncing BAS thresholds",
      activity: "Updated May Abbott on Colo Server thermal headroom & PDPA guardrails.",
    },
  ],
  "jia-hui-tan": [
    {
      zone: "workspace",
      thought: "Checking Ground Floor AV",
      activity: "Monitored Unilumin LED wall & Space Config #4 readiness.",
    },
    {
      zone: "lounge",
      thought: "Staging VIP hospitality",
      activity: "Coordinated pantry & catering flow in Staff Lounge & Pantry.",
    },
    {
      zone: "may-office",
      thought: "Confirming vendor passes",
      speech: "May, external rigging permits and Demo Area 2 router logs are up to date.",
      activity: "Reported Ground Floor vendor permit status at May Abbott's Office.",
    },
  ],
  "aiman-hakim": [
    {
      zone: "workspace",
      thought: "Scoring partner pilots",
      activity: "Evaluated incoming robotics & 5G enterprise partner problem statements.",
    },
    {
      zone: "boardroom",
      thought: "Prepping CIO pitch deck",
      activity: "Prepared commercial PoC scorecard in the Executive Boardroom.",
    },
    {
      zone: "lounge",
      thought: "Reviewing startup EOIs",
      speech: "Two new robotics startups just cleared initial commercial fit.",
      activity: "Reviewed startup EOI pipeline notes in the Staff Lounge.",
    },
  ],
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const agentId = String(body?.agentId ?? "may-abbott");
    const recentFeed: string[] = Array.isArray(body?.recentFeed)
      ? body.recentFeed.slice(0, 4).map(String)
      : [];

    const agent =
      AI_STAFF_ROSTER.find((s) => s.id === agentId) ?? AI_STAFF_ROSTER[0];
    const nowStr = new Date().toLocaleString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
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

      const prompt = `Current Real Local Time: ${nowStr} (IEO Hub operates 24/7 nonstop).
You are acting autonomously at your own pace in the office right now.
Recent Hub Activity:
${recentFeed.length > 0 ? recentFeed.join("\n") : "- Normal 24/7 hub operations"}

Choose ONE natural next action based on your mandate (${agent.coreMandate ?? agent.department}) and the current real time:
- Pick a Level 1 zone to walk to: "desk", "workspace", "lounge", "boardroom", "may-office", or "meeting-2".
- Optionally use a tool ONLY if genuinely needed (e.g., read_asset_register, log_pipeline_item, or update_asset_record). Avoid spamming decision cards unless there is a real escalation.
- Return ONLY raw JSON:
{
  "zone": "desk | workspace | lounge | boardroom | may-office | meeting-2",
  "thought": "3-5 word internal task/thought",
  "speech": "optional 1 short sentence if saying something aloud, or empty string",
  "activity": "1 crisp sentence summarizing what you just worked on"
}`;

      const res = await callGeminiWithTools(
        geminiKey,
        {
          systemInstruction: `${agent.systemPrompt}\n\nYou are working autonomously in a 24/7 nonstop AI innovation hub. Act naturally at your own pace.`,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          functionDeclarations: HUB_TOOL_DECLARATIONS,
          temperature: 0.8,
          maxOutputTokens: 450,
        },
        (name, args) => executeHubToolCall(name, args, toolCtx),
        2
      );

      if (res.ok) {
        try {
          const cleaned = res.text
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();
          const parsed = JSON.parse(cleaned);
          const rawZone = String(parsed?.zone ?? "desk") as Level1ZoneKey;
          const zone: Level1ZoneKey = LEVEL_1_ZONE_SPOTS[rawZone]
            ? rawZone
            : "desk";
          const spot =
            zone === "desk"
              ? HOME_DESK_SEATS[agent.id] ?? {
                  label: agent.deskZone ?? "Home Desk",
                  coords: agent.position,
                  seated: true,
                }
              : LEVEL_1_ZONE_SPOTS[zone];

          return NextResponse.json({
            agentId: agent.id,
            zone,
            zoneLabel: spot.label,
            targetPos: spot.coords,
            facePos: spot.facePos,
            seated: spot.seated ?? true,
            thought: String(parsed?.thought ?? "Working at desk").slice(0, 46),
            speech:
              typeof parsed?.speech === "string" && parsed.speech.trim()
                ? parsed.speech.trim().slice(0, 140)
                : undefined,
            activity: String(
              parsed?.activity ?? `Worked on ${agent.department} tasks.`
            ),
            toolActions: toolCtx.toolActions,
            createdDecisions: toolCtx.createdDecisions,
            mode: "gemini",
          });
        } catch {
          // Fall through to autonomous fallback
        }
      }
    }

    const pool =
      AUTONOMOUS_FALLBACKS[agent.id] ?? AUTONOMOUS_FALLBACKS["may-abbott"];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const spot =
      pick.zone === "desk"
        ? HOME_DESK_SEATS[agent.id] ?? {
            label: agent.deskZone ?? "Home Desk",
            coords: agent.position,
            seated: true,
          }
        : LEVEL_1_ZONE_SPOTS[pick.zone];

    return NextResponse.json({
      agentId: agent.id,
      zone: pick.zone,
      zoneLabel: spot.label,
      targetPos: spot.coords,
      facePos: spot.facePos,
      seated: spot.seated ?? true,
      thought: pick.thought,
      speech: pick.speech,
      activity: pick.activity,
      toolActions: [],
      createdDecisions: [],
      mode: "autonomous",
    });
  } catch (error) {
    console.error("Agent tick error:", error);
    return NextResponse.json(
      { error: "Failed autonomous tick" },
      { status: 500 }
    );
  }
}
