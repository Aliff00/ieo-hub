import type { CeoInboxItem } from "@/components/virtual-hub/hub-data";

export type PlaybackSpeed = 0 | 1 | 2;

export interface AgentLiveState {
  targetPos?: [number, number];
  facePos?: [number, number];
  seated?: boolean;
  thought?: string;
  speech?: string;
}

export interface ActivityDiff {
  filename: string;
  fromVersion: string;
  toVersion: string;
  removedLines: string[];
  addedLines: string[];
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  kind: "handoff" | "tool" | "speech" | "artifact" | "decision";
  actorId: string;
  actorName: string;
  actorColor: string;
  summary: string;
  detail?: string;
  diff?: ActivityDiff;
}

export const BOARDROOM_SEATS: Record<string, [number, number]> = {
  "may-abbott": [32.445, 3.545],
  "roshan-pillai": [29.325, 1.125],
  "jia-hui-tan": [35.565, 1.125],
  "aiman-hakim": [29.325, -1.275],
};

export const BOARDROOM_CENTER: [number, number] = [32.445, -1.0];

export const HOME_DESK_SEATS: Record<
  string,
  {
    label: string;
    coords: [number, number];
    facePos: [number, number];
    seated: boolean;
  }
> = {
  "may-abbott": {
    label: "Level 1 · May Abbott's Suite",
    coords: [23.217, 5.16],
    facePos: [23.217, 3.91],
    seated: true,
  },
  "roshan-pillai": {
    label: "Level 1 · AI Sandbox Workstation",
    coords: [-10.77, -3.94],
    facePos: [-10.77, -2.99],
    seated: true,
  },
  "jia-hui-tan": {
    label: "Level 1 · Digital Experience Workstation",
    coords: [0.65, -2.04],
    facePos: [0.65, -2.99],
    seated: true,
  },
  "aiman-hakim": {
    label: "Level 1 · Ventures Workstation",
    coords: [0.65, 3.94],
    facePos: [0.65, 2.99],
    seated: true,
  },
};

export type Level1ZoneKey =
  | "desk"
  | "boardroom"
  | "lounge"
  | "may-office"
  | "workspace"
  | "meeting-2";

export const LEVEL_1_ZONE_SPOTS: Record<
  Level1ZoneKey,
  {
    label: string;
    coords: [number, number];
    facePos?: [number, number];
    seated?: boolean;
  }
> = {
  desk: { label: "Home Desk", coords: [0, 0], seated: true },
  boardroom: {
    label: "Executive Boardroom",
    coords: [32.445, 3.545],
    facePos: [32.445, -1.0],
    seated: true,
  },
  lounge: {
    label: "Staff Lounge & Pantry",
    coords: [7.74, 2.465],
    facePos: [7.74, 4.5],
    seated: true,
  },
  "may-office": {
    label: "May Abbott's Office",
    coords: [23.217, 3.1],
    facePos: [23.217, 4.5],
    seated: true,
  },
  workspace: {
    label: "Staff Open Workspace",
    coords: [-9.17, -2.04],
    facePos: [-9.17, -2.99],
    seated: true,
  },
  "meeting-2": {
    label: "Meeting Room 2",
    coords: [-21.8, -2.79],
    facePos: [-21.8, -3.91],
    seated: true,
  },
};

export interface SimulationBeat {
  id: string;
  durationMs: number;
  agentStates: Record<string, AgentLiveState>;
  event: Omit<ActivityEvent, "id" | "timestamp">;
  escalationDecision?: Omit<CeoInboxItem, "createdAt">;
}

export function formatNowClock(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const INITIAL_ACTIVITY_EVENTS: ActivityEvent[] = [
  {
    id: "act-init-1",
    timestamp: "09:10",
    kind: "handoff",
    actorId: "may-abbott",
    actorName: "May Abbott",
    actorColor: "#818cf8",
    summary: "Delegated Ground Floor Space Config #4 & VIP showcase readiness.",
    detail: "Assigned AI Sandbox guardrails to Roshan and floor ops to Jia Hui.",
  },
  {
    id: "act-init-2",
    timestamp: "09:18",
    kind: "tool",
    actorId: "roshan-pillai",
    actorName: "Roshan Pillai",
    actorColor: "#38bdf8",
    summary: "Executed read_asset_register for Test Labs 1–4 & Robotics Fleet.",
    detail: "Verified 5 SO showcase units (Scout, Beat, Bolt, Ultra, Spark) nominal.",
  },
  {
    id: "act-init-3",
    timestamp: "09:24",
    kind: "artifact",
    actorId: "jia-hui-tan",
    actorName: "Jia Hui Tan",
    actorColor: "#34d399",
    summary: "Updated Ground Floor event staging spec to v0.2.",
    diff: {
      filename: "space-config-4-runbook.md",
      fromVersion: "v0.1",
      toVersion: "v0.2",
      removedLines: [
        "- Demo Area 1 & 2 doors: static wood frames remain closed",
        "- Demo Area 2 5G Router: active in Demo Area 2 rack",
      ],
      addedLines: [
        "+ Config #4: Retract sliding glass partitions for unified Robotics Arena",
        "+ Demo Area 2 5G Router: logged as relocated to Pantry Area",
        "+ Guardrail: Escort pass required past Spine Corridor into Test Labs 1–4",
      ],
    },
  },
];

export const BOARDROOM_SYNC_BEATS: SimulationBeat[] = [
  {
    id: "beat-convene",
    durationMs: 14000,
    agentStates: {
      "may-abbott": {
        targetPos: BOARDROOM_SEATS["may-abbott"],
        facePos: BOARDROOM_CENTER,
        seated: true,
        thought: "Convening boardroom sync",
        speech:
          "Boardroom now, team. Ministry VIP showcase is locked in—flag every bottleneck upfront.",
      },
      "roshan-pillai": {
        targetPos: BOARDROOM_SEATS["roshan-pillai"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Walking to Executive Boardroom",
      },
      "jia-hui-tan": {
        targetPos: BOARDROOM_SEATS["jia-hui-tan"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Walking to Executive Boardroom",
      },
      "aiman-hakim": {
        targetPos: BOARDROOM_SEATS["aiman-hakim"],
        facePos: [32.445, -1.275],
        seated: true,
        thought: "Walking to Executive Boardroom",
      },
    },
    event: {
      kind: "handoff",
      actorId: "may-abbott",
      actorName: "May Abbott",
      actorColor: "#818cf8",
      summary: "Convened Executive Boardroom sync on VIP Showcase Readiness.",
    },
  },
  {
    id: "beat-pushback",
    durationMs: 14000,
    agentStates: {
      "may-abbott": {
        targetPos: BOARDROOM_SEATS["may-abbott"],
        facePos: BOARDROOM_CENTER,
        seated: true,
        thought: "Reviewing timeline risks",
      },
      "roshan-pillai": {
        targetPos: BOARDROOM_SEATS["roshan-pillai"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Auditing Test Lab PDPA",
        speech:
          "Hold on lah May—Test Labs 1–4 still need synthetic PDPA guardrails before we let VIPs touch live AI models.",
      },
      "jia-hui-tan": {
        targetPos: BOARDROOM_SEATS["jia-hui-tan"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Checking floor asset logs",
      },
      "aiman-hakim": {
        targetPos: BOARDROOM_SEATS["aiman-hakim"],
        facePos: [32.445, -1.275],
        seated: true,
        thought: "Reviewing partner intake",
      },
    },
    event: {
      kind: "tool",
      actorId: "roshan-pillai",
      actorName: "Roshan Pillai",
      actorColor: "#38bdf8",
      summary:
        "Executed read_asset_register & flagged PDPA guardrail gap in Test Labs 1–4.",
      detail: "Mandated synthetic telco sandbox data before live VIP PoC walkthroughs.",
    },
  },
  {
    id: "beat-artifact-diff",
    durationMs: 15000,
    agentStates: {
      "may-abbott": {
        targetPos: BOARDROOM_SEATS["may-abbott"],
        facePos: BOARDROOM_CENTER,
        seated: true,
        thought: "Validating v0.2 SOP",
      },
      "roshan-pillai": {
        targetPos: BOARDROOM_SEATS["roshan-pillai"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Sandbox telemetry synced",
      },
      "jia-hui-tan": {
        targetPos: BOARDROOM_SEATS["jia-hui-tan"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Updating Config #4 SOP",
        speech:
          "Good catch. I bumped the Space Config #4 & LED Rigging SOP to v0.2 and logged Demo Area 2's relocated 5G router.",
      },
      "aiman-hakim": {
        targetPos: BOARDROOM_SEATS["aiman-hakim"],
        facePos: [32.445, -1.275],
        seated: true,
        thought: "Cross-checking SIM inventory",
      },
    },
    event: {
      kind: "artifact",
      actorId: "jia-hui-tan",
      actorName: "Jia Hui Tan",
      actorColor: "#34d399",
      summary: "Published Space Config #4 & LED Rigging SOP v0.2.",
      diff: {
        filename: "space-config-4-runbook.md",
        fromVersion: "v0.1",
        toVersion: "v0.2",
        removedLines: [
          "- Showcase path: open walkthrough into Test Labs 1–4",
          "- 5G Router: assumed stationary in Demo Area 2",
        ],
        addedLines: [
          "+ Showcase path: route VIPs through synthetic War Room mirror feed",
          "+ 5G Router: confirmed temporary Pantry staging with dual failover",
          "+ Robotics Arena: Scout (D1 Max), Beat/Bolt (X2), Ultra (A2), Spark (C5) cleared",
        ],
      },
    },
  },
  {
    id: "beat-escalation",
    durationMs: 15000,
    agentStates: {
      "may-abbott": {
        targetPos: BOARDROOM_SEATS["may-abbott"],
        facePos: BOARDROOM_CENTER,
        seated: true,
        thought: "Escalating gate to CEO",
      },
      "roshan-pillai": {
        targetPos: BOARDROOM_SEATS["roshan-pillai"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Awaiting CEO sign-off",
      },
      "jia-hui-tan": {
        targetPos: BOARDROOM_SEATS["jia-hui-tan"],
        facePos: [32.445, 1.125],
        seated: true,
        thought: "Staging VIP registration desk",
      },
      "aiman-hakim": {
        targetPos: BOARDROOM_SEATS["aiman-hakim"],
        facePos: [32.445, -1.275],
        seated: true,
        thought: "Drafting pilot intake gate",
        speech:
          "One risk left: robotics partners keep requesting 5G SIMs without vetting. I'm pinning an approval card for Boss.",
      },
    },
    event: {
      kind: "decision",
      actorId: "aiman-hakim",
      actorName: "Aiman Hakim",
      actorColor: "#fbbf24",
      summary:
        "Posted Human-Approval card: Enforce 2-Stage Robotics + 5G SIM Vetting Gate.",
      detail: "Pinned to CEO Escalations in Activity & Approvals rail.",
    },
    escalationDecision: {
      id: "dec-sim-vip-gate",
      channelId: "dept-ventures",
      title: "Enforce 2-Stage Robotics & 5G SIM Partner Gate",
      department: "Ventures & Partner Alliances",
      reportedBy: "Aiman Hakim",
      summary:
        "External showcase partners are requesting direct 5G Data SIM provisioning and robotics arena slots prior to Sandbox validation.",
      recommendation:
        "Approve mandatory commercial scoping (Aiman) + synthetic PDPA verification (Roshan) before issuing SIMs or Test Lab badges.",
      status: "pending",
    },
  },
  {
    id: "beat-disperse",
    durationMs: 12000,
    agentStates: {
      "may-abbott": {
        targetPos: HOME_DESK_SEATS["may-abbott"].coords,
        facePos: HOME_DESK_SEATS["may-abbott"].facePos,
        seated: true,
        thought: "Reviewing v0.2 runbook",
      },
      "roshan-pillai": {
        targetPos: HOME_DESK_SEATS["roshan-pillai"].coords,
        facePos: HOME_DESK_SEATS["roshan-pillai"].facePos,
        seated: true,
        thought: "Spinning up synthetic sandbox",
      },
      "jia-hui-tan": {
        targetPos: HOME_DESK_SEATS["jia-hui-tan"].coords,
        facePos: HOME_DESK_SEATS["jia-hui-tan"].facePos,
        seated: true,
        thought: "Checking LED sync timing",
      },
      "aiman-hakim": {
        targetPos: HOME_DESK_SEATS["aiman-hakim"].coords,
        facePos: HOME_DESK_SEATS["aiman-hakim"].facePos,
        seated: true,
        thought: "Scoring partner intake",
      },
    },
    event: {
      kind: "handoff",
      actorId: "may-abbott",
      actorName: "May Abbott",
      actorColor: "#818cf8",
      summary: "Boardroom sync wrapped — Section Heads returning to their workstations.",
    },
  },
];
