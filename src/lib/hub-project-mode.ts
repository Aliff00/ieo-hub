import type { CeoInboxItem } from "@/components/virtual-hub/hub-data";
import type { ActivityDiff } from "@/lib/hub-simulation";

export interface ProjectStageMeta {
  index: number;
  id: string;
  shortLabel: string;
  label: string;
  description: string;
}

export const PROJECT_STAGES: ProjectStageMeta[] = [
  {
    index: 0,
    id: "problem-statement",
    shortLabel: "1. Problem",
    label: "1. Problem Statement",
    description: "Head breaks down CEO intent and sets non-negotiables.",
  },
  {
    index: 1,
    id: "requirements",
    shortLabel: "2. Reqs",
    label: "2. Requirements Gathering",
    description: "Leads gather constraints and draft v0.1 formal spec.",
  },
  {
    index: 2,
    id: "boardroom-sync",
    shortLabel: "3. Sync",
    label: "3. Meeting Room Sync",
    description: "Leads convene in the U-table Boardroom with mandatory pushback.",
  },
  {
    index: 3,
    id: "delegation",
    shortLabel: "4. Delegate",
    label: "4. Task Delegation",
    description: "May assigns scoped workstreams back to section desks.",
  },
  {
    index: 4,
    id: "artifact-execution",
    shortLabel: "5. Artifact",
    label: "5. Artifact Execution",
    description: "Peer review catches a gap; spec iterates from v0.1 → v0.2.",
  },
  {
    index: 5,
    id: "human-approval",
    shortLabel: "6. Approval",
    label: "6. Human Approval",
    description: "Formal escalation card pinned for CEO sign-off.",
  },
];

export const PROJECT_PRESETS: string[] = [
  "Deploy Synthetic PDPA AI Sandbox across Test Labs 1–4 with remote War Room telemetry",
  "Stage Autonomous VIP Showcase in Space Config #4 with Robotics Fleet & Drone Perimeter Watch",
];

export interface ProjectDialogueTurn {
  speakerId: string;
  speakerName: string;
  thought: string;
  speech: string;
}

export interface ProjectStageOutput {
  stageIndex: number;
  stageLabel: string;
  mode: "gemini" | "simulation";
  dialogueTurns: ProjectDialogueTurn[];
  artifactTitle?: string;
  artifactVersion?: string;
  artifactContent?: string;
  diff?: ActivityDiff;
  escalation?: Omit<CeoInboxItem, "createdAt">;
  userInterjection?: string;
}
