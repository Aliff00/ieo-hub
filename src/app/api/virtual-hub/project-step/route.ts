import { NextRequest, NextResponse } from "next/server";
import { AI_STAFF_ROSTER } from "@/components/virtual-hub/hub-data";
import { callGeminiWithRetry } from "@/lib/gemini";
import { db } from "@/lib/db";
import {
  PROJECT_STAGES,
  type ProjectDialogueTurn,
  type ProjectStageOutput,
} from "@/lib/hub-project-mode";

function buildDeterministicFallback(
  stageIndex: number,
  problemStatement: string,
  userInterjection?: string,
  priorArtifact?: string
): ProjectStageOutput {
  const stage = PROJECT_STAGES[stageIndex] ?? PROJECT_STAGES[0];
  const interjNote = userInterjection?.trim()
    ? ` (CEO constraint factored in: "${userInterjection.trim()}")`
    : "";

  switch (stageIndex) {
    case 0:
      return {
        stageIndex: 0,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "may-abbott",
            speakerName: "May Abbott",
            thought: "Scoping CEO mandate",
            speech: `Right, Boss. Let's cut through the noise on "${problemStatement.slice(
              0,
              75
            )}".${interjNote} Roshan owns infra feasibility, Jia Hui owns Ground Floor ops, Aiman owns partner intake.`,
          },
          {
            speakerId: "aiman-hakim",
            speakerName: "Aiman Hakim",
            thought: "Checking acceptance criteria",
            speech:
              "Understood, May. Before we commit, let's lock measurable acceptance criteria so partners can't move the goalposts mid-sprint.",
          },
        ],
        artifactTitle: "Project Brief & Scope Charter",
        artifactVersion: "v0.1",
        artifactContent: `## Scope Charter — IEO Hub\n- **Objective:** ${problemStatement}\n- **Executive Sponsor:** CEO (Human-in-the-Loop Gate)\n- **Orchestrator:** May Abbott (Head of IEO Hub)\n- **Section Leads:** Roshan Pillai (Testbed/BAS), Jia Hui Tan (Floor Ops), Aiman Hakim (Solutions/Ventures)${
          userInterjection?.trim()
            ? `\n- **CEO Directive:** ${userInterjection.trim()}`
            : ""
        }`,
      };

    case 1:
      return {
        stageIndex: 1,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "roshan-pillai",
            speakerName: "Roshan Pillai",
            thought: "Auditing Test Lab limits",
            speech:
              "Wait lah—if we push full load onto Test Labs 1–4 without isolating synthetic datasets, Colo Server cooling and PDPA compliance both take a hit leh.",
          },
          {
            speakerId: "jia-hui-tan",
            speakerName: "Jia Hui Tan",
            thought: "Drafting floor logistics",
            speech:
              "Also flagging that Demo Area 2's 5G Router is still staged in Pantry Area, and we need clear Space Config #4 partition timings.${interjNote}".replace(
                "${interjNote}",
                interjNote
              ),
          },
        ],
        artifactTitle: "Technical & Operations Spec",
        artifactVersion: "v0.1",
        artifactContent: `## Architecture & Operations Specification (v0.1)\n1. **Infrastructure Boundary:** Route PoC compute through Test Labs 1–4 isolated VLAN with synthetic dataset generator.\n2. **Floor Readiness:** Lock Space Config #4 partition schedule and confirm Unilumin LED sync.\n3. **Open Risk (Unresolved):** Demo Area 2 5G Router placement & thermal ceiling during peak demo hours.${
          userInterjection?.trim()
            ? `\n4. **CEO Interjection:** ${userInterjection.trim()}`
            : ""
        }`,
      };

    case 2:
      return {
        stageIndex: 2,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "may-abbott",
            speakerName: "May Abbott",
            thought: "Convening U-table review",
            speech:
              "All three leads at the table now. Don't nod along—surface every edge case and trade-off before I sign off on v0.2.",
          },
          {
            speakerId: "roshan-pillai",
            speakerName: "Roshan Pillai",
            thought: "Challenging timeline buffer",
            speech:
              "Honestly, a 24-hour cutover is too tight lah. Give me a hard fallback to synthetic replay if BAS HVAC spikes above threshold.",
          },
          {
            speakerId: "aiman-hakim",
            speakerName: "Aiman Hakim",
            thought: "Reviewing failure modes",
            speech:
              "Agreed on Roshan's fallback. Plus, what happens if an unescorted contractor walks past Spine Corridor toward Colo Server Room? We need CCTV + badge gating.${interjNote}".replace(
                "${interjNote}",
                interjNote
              ),
          },
        ],
      };

    case 3:
      return {
        stageIndex: 3,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "may-abbott",
            speakerName: "May Abbott",
            thought: "Assigning workstreams",
            speech: `Decision locked: Roshan drafts the synthetic failover & PDPA gate, Jia Hui updates the Config #4 floor & escort runbook, Aiman prepares the CEO approval brief.${interjNote}`,
          },
          {
            speakerId: "jia-hui-tan",
            speakerName: "Jia Hui Tan",
            thought: "Returning to workspace",
            speech:
              "On it—heading back to my pod to compile the formal v0.2 runbook and clear the asset register notes.",
          },
        ],
      };

    case 4:
      return {
        stageIndex: 4,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "aiman-hakim",
            speakerName: "Aiman Hakim",
            thought: "Peer-reviewing v0.1 spec",
            speech:
              "Caught one gap in v0.1: the failover trigger didn't link Aquila BAS thermal alerts to Test Lab throttling. Patched cleanly in v0.2.",
          },
          {
            speakerId: "roshan-pillai",
            speakerName: "Roshan Pillai",
            thought: "Validating v0.2 spec",
            speech:
              "Solid catch, Aiman. v0.2 looks tight lah—both PDPA masking and BAS thermal cutoff are deterministic now.",
          },
        ],
        artifactTitle: "Technical & Operations Spec",
        artifactVersion: "v0.2",
        artifactContent: `${
          priorArtifact ? `${priorArtifact}\n\n` : ""
        }## Formal Revision (v0.2 — Peer Reviewed)\n1. **Synthetic Failover:** Automatic fallback to War Room pre-validated synthetic replay if Test Lab latency > 120 ms or BAS load > 85%.\n2. **Restricted Perimeter Guardrail:** HikCentral GF-CAM-10/11/13 trigger instant alert on unescorted contractor entry past Spine Corridor.\n3. **Network Continuity:** Pantry 5G Router bridged with dual failover for Space Config #4 Robotics Arena.${
          userInterjection?.trim()
            ? `\n4. **Incorporated CEO Note:** ${userInterjection.trim()}`
            : ""
        }`,
        diff: {
          filename: "project-execution-spec.md",
          fromVersion: "v0.1",
          toVersion: "v0.2",
          removedLines: [
            "- Open Risk: thermal ceiling & 5G router placement unresolved",
            "- Failover: manual operator switch during Test Lab overload",
          ],
          addedLines: [
            "+ Failover: automated Aquila BAS thermal + latency synthetic fallback",
            "+ Security: GF-CAM-10/11/13 unescorted contractor alert wired to Command Center",
            "+ Network: Pantry 5G Router dual-bridged for Space Config #4 demo showcase",
          ],
        },
      };

    case 5:
    default: {
      const id = `dec-proj-${Date.now().toString(36)}`;
      return {
        stageIndex: 5,
        stageLabel: stage.label,
        mode: "simulation",
        userInterjection,
        dialogueTurns: [
          {
            speakerId: "may-abbott",
            speakerName: "May Abbott",
            thought: "Pinning CEO approval card",
            speech: `Boss, v0.2 passed internal peer review across all three leads. I've pinned the formal sign-off card to your Activity & Approvals rail.${interjNote}`,
          },
        ],
        escalation: {
          id,
          channelId: "management-exco",
          title: `Approve Execution: ${problemStatement.slice(0, 56)}`,
          department: "Innovation, Ecosystem & Orchestration",
          reportedBy: "May Abbott",
          summary: `Completed 6-stage engineering & ops review (v0.2) incorporating Roshan's PDPA/BAS guardrails, Jia Hui's Config #4 staging, and Aiman's partner gate.${
            userInterjection?.trim()
              ? ` Includes CEO steering: "${userInterjection.trim()}".`
              : ""
          }`,
          recommendation:
            "Approve v0.2 production execution and authorize deployment window across Test Labs 1–4 & Ground Floor Demo Arena.",
          status: "pending",
        },
      };
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const stageIndex = Math.max(
      0,
      Math.min(5, Number(body?.stageIndex ?? 0))
    );
    const problemStatement = String(
      body?.problemStatement ?? "Optimize IEO Hub operations"
    ).trim();
    const userInterjection = body?.userInterjection
      ? String(body.userInterjection).trim()
      : undefined;
    const priorArtifact = body?.priorArtifact
      ? String(body.priorArtifact)
      : undefined;
    const completedSummaries: string[] = Array.isArray(body?.completedSummaries)
      ? body.completedSummaries.map(String)
      : [];

    const stage = PROJECT_STAGES[stageIndex] ?? PROJECT_STAGES[0];
    const geminiKey = process.env.GEMINI_API_KEY;

    if (geminiKey) {
      const rosterSummary = AI_STAFF_ROSTER.map(
        (s) =>
          `- ${s.id} (${s.name}): ${s.cadenceStyle ?? s.title}. Mandate: ${
            s.coreMandate ?? s.department
          }`
      ).join("\n");

      const stageGuidance: Record<number, string> = {
        0: "Stage 1 (Problem Statement): May Abbott breaks down the CEO's problem statement sharply and assigns initial leads; produce a v0.1 formal Scope Charter artifact.",
        1: "Stage 2 (Requirements Gathering): Leads gather constraints, exercise MANDATORY PUSHBACK flagging concrete trade-offs/bottlenecks (Roshan uses natural 'lah'/'leh' skepticism in dialogue), and produce a formal zero-slang v0.1 Technical & Ops Spec.",
        2: "Stage 3 (Meeting Room Sync): All 4 leads meet in the Executive Boardroom U-table; showcase lively productive friction and edge-case challenges in 2-3 short dialogue turns (no artifact needed).",
        3: "Stage 4 (Task Delegation): May resolves trade-offs and delegates execution tasks back to section desks in 2 crisp dialogue turns.",
        4: "Stage 5 (Artifact Execution): Peer review catches a concrete gap in v0.1 and produces a formal zero-slang v0.2 Technical Spec PLUS a structured diff (2 removedLines prefixed '- ', 3 addedLines prefixed '+ ').",
        5: "Stage 6 (Human Approval): May summarizes readiness and creates a formal escalation object ({ title, department, reportedBy, summary, recommendation }) for CEO sign-off.",
      };

      const prompt = `Project Problem Statement: ${problemStatement}
Current Stage (${stage.label}): ${stageGuidance[stageIndex]}
${
  userInterjection
    ? `CEO Interjection at this gate: "${userInterjection}" — explicitly address and incorporate this.`
    : ""
}
${
  completedSummaries.length > 0
    ? `Prior stage summaries:\n${completedSummaries.join("\n")}`
    : ""
}
${priorArtifact ? `Prior Artifact Content:\n${priorArtifact}` : ""}

Team Roster:
${rosterSummary}

CRITICAL RULES:
- Dialogue layer ("speech" and "thought"): rich cultural cadence ('lah'/'leh' for Roshan, crisp British-Malay directness for May), playful tension, short 1-2 sentence speech, 3-5 word thought.
- Artifact layer ("artifactContent", "diff", "escalation"): strictly formal, clean, zero-slang engineering documentation.

Return ONLY raw valid JSON matching this schema:
{
  "dialogueTurns": [
    { "speakerId": "may-abbott | roshan-pillai | jia-hui-tan | aiman-hakim", "speakerName": "...", "thought": "3-5 words", "speech": "1-2 short sentences" }
  ],
  "artifactTitle": "optional string",
  "artifactVersion": "v0.1 or v0.2 if applicable",
  "artifactContent": "optional formal markdown string",
  "diff": { "filename": "project-execution-spec.md", "fromVersion": "v0.1", "toVersion": "v0.2", "removedLines": ["- ..."], "addedLines": ["+ ..."] },
  "escalation": { "title": "...", "department": "...", "reportedBy": "May Abbott", "summary": "...", "recommendation": "..." }
}`;

      const geminiResult = await callGeminiWithRetry(geminiKey, {
        systemInstruction: {
          parts: [
            {
              text: "You orchestrate Mode 1 Project Development inside IEO Hub. Strictly enforce separation of concerns (candid cultural dialogue vs zero-slang formal technical artifacts) and productive friction.",
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 1300,
          responseMimeType: "application/json",
        },
      });

      if (geminiResult.ok) {
        try {
          const parsed = JSON.parse(geminiResult.text);
          const validIds = new Set(AI_STAFF_ROSTER.map((s) => s.id));
          const dialogueTurns: ProjectDialogueTurn[] = Array.isArray(
            parsed?.dialogueTurns
          )
            ? parsed.dialogueTurns
                .filter(
                  (t: ProjectDialogueTurn) =>
                    t &&
                    validIds.has(t.speakerId) &&
                    typeof t.speech === "string" &&
                    t.speech.trim().length > 0
                )
                .map((t: ProjectDialogueTurn) => {
                  const staff = AI_STAFF_ROSTER.find(
                    (s) => s.id === t.speakerId
                  );
                  return {
                    speakerId: t.speakerId,
                    speakerName: staff?.name ?? t.speakerName,
                    thought: String(t.thought ?? "Working on gate").slice(0, 48),
                    speech: t.speech.trim(),
                  };
                })
            : [];

          if (dialogueTurns.length > 0) {
            let escalationObj: ProjectStageOutput["escalation"];
            if (stageIndex === 5 && parsed?.escalation?.title) {
              const id = `dec-proj-${Date.now().toString(36)}`;
              escalationObj = {
                id,
                channelId: "management-exco",
                title: String(parsed.escalation.title).trim(),
                department: String(
                  parsed.escalation.department ??
                    "Innovation, Ecosystem & Orchestration"
                ).trim(),
                reportedBy: String(
                  parsed.escalation.reportedBy ?? "May Abbott"
                ).trim(),
                summary: String(parsed.escalation.summary ?? "").trim(),
                recommendation: String(
                  parsed.escalation.recommendation ?? ""
                ).trim(),
                status: "pending",
              };
              try {
                await db.hubDecision.create({
                  data: {
                    id: escalationObj.id,
                    channelId: escalationObj.channelId,
                    title: escalationObj.title,
                    department: escalationObj.department,
                    reportedBy: escalationObj.reportedBy,
                    summary: escalationObj.summary,
                    recommendation: escalationObj.recommendation,
                    status: "pending",
                  },
                });
              } catch {
                // DB offline — still return to UI
              }
            }

            const output: ProjectStageOutput = {
              stageIndex,
              stageLabel: stage.label,
              mode: "gemini",
              userInterjection,
              dialogueTurns,
              ...(parsed.artifactTitle
                ? { artifactTitle: String(parsed.artifactTitle) }
                : {}),
              ...(parsed.artifactVersion
                ? { artifactVersion: String(parsed.artifactVersion) }
                : {}),
              ...(parsed.artifactContent
                ? { artifactContent: String(parsed.artifactContent) }
                : {}),
              ...(stageIndex === 4 &&
              parsed.diff &&
              Array.isArray(parsed.diff.addedLines)
                ? {
                    diff: {
                      filename: String(
                        parsed.diff.filename ?? "project-execution-spec.md"
                      ),
                      fromVersion: String(parsed.diff.fromVersion ?? "v0.1"),
                      toVersion: String(parsed.diff.toVersion ?? "v0.2"),
                      removedLines: Array.isArray(parsed.diff.removedLines)
                        ? parsed.diff.removedLines.map(String)
                        : [],
                      addedLines: parsed.diff.addedLines.map(String),
                    },
                  }
                : {}),
              ...(escalationObj ? { escalation: escalationObj } : {}),
            };
            return NextResponse.json(output);
          }
        } catch {
          // Fall through to deterministic fallback
        }
      }
    }

    const fallback = buildDeterministicFallback(
      stageIndex,
      problemStatement,
      userInterjection,
      priorArtifact
    );
    if (fallback.escalation) {
      try {
        await db.hubDecision.create({
          data: {
            id: fallback.escalation.id,
            channelId: fallback.escalation.channelId,
            title: fallback.escalation.title,
            department: fallback.escalation.department,
            reportedBy: fallback.escalation.reportedBy,
            summary: fallback.escalation.summary,
            recommendation: fallback.escalation.recommendation,
            status: "pending",
          },
        });
      } catch {
        // DB offline — continue
      }
    }

    return NextResponse.json(fallback);
  } catch (error) {
    console.error("Project step error:", error);
    return NextResponse.json(
      { error: "Failed to execute project stage" },
      { status: 500 }
    );
  }
}
