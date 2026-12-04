"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Copy,
  Droplets,
  Fan,
  Flame,
  GitCommitHorizontal,
  Hand,
  Inbox,
  Layers,
  Lightbulb,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  Users,
  Wind,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  AI_STAFF_ROSTER,
  ALL_HUB_ROOMS,
  DEMO_LAYOUT_PRESETS,
  DEMO_ROBOT_ROSTER,
  INITIAL_CEO_INBOX,
  INITIAL_TEAM_COMMS,
  MRS_MAY_PROFILE,
  ZONE_COLORS,
  type AIStaffMember,
  type CeoInboxItem,
  type DemoLayoutPreset,
  type HubRoom,
  type TeamCommMessage,
  type ZoneCategory,
} from "./hub-data";
import type { FloorViewMode, NavMode } from "./hub-scene";
import {
  ActivityStreamRail,
  FloatingAvatarInterject,
} from "./activity-stream-rail";
import { ProjectDevPanel } from "./project-dev-panel";
import { WargamePanel } from "./wargame-panel";
import type { ProjectStageOutput } from "@/lib/hub-project-mode";
import type {
  ChaosFaultType,
  VendorNpcState,
  WargameConfig,
  WargameIncident,
} from "@/lib/hub-wargame";
import {
  computeRoomEnergyKw,
  computeSolarTelemetry,
  type CctvCameraSpec,
  type DroneMissionMode,
  type RoomBasState,
  type TelemetryLayersState,
  type WeatherCondition,
} from "@/lib/hub-telemetry";
import type { ActivityEvent, PlaybackSpeed } from "@/lib/hub-simulation";

interface HubHudProps {
  floorMode: FloorViewMode;
  onChangeFloorMode: (mode: FloorViewMode) => void;
  fullSite: boolean;
  onToggleFullSite: () => void;
  demoLayout: DemoLayoutPreset;
  onChangeDemoLayout: (layout: DemoLayoutPreset) => void;
  visitorCount: number;
  onChangeVisitorCount: (count: number) => void;
  onResetCamera: () => void;
  navMode: NavMode;
  onChangeNavMode: (mode: NavMode) => void;
  isTopDown: boolean;
  onToggleTopDown: () => void;
  selectedRoom: HubRoom | null;
  onSelectRoom: (room: HubRoom | null) => void;
  selectedStaff: AIStaffMember | null;
  onSelectStaff: (staff: AIStaffMember | null) => void;
  activeZoneFilter: ZoneCategory | null;
  onChangeZoneFilter: (zone: ZoneCategory | null) => void;
  telemetryLayers: TelemetryLayersState;
  onToggleTelemetryLayer: (key: keyof TelemetryLayersState) => void;
  weather: WeatherCondition;
  onChangeWeather: (weather: WeatherCondition) => void;
  droneMission: DroneMissionMode;
  onChangeDroneMission: (mission: DroneMissionMode) => void;
  droneDeployed: boolean;
  onToggleDroneDeploy: () => void;
  roomBasMap: Record<string, RoomBasState>;
  onUpdateRoomBas: (roomId: string, patch: Partial<RoomBasState>) => void;
  onCutAllEnergyWaste: () => void;
  selectedCamera: CctvCameraSpec | null;
  onSelectCamera: (cam: CctvCameraSpec | null) => void;
  playbackSpeed: PlaybackSpeed;
  onChangePlaybackSpeed: (speed: PlaybackSpeed) => void;
  activityEvents: ActivityEvent[];
  onAddActivityEvent: (ev: Omit<ActivityEvent, "id" | "timestamp">) => void;
  simDecisions: CeoInboxItem[];
  onTriggerBoardroomSync: () => void;
  projectPanelOpen: boolean;
  onToggleProjectPanel: () => void;
  onApplyProjectStage: (output: ProjectStageOutput) => void;
  wargamePanelOpen: boolean;
  onToggleWargamePanel: () => void;
  wargameConfig: WargameConfig;
  onChangeWargameConfig: (patch: Partial<WargameConfig>) => void;
  onToggleWargameActive: () => void;
  onShowFullSiteShuttle: () => void;
  vendorNpcs: VendorNpcState[];
  onUpdateVendor: (vendorId: string, patch: Partial<VendorNpcState>) => void;
  wargameIncidents: WargameIncident[];
  onInjectChaos: (type: ChaosFaultType) => void;
  onMitigateIncident: (incidentId: string) => void;
  commandSeatActive: boolean;
  onToggleCommandSeat: () => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function FormattedChatContent({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;

        if (line.startsWith("### ") || line.startsWith("## ")) {
          const heading = line.replace(/^#{2,3}\s+/, "");
          return (
            <div
              key={i}
              className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-300"
            >
              {renderInlineBold(heading)}
            </div>
          );
        }

        const bulletMatch = line.match(/^([-*]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          const marker = bulletMatch[1] === "-" || bulletMatch[1] === "*" ? "•" : bulletMatch[1];
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-0.5 shrink-0 font-semibold text-indigo-400">
                {marker}
              </span>
              <span className="flex-1">{renderInlineBold(bulletMatch[2])}</span>
            </div>
          );
        }

        return <p key={i}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

const ZONES: ZoneCategory[] = [
  "Experience",
  "Test Lab",
  "Restricted",
  "Social",
  "Support",
  "Executive",
  "Workspace",
];

export function HubHud({
  floorMode,
  onChangeFloorMode,
  fullSite,
  onToggleFullSite,
  demoLayout,
  onChangeDemoLayout,
  visitorCount,
  onChangeVisitorCount,
  onResetCamera,
  navMode,
  onChangeNavMode,
  isTopDown,
  onToggleTopDown,
  selectedRoom,
  onSelectRoom,
  selectedStaff,
  onSelectStaff,
  activeZoneFilter,
  onChangeZoneFilter,
  telemetryLayers,
  onToggleTelemetryLayer,
  weather,
  onChangeWeather,
  droneMission,
  onChangeDroneMission,
  droneDeployed,
  onToggleDroneDeploy,
  roomBasMap,
  onUpdateRoomBas,
  onCutAllEnergyWaste,
  selectedCamera,
  onSelectCamera,
  playbackSpeed,
  onChangePlaybackSpeed,
  activityEvents,
  onAddActivityEvent,
  simDecisions,
  onTriggerBoardroomSync,
  projectPanelOpen,
  onToggleProjectPanel,
  onApplyProjectStage,
  wargamePanelOpen,
  onToggleWargamePanel,
  wargameConfig,
  onChangeWargameConfig,
  onToggleWargameActive,
  onShowFullSiteShuttle,
  vendorNpcs,
  onUpdateVendor,
  wargameIncidents,
  onInjectChaos,
  onMitigateIncident,
  commandSeatActive,
  onToggleCommandSeat,
}: HubHudProps) {
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [threads, setThreads] = useState<Record<string, ChatMessage[]>>(() =>
    Object.fromEntries(
      [...AI_STAFF_ROSTER, ...DEMO_ROBOT_ROSTER].map((s) => [
        s.id,
        [{ role: "assistant", content: s.greeting }],
      ])
    )
  );
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [aiMode, setAiMode] = useState<string | null>(null);
  const [aiReason, setAiReason] = useState<string | null>(null);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(true);
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [staffTab, setStaffTab] = useState<"direct" | "team">("direct");
  const [teamComms, setTeamComms] = useState<Record<string, TeamCommMessage[]>>(
    INITIAL_TEAM_COMMS
  );
  const [syncTopic, setSyncTopic] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [commsOpen, setCommsOpen] = useState(false);
  const [activeChannelId, setActiveChannelId] = useState("management-exco");
  const [spaceConfigOpen, setSpaceConfigOpen] = useState(false);
  const [inboxItems, setInboxItems] =
    useState<CeoInboxItem[]>(INITIAL_CEO_INBOX);
  const [recentToolActions, setRecentToolActions] = useState<
    Record<string, string[]>
  >({});

  useEffect(() => {
    if (simDecisions.length === 0) return;
    setInboxItems((prev) => {
      const prevIds = new Set(prev.map((p) => p.id));
      const fresh = simDecisions.filter((d) => !prevIds.has(d.id));
      return fresh.length > 0 ? [...fresh, ...prev] : prev;
    });
  }, [simDecisions]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/virtual-hub/state");
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data?.persisted && Array.isArray(data.decisions) && data.decisions.length > 0 && !cancelled) {
          setInboxItems((prev) => {
            const byId = new Map<string, CeoInboxItem>(
              data.decisions.map((d: CeoInboxItem) => [d.id, d])
            );
            const merged = prev.map((it) =>
              byId.has(it.id) ? { ...it, ...byId.get(it.id)! } : it
            );
            const prevIds = new Set(prev.map((p) => p.id));
            const added = (data.decisions as CeoInboxItem[]).filter(
              (d) => !prevIds.has(d.id)
            );
            return [...added, ...merged];
          });
        }
      } catch {
        // ignore if DB offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedRoom || selectedCamera) {
      setCommsOpen(false);
      setInboxOpen(false);
    }
  }, [selectedRoom, selectedCamera]);

  const energySummary = useMemo(() => {
    let totalDrawKw = 0;
    let wasteCount = 0;
    for (const room of ALL_HUB_ROOMS) {
      const bas = roomBasMap[room.id];
      if (!bas) continue;
      const { kw, isWaste } = computeRoomEnergyKw(room, bas, visitorCount);
      totalDrawKw += kw;
      if (isWaste) wasteCount += 1;
    }
    const solar = computeSolarTelemetry(weather);
    const netGridKw = Number((totalDrawKw - solar.solarKw).toFixed(1));
    return {
      totalDrawKw: Number(totalDrawKw.toFixed(1)),
      wasteCount,
      solarKw: solar.solarKw,
      maxSolarKw: solar.maxSolarKw,
      weatherLabel: solar.weatherLabel,
      droneAllowed: solar.droneAllowed,
      netGridKw,
    };
  }, [roomBasMap, visitorCount, weather]);

  const pendingInboxCount = useMemo(
    () => inboxItems.filter((item) => item.status === "pending").length,
    [inboxItems]
  );

  const filteredRooms = useMemo(() => {
    return ALL_HUB_ROOMS.filter((room) => {
      if (floorMode === "ground" && room.floor !== "ground") return false;
      if (floorMode === "level1" && room.floor !== "level1") return false;
      if (activeZoneFilter && room.zone !== activeZoneFilter) return false;
      return true;
    });
  }, [floorMode, activeZoneFilter]);

  const sendToAgent = async (staff: AIStaffMember, userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed || isSending) return;

    const currentThread = threads[staff.id] ?? [
      { role: "assistant", content: staff.greeting },
    ];
    const nextThread: ChatMessage[] = [
      ...currentThread,
      { role: "user", content: trimmed, timestamp: formatTimeNow() },
    ];

    setThreads((prev) => ({ ...prev, [staff.id]: nextThread }));
    setTopicsOpen(false);
    setIsSending(true);

    try {
      const res = await fetch("/api/virtual-hub/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: staff.id,
          messages: nextThread.map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json();
      const reply =
        data?.reply ??
        "I had trouble reaching the executive relay. Please try again, Boss.";
      if (data?.mode) setAiMode(data.mode);
      setAiReason(data?.fallbackReason ?? null);
      if (Array.isArray(data?.toolActions) && data.toolActions.length > 0) {
        const actions = data.toolActions as string[];
        setRecentToolActions((prev) => ({
          ...prev,
          [staff.id]: [...(prev[staff.id] ?? []), ...actions].slice(-6),
        }));
        actions.forEach((act) => {
          onAddActivityEvent({
            kind: act.toLowerCase().includes("decision") ? "decision" : "tool",
            actorId: staff.id,
            actorName: staff.name,
            actorColor: staff.accentColor,
            summary: `${act} (via 1-on-1 interject)`,
          });
        });
      }
      if (Array.isArray(data?.createdDecisions) && data.createdDecisions.length > 0) {
        setInboxItems((prev) => {
          const prevIds = new Set(prev.map((p) => p.id));
          const fresh = (data.createdDecisions as CeoInboxItem[]).filter(
            (d) => !prevIds.has(d.id)
          );
          return [...fresh, ...prev];
        });
      }

      setThreads((prev) => ({
        ...prev,
        [staff.id]: [
          ...nextThread,
          { role: "assistant", content: reply, timestamp: formatTimeNow() },
        ],
      }));
    } catch {
      setThreads((prev) => ({
        ...prev,
        [staff.id]: [
          ...nextThread,
          {
            role: "assistant",
            content:
              "Connection hiccup on Level 1, Boss. Please try sending that again.",
            timestamp: formatTimeNow(),
          },
        ],
      }));
    } finally {
      setIsSending(false);
    }
  };

  const handleSendCustom = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedStaff) return;
    const text = draft;
    if (!text.trim()) return;
    setDraft("");
    void sendToAgent(selectedStaff, text);
  };

  const activeThread = selectedStaff
    ? threads[selectedStaff.id] ?? [
        { role: "assistant", content: selectedStaff.greeting },
      ]
    : [];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread.length, isSending, selectedStaff?.id, staffTab]);

  useEffect(() => {
    if (!selectedStaff) return;
    const len = (threads[selectedStaff.id] ?? []).length;
    setTopicsOpen(len <= 1);
    setCopiedMsgIdx(null);
  }, [selectedStaff?.id]);

  const handleResetThread = (staff: AIStaffMember) => {
    setThreads((prev) => ({
      ...prev,
      [staff.id]: [{ role: "assistant", content: staff.greeting }],
    }));
    setTopicsOpen(true);
  };

  const handleCopyMessage = async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgIdx(idx);
      setTimeout(() => setCopiedMsgIdx((cur) => (cur === idx ? null : cur)), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const handleRunTeamSync = async (staff: AIStaffMember) => {
    if (isSyncing) return;
    setIsSyncing(true);
    const topic =
      syncTopic.trim() ||
      `Audit ${staff.department} priorities and Ground Floor readiness`;
    setSyncTopic("");

    try {
      const res = await fetch("/api/virtual-hub/team-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: staff.id, topic }),
      });
      const data = await res.json();
      const now = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      if (Array.isArray(data?.messages)) {
        const newMsgs: TeamCommMessage[] = data.messages.map(
          (
            m: { fromId: string; fromName: string; toName: string; text: string },
            i: number
          ) => ({
            id: `tc-${Date.now()}-${i}`,
            fromId: m.fromId,
            fromName: m.fromName,
            toName: m.toName,
            text: m.text,
            timestamp: now,
          })
        );
        setTeamComms((prev) => ({
          ...prev,
          [staff.id]: [...(prev[staff.id] ?? []), ...newMsgs],
        }));
      }

      if (data?.escalateToCeo?.title) {
        const deptChannelMap: Record<string, string> = {
          "roshan-pillai": "ai-sandbox",
          "jia-hui-tan": "digital-experience",
          "aiman-hakim": "ventures-alliances",
          "may-abbott": "management-exco",
        };
        const newItem: CeoInboxItem = {
          id: `inbox-${Date.now()}`,
          channelId: deptChannelMap[staff.id] ?? "management-exco",
          title: data.escalateToCeo.title,
          department: `${staff.department} (${staff.name})`,
          reportedBy: "May Abbott",
          summary: data.escalateToCeo.summary,
          recommendation: data.escalateToCeo.recommendation,
          status: "pending",
          createdAt: `Today · ${now}`,
        };
        setInboxItems((prev) => [newItem, ...prev]);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleInboxDecision = (
    item: CeoInboxItem,
    decision: "approved" | "declined" | "revising"
  ) => {
    setInboxItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, status: decision } : it))
    );
    void fetch("/api/virtual-hub/decisions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, status: decision }),
    }).catch(() => {});

    onAddActivityEvent({
      kind: "decision",
      actorId: "ceo",
      actorName: "CEO (You)",
      actorColor: "#818cf8",
      summary: `${
        decision === "approved"
          ? "Approved"
          : decision === "declined"
          ? "Rejected"
          : "Requested revision on"
      }: "${item.title}"`,
      detail: `${item.department} · Reported by ${item.reportedBy}`,
    });

    if (decision === "revising") {
      setInboxOpen(false);
      onSelectRoom(null);
      onSelectStaff(MRS_MAY_PROFILE);
      setStaffTab("direct");
      void sendToAgent(
        MRS_MAY_PROFILE,
        `May, regarding "${item.title}" in my CEO Inbox: let's discuss this before I approve.`
      );
      return;
    }

    const noteText =
      decision === "approved"
        ? `Boss approved "${item.title}". Proceed with execution.`
        : `Boss declined "${item.title}". Hold off on this for now.`;

    setThreads((prev) => ({
      ...prev,
      [MRS_MAY_PROFILE.id]: [
        ...(prev[MRS_MAY_PROFILE.id] ?? [
          { role: "assistant", content: MRS_MAY_PROFILE.greeting },
        ]),
        { role: "user", content: noteText },
        {
          role: "assistant",
          content:
            decision === "approved"
              ? `Copy that, Boss. Logged your approval for "${item.title}" and notifying ${item.department}.`
              : `Understood, Boss. I've marked "${item.title}" as declined and will inform the team.`,
        },
      ],
    }));
  };

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4">
      {/* Top Bar */}
      <div className="relative flex min-h-[42px] flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/85 px-3 py-2 backdrop-blur-md shadow-xl">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal
          </Link>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-2 px-1">
            <Building2 className="h-4 w-4 text-indigo-400" />
            <span className="text-sm font-semibold text-white">
              IEO Hub
            </span>
          </div>
        </div>

        {/* Floor Switcher + Full Site Toggle (anchored to exact screen center so it never shifts) */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/85 p-1 backdrop-blur-md shadow-xl md:absolute md:left-1/2 md:-translate-x-1/2">
          {(
            [
              { id: "ground", label: "IEO Hub" },
              { id: "level1", label: "Staff Office" },
              { id: "all", label: "2-Story View" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => {
                if (fullSite) onToggleFullSite();
                onChangeFloorMode(item.id);
                onSelectRoom(null);
                onSelectStaff(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                !fullSite && floorMode === item.id
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {item.label}
            </button>
          ))}
          <div className="mx-0.5 h-4 w-px bg-slate-800" />
          <button
            onClick={onToggleFullSite}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              fullSite
                ? "bg-orange-600 text-white shadow"
                : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Full Site
          </button>
        </div>

        {/* Top-right spacer to keep Floor Switcher centered */}
        <div />
      </div>

      {/* Sub-header: Event Wargame (disabled for now) */}
      <div className="pointer-events-none flex flex-wrap items-center justify-center gap-2 pt-2">
        {/* Mode 2: VIP Event Wargame Toggle Pill (disabled for now) */}
        <button
          type="button"
          disabled
          title="Event Wargame is disabled for now"
          className="pointer-events-auto flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-800/70 bg-slate-950/60 px-3 py-1.5 text-[11px] font-semibold text-slate-500 opacity-55 shadow-lg backdrop-blur-md"
        >
          <Flame className="h-3.5 w-3.5 text-slate-500" />
          <span>Event Wargame</span>
        </button>
      </div>

      {/* Main Content Area: Left Directory + Right Inspector */}
      <div className="flex flex-1 items-start justify-between gap-4 overflow-hidden pt-4">
        {/* Left Room Directory (hidden in Full Site overview & isolated Command Room) */}
        <div className="pointer-events-auto flex max-h-full flex-col">
          {fullSite || commandSeatActive ? null : !directoryOpen ? (
            <button
              onClick={() => setDirectoryOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/85 px-3 py-2 text-xs font-medium text-slate-200 backdrop-blur-md hover:bg-slate-900"
            >
              <PanelLeftOpen className="h-4 w-4 text-indigo-400" />
              Spaces ({filteredRooms.length})
            </button>
          ) : (
            <div
              className={`flex w-72 flex-col rounded-2xl border border-slate-800 bg-slate-950/85 backdrop-blur-md shadow-2xl ${
                !fullSite && floorMode === "ground"
                  ? "max-h-[calc(100vh-11.5rem)]"
                  : "max-h-[calc(100vh-8rem)]"
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Spaces Directory ({filteredRooms.length})
                </span>
                <button
                  onClick={() => setDirectoryOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              </div>

              {/* Zone Filter Pills */}
              <div className="flex flex-wrap gap-1 border-b border-slate-800/80 p-2.5">
                <button
                  onClick={() => onChangeZoneFilter(null)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    activeZoneFilter === null
                      ? "bg-slate-200 text-slate-900"
                      : "bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                >
                  All
                </button>
                {ZONES.map((z) => (
                  <button
                    key={z}
                    onClick={() =>
                      onChangeZoneFilter(activeZoneFilter === z ? null : z)
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                      activeZoneFilter === z
                        ? ZONE_COLORS[z].badge
                        : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white"
                    }`}
                  >
                    {z}
                  </button>
                ))}
              </div>

              {/* Room List */}
              <div className="flex-1 space-y-1 overflow-y-auto p-2">
                {filteredRooms.map((room) => {
                  const isActive = selectedRoom?.id === room.id;
                  return (
                    <button
                      key={room.id}
                      onClick={() => {
                        onSelectStaff(null);
                        onSelectRoom(room);
                      }}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${
                        isActive
                          ? "border-indigo-400 bg-indigo-950/60 text-white"
                          : "border-transparent bg-slate-900/40 text-slate-300 hover:border-slate-800 hover:bg-slate-900/90"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium">
                          {room.name}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {room.floor === "level1" ? "Staff Office" : "IEO Hub"}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{room.zone}</span>
                        <span>
                          {room.sizeSqft} sqft · {room.capacityPax} pax
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel: Selected Room Inspector */}
        <div className="pointer-events-auto flex max-h-[calc(100vh-8rem)] flex-col">
          {selectedRoom ? (
            <div className="w-80 rounded-2xl border border-slate-800 bg-slate-950/90 p-4 backdrop-blur-md shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                      ZONE_COLORS[selectedRoom.zone].badge
                    }`}
                  >
                    {selectedRoom.floor === "level1"
                      ? "Staff Office"
                      : "IEO Hub"}{" "}
                    · {selectedRoom.zone}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    {selectedRoom.name}
                  </h3>
                </div>
                <button
                  onClick={() => onSelectRoom(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {selectedRoom.intendedUse}
              </p>

              {selectedRoom.id === "gf-command-center" && (
                <button
                  onClick={() => {
                    onSelectRoom(null);
                    if (!commandSeatActive) onToggleCommandSeat();
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-cyan-500"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Enter Room · Operator Seat
                </button>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <MapPin className="h-3 w-3" />
                    Area Size
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {selectedRoom.sizeSqft} sqft
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Users className="h-3 w-3" />
                    Capacity
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white">
                    {selectedRoom.capacityPax} pax
                  </div>
                </div>
              </div>

              {selectedRoom.assets && selectedRoom.assets.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>Asset Register</span>
                    <span>{selectedRoom.assets.length} items</span>
                  </div>
                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {selectedRoom.assets.map((asset, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-2.5 py-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-medium text-slate-200">
                            {asset.name}
                          </span>
                          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                            {asset.qty}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                          <span>{asset.category}</span>
                          {asset.note && (
                            <span className="truncate max-w-[140px] text-slate-500">
                              {asset.note}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Room BAS / BMS Controls */}
              {roomBasMap[selectedRoom.id] && (() => {
                const bas = roomBasMap[selectedRoom.id];
                const { kw, isWaste, effectiveOccupied } = computeRoomEnergyKw(
                  selectedRoom,
                  bas,
                  visitorCount
                );
                return (
                  <div className="mt-4 border-t border-slate-800/80 pt-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        BAS / BMS Telemetry
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isWaste
                            ? "bg-red-500/20 text-red-300"
                            : effectiveOccupied
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {isWaste
                          ? `Energy Waste · ${kw} kW`
                          : effectiveOccupied
                          ? `Occupied · ${kw} kW`
                          : `Idle · ${kw} kW`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          onUpdateRoomBas(selectedRoom.id, {
                            lightingOn: !bas.lightingOn,
                          })
                        }
                        className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-medium transition ${
                          bas.lightingOn
                            ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                            : "border-slate-800 bg-slate-900/60 text-slate-400"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Lightbulb className="h-3.5 w-3.5" />
                          Lights
                        </span>
                        <span>{bas.lightingOn ? "ON" : "OFF"}</span>
                      </button>
                      <button
                        onClick={() =>
                          onUpdateRoomBas(selectedRoom.id, {
                            hvacOn: !bas.hvacOn,
                          })
                        }
                        className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-medium transition ${
                          bas.hvacOn
                            ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                            : "border-slate-800 bg-slate-900/60 text-slate-400"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Fan className="h-3.5 w-3.5" />
                          HVAC
                        </span>
                        <span>{bas.hvacOn ? "ON" : "OFF"}</span>
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-[11px]">
                      <span className="text-slate-400">HVAC Setpoint</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            onUpdateRoomBas(selectedRoom.id, {
                              setpointC: Math.max(18, bas.setpointC - 1),
                            })
                          }
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200 hover:bg-slate-700"
                        >
                          −
                        </button>
                        <span className="w-9 text-center font-semibold text-white">
                          {bas.setpointC}°C
                        </span>
                        <button
                          onClick={() =>
                            onUpdateRoomBas(selectedRoom.id, {
                              setpointC: Math.min(28, bas.setpointC + 1),
                            })
                          }
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200 hover:bg-slate-700"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Droplets className="h-3 w-3 text-sky-400" />
                        Water & Pipe Line
                      </span>
                      <span className="font-medium text-emerald-400">
                        {bas.waterValveOk ? "Nominal Pressure" : "Fault"}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : selectedCamera ? (
            <div className="w-80 rounded-2xl border border-slate-800 bg-slate-950/90 p-4 backdrop-blur-md shadow-2xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                      selectedCamera.scope === "indoor"
                        ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                        : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    }`}
                  >
                    HikCentral AI · {selectedCamera.scope === "indoor" ? "Indoor" : "Outdoor"}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    {selectedCamera.code} — {selectedCamera.label}
                  </h3>
                </div>
                <button
                  onClick={() => onSelectCamera(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                  <div className="text-[10px] text-slate-400">Zone & Coverage</div>
                  <div className="mt-0.5 font-medium text-white">
                    {selectedCamera.zoneLabel} ({selectedCamera.fovRange}m FOV)
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                  <div className="text-[10px] text-slate-400">Edge AI Analytics</div>
                  <div className="mt-0.5 font-medium text-cyan-200">
                    {selectedCamera.analyticsRole}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[10px] text-slate-400">Headcount</div>
                    <div className="mt-0.5 text-sm font-semibold text-white">
                      {selectedCamera.floor === "ground"
                        ? Math.max(1, Math.round(visitorCount * 0.45))
                        : selectedCamera.floor === "level1"
                        ? 4
                        : weather === "storm"
                        ? "Storm Watch"
                        : 2}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[10px] text-slate-400">Queue Dwell</div>
                    <div className="mt-0.5 text-sm font-semibold text-emerald-300">
                      {visitorCount > 0 ? "18s avg" : "Clear"}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {["VIP", "Staff", "Contractor"].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Row: Space Config on Left Side + Controls Hint Centered */}
      <div className="pointer-events-none relative flex items-end justify-center pt-2">
        {!commandSeatActive && !fullSite && floorMode === "ground" && (
          <div className="pointer-events-auto absolute bottom-0 left-0 flex flex-col items-start gap-2">
            {spaceConfigOpen && (
              <div className="w-60 rounded-2xl border border-slate-800 bg-slate-950/95 p-2 backdrop-blur-md shadow-2xl">
                <div className="mb-1.5 flex items-center justify-between border-b border-slate-800/80 px-2 pb-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Space Config
                  </span>
                  <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-300">
                    {DEMO_LAYOUT_PRESETS.find((p) => p.id === demoLayout)?.label}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {DEMO_LAYOUT_PRESETS.map((preset) => {
                    const active = demoLayout === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          onChangeDemoLayout(preset.id);
                          setSpaceConfigOpen(false);
                        }}
                        className={`flex items-start justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? "border border-orange-500/40 bg-orange-500/15 text-white"
                            : "border border-transparent text-slate-200 hover:bg-slate-800/80"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold">
                            {preset.label}
                          </div>
                          <div className="mt-0.5 text-[10px] leading-snug text-slate-400">
                            {preset.description}
                          </div>
                        </div>
                        {active && (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              onClick={() => setSpaceConfigOpen((prev) => !prev)}
              title={`Space Config (${
                DEMO_LAYOUT_PRESETS.find((p) => p.id === demoLayout)?.label ?? ""
              })`}
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md shadow-xl transition ${
                spaceConfigOpen
                  ? "border-orange-400 bg-orange-600 text-white"
                  : "border-slate-800 bg-slate-950/90 text-slate-200 hover:border-orange-500/50 hover:bg-slate-900"
              }`}
            >
              <Layers
                className={`h-4 w-4 ${
                  spaceConfigOpen ? "text-white" : "text-orange-400"
                }`}
              />
              <span
                className={`absolute -right-1.5 -top-1.5 rounded-full px-1.5 py-0.2 text-[9px] font-bold shadow ${
                  spaceConfigOpen
                    ? "bg-white text-orange-600"
                    : "bg-orange-500 text-slate-950"
                }`}
              >
                {DEMO_LAYOUT_PRESETS.find((p) => p.id === demoLayout)?.label}
              </span>
            </button>
          </div>
        )}
        {!commandSeatActive && (
          <div className="hidden items-center gap-2 rounded-full border border-slate-800/70 bg-slate-950/70 px-3.5 py-1.5 text-[11px] text-slate-400 backdrop-blur-md xl:flex">
            {navMode === "pan" ? (
              <>
                <span><strong className="font-medium text-slate-200">Drag / Scroll</strong> Pan</span>
                <span className="text-slate-600">·</span>
                <span><strong className="font-medium text-slate-200">Pinch</strong> Zoom</span>
                <span className="text-slate-600">·</span>
                <span><strong className="font-medium text-slate-200">Right-drag</strong> Orbit</span>
              </>
            ) : (
              <>
                <span><strong className="font-medium text-slate-200">Drag</strong> Orbit</span>
                <span className="text-slate-600">·</span>
                <span><strong className="font-medium text-slate-200">Scroll</strong> Zoom</span>
                <span className="text-slate-600">·</span>
                <span><strong className="font-medium text-slate-200">Space+Drag</strong> Pan</span>
              </>
            )}
          </div>
        )}

        {!commandSeatActive && (
          <div className="pointer-events-auto absolute bottom-0 right-0 flex items-center gap-1 rounded-2xl border border-slate-800/90 bg-slate-950/85 p-1 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => onChangeNavMode("pan")}
              title="Pan Mode — Drag or two-finger scroll to pan across the floor"
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                navMode === "pan"
                  ? "bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/40"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              Pan
            </button>
            <button
              type="button"
              onClick={() => onChangeNavMode("orbit")}
              title="Orbit Mode — Drag to rotate, Space+drag to pan"
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                navMode === "orbit"
                  ? "bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/40"
                  : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              Orbit
            </button>

            <div className="mx-0.5 h-4 w-px bg-slate-800" />

            <button
              type="button"
              onClick={onToggleTopDown}
              title={isTopDown ? "Return to 3D isometric view" : "Switch to 2D top-down view"}
              className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                isTopDown
                  ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40"
                  : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              2D
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              title="Reset view (R)"
              className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5 text-indigo-400" />
              Reset
            </button>
          </div>
        )}
      </div>
    </div>

      {selectedStaff && (
        <FloatingAvatarInterject
          staff={selectedStaff}
          messages={
            threads[selectedStaff.id] ?? [
              { role: "assistant", content: selectedStaff.greeting },
            ]
          }
          isSending={isSending}
          aiMode={aiMode}
          recentToolActions={recentToolActions[selectedStaff.id] ?? []}
          railOpen={commsOpen}
          onSend={(text) => void sendToAgent(selectedStaff, text)}
          onClose={() => onSelectStaff(null)}
        />
      )}

      <WargamePanel
        open={wargamePanelOpen}
        onClose={() => {
          if (wargamePanelOpen) onToggleWargamePanel();
        }}
        config={wargameConfig}
        onChangeConfig={onChangeWargameConfig}
        onToggleActive={onToggleWargameActive}
        demoLayout={demoLayout}
        onChangeDemoLayout={onChangeDemoLayout}
        fullSite={fullSite}
        onShowFullSiteShuttle={onShowFullSiteShuttle}
        vendors={vendorNpcs}
        onUpdateVendor={onUpdateVendor}
        incidents={wargameIncidents}
        onInjectChaos={onInjectChaos}
        onMitigateIncident={onMitigateIncident}
        weather={weather}
      />

      <ActivityStreamRail
        open={commsOpen}
        onOpen={() => {
          onSelectRoom(null);
          setCommsOpen(true);
        }}
        onClose={() => setCommsOpen(false)}
        playbackSpeed={playbackSpeed}
        events={activityEvents}
        inboxItems={inboxItems}
        onInboxDecision={handleInboxDecision}
        onInterjectFromDecision={(item) => {
          const target =
            AI_STAFF_ROSTER.find((s) =>
              item.reportedBy.toLowerCase().includes(s.name.toLowerCase())
            ) ?? MRS_MAY_PROFILE;
          onSelectRoom(null);
          onSelectCamera(null);
          onSelectStaff(target);
        }}
        onTriggerBoardroomSync={onTriggerBoardroomSync}
      />
    </>
  );
}
