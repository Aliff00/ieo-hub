"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  ALL_HUB_ROOMS,
  AI_STAFF_ROSTER,
  DEMO_ROBOT_ROSTER,
  type AIStaffMember,
  type CeoInboxItem,
  type DemoLayoutPreset,
  type HubRoom,
  type ZoneCategory,
} from "@/components/virtual-hub/hub-data";
import type { FloorViewMode, NavMode } from "@/components/virtual-hub/hub-scene";
import { HubHud } from "@/components/virtual-hub/hub-hud";
import {
  buildInitialRoomBasState,
  computeRoomEnergyKw,
  type CctvCameraSpec,
  type DroneMissionMode,
  type RoomBasState,
  type TelemetryLayersState,
  type WeatherCondition,
} from "@/lib/hub-telemetry";
import {
  BOARDROOM_CENTER,
  BOARDROOM_SEATS,
  BOARDROOM_SYNC_BEATS,
  formatNowClock,
  HOME_DESK_SEATS,
  INITIAL_ACTIVITY_EVENTS,
  type ActivityEvent,
  type AgentLiveState,
  type PlaybackSpeed,
} from "@/lib/hub-simulation";
import type { ProjectStageOutput } from "@/lib/hub-project-mode";
import {
  CHAOS_CATALOG,
  INITIAL_VENDOR_NPCS,
  INITIAL_WARGAME_CONFIG,
  type ChaosFaultType,
  type VendorNpcState,
  type WargameConfig,
  type WargameIncident,
} from "@/lib/hub-wargame";

const HubScene = dynamic(
  () =>
    import("@/components/virtual-hub/hub-scene").then((mod) => mod.HubScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-[#060a12] text-sm text-slate-400">
        Loading 3D IEO Hub...
      </div>
    ),
  }
);

export default function VirtualHubPage() {
  const [floorMode, setFloorMode] = useState<FloorViewMode>("ground");
  const [fullSite, setFullSite] = useState(false);
  const [demoLayout, setDemoLayout] = useState<DemoLayoutPreset>("layout1");
  const [visitorCount, setVisitorCount] = useState(0);
  const [cameraResetKey, setCameraResetKey] = useState(0);
  const [navMode, setNavMode] = useState<NavMode>("pan");
  const [isTopDown, setIsTopDown] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<HubRoom | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<AIStaffMember | null>(
    null
  );
  const [activeZoneFilter, setActiveZoneFilter] =
    useState<ZoneCategory | null>(null);
  const [telemetryLayers, setTelemetryLayers] = useState<TelemetryLayersState>({
    cctv: false,
    energy: false,
    drone: false,
  });
  const [weather, setWeather] = useState<WeatherCondition>("clear");
  const [droneMission, setDroneMission] =
    useState<DroneMissionMode>("perimeter");
  const [droneDeployed, setDroneDeployed] = useState(false);
  const [roomBasMap, setRoomBasMap] = useState<Record<string, RoomBasState>>(
    buildInitialRoomBasState
  );
  const [selectedCamera, setSelectedCamera] = useState<CctvCameraSpec | null>(
    null
  );
  const [commandSeatActive, setCommandSeatActive] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [agentLiveMap, setAgentLiveMap] = useState<
    Record<string, AgentLiveState>
  >(() =>
    Object.fromEntries(
      Object.entries(HOME_DESK_SEATS).map(([id, seat]) => [
        id,
        {
          targetPos: seat.coords,
          facePos: seat.facePos,
          seated: seat.seated,
          thought: "Working at workstation",
        },
      ])
    )
  );
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>(
    INITIAL_ACTIVITY_EVENTS
  );
  const [simDecisions, setSimDecisions] = useState<CeoInboxItem[]>([]);
  const [simSyncIndex, setSimSyncIndex] = useState<number | null>(null);
  const [projectPanelOpen, setProjectPanelOpen] = useState(false);
  const [wargamePanelOpen, setWargamePanelOpen] = useState(false);
  const [wargameConfig, setWargameConfig] = useState<WargameConfig>(
    INITIAL_WARGAME_CONFIG
  );
  const [vendorNpcs, setVendorNpcs] =
    useState<VendorNpcState[]>(INITIAL_VENDOR_NPCS);
  const [wargameIncidents, setWargameIncidents] = useState<WargameIncident[]>(
    []
  );

  const addActivityEvent = useCallback(
    (event: Omit<ActivityEvent, "id" | "timestamp">) => {
      const entry: ActivityEvent = {
        ...event,
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatNowClock(),
      };
      setActivityEvents((prev) => [entry, ...prev].slice(0, 45));
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        setSelectedRoom(null);
        setSelectedStaff(null);
        setSelectedCamera(null);
        setCommandSeatActive(false);
        setIsTopDown(false);
        setCameraResetKey((k) => k + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Apply choreography & log event when simSyncIndex advances
  useEffect(() => {
    if (simSyncIndex === null) return;
    const beat = BOARDROOM_SYNC_BEATS[simSyncIndex];
    if (!beat) return;

    setAgentLiveMap(beat.agentStates);
    addActivityEvent(beat.event);

    if (beat.escalationDecision) {
      const esc = beat.escalationDecision;
      setSimDecisions((prev) => {
        if (prev.some((p) => p.id === esc.id)) return prev;
        return [
          {
            ...esc,
            createdAt: `Today · ${formatNowClock()}`,
          },
          ...prev,
        ];
      });
    }
  }, [simSyncIndex, addActivityEvent]);

  // Manual Boardroom Sync playback (only runs when explicitly triggered by CEO)
  useEffect(() => {
    if (playbackSpeed === 0 || simSyncIndex === null) return;

    const beat = BOARDROOM_SYNC_BEATS[simSyncIndex];
    const duration = (beat?.durationMs ?? 8000) / playbackSpeed;
    const stepTimer = setTimeout(() => {
      setSimSyncIndex((prev) => {
        if (prev === null) return null;
        const next = prev + 1;
        return next < BOARDROOM_SYNC_BEATS.length ? next : null;
      });
    }, duration);
    return () => clearTimeout(stepTimer);
  }, [simSyncIndex, playbackSpeed]);

  // 24/7 Independent Free-Will Agent Loops (each agent works at its own pace)
  useEffect(() => {
    if (playbackSpeed === 0 || simSyncIndex !== null) return;

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const runAgentCycle = (staffIdx: number, isFirst: boolean) => {
      const staff = AI_STAFF_ROSTER[staffIdx];
      if (!staff || cancelled) return;

      const delayMs = isFirst
        ? (8000 + staffIdx * 6500 + Math.random() * 4500) / playbackSpeed
        : (35000 + Math.random() * 30000) / playbackSpeed;

      const t = setTimeout(async () => {
        if (cancelled) return;
        if (typeof document === "undefined" || !document.hidden) {
          try {
            const res = await fetch("/api/virtual-hub/agent-tick", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                agentId: staff.id,
                recentFeed: activityEvents
                  .slice(0, 4)
                  .map((e) => `${e.actorName}: ${e.summary}`),
              }),
            });
          if (res.ok && !cancelled) {
            const data = await res.json();
            setAgentLiveMap((prev) => ({
              ...prev,
              [staff.id]: {
                targetPos: data.targetPos,
                facePos: data.facePos,
                seated: data.seated ?? true,
                thought: data.thought,
                speech: data.speech,
              },
            }));

            if (data.speech) {
              const clearSpeechTimer = setTimeout(() => {
                if (cancelled) return;
                setAgentLiveMap((prev) => {
                  const cur = prev[staff.id];
                  if (!cur || cur.speech !== data.speech) return prev;
                  return {
                    ...prev,
                    [staff.id]: { ...cur, speech: undefined },
                  };
                });
              }, 9500 / playbackSpeed);
              timers.push(clearSpeechTimer);
            }

            if (data.activity) {
              addActivityEvent({
                kind:
                  Array.isArray(data.toolActions) && data.toolActions.length > 0
                    ? "tool"
                    : "handoff",
                actorId: staff.id,
                actorName: staff.name,
                actorColor: staff.accentColor,
                summary: String(data.activity),
                detail: data.zoneLabel ? `Location: ${data.zoneLabel}` : undefined,
              });
            }

            if (
              Array.isArray(data.createdDecisions) &&
              data.createdDecisions.length > 0
            ) {
              setSimDecisions((prev) => {
                const prevIds = new Set(prev.map((p) => p.id));
                const fresh = (data.createdDecisions as CeoInboxItem[]).filter(
                  (d) => !prevIds.has(d.id)
                );
                return fresh.length > 0 ? [...fresh, ...prev] : prev;
              });
            }
          }
          } catch {
            // keep 24/7 loop resilient
          }
        }

        if (!cancelled) {
          runAgentCycle(staffIdx, false);
        }
      }, delayMs);

      timers.push(t);
    };

    AI_STAFF_ROSTER.forEach((_, idx) => runAgentCycle(idx, true));

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackSpeed, simSyncIndex]);

  const handleTriggerBoardroomSync = () => {
    if (fullSite) setFullSite(false);
    if (floorMode === "ground") setFloorMode("level1");
    if (playbackSpeed === 0) setPlaybackSpeed(1);
    setSimSyncIndex(0);
  };

  const handleApplyProjectStage = (output: ProjectStageOutput) => {
    const isSyncStage = output.stageIndex === 2;
    if (isSyncStage) {
      if (fullSite) setFullSite(false);
      if (floorMode === "ground") setFloorMode("level1");
    }

    const nextLive: Record<string, AgentLiveState> = {};
    if (isSyncStage) {
      for (const lead of AI_STAFF_ROSTER) {
        nextLive[lead.id] = {
          targetPos: BOARDROOM_SEATS[lead.id],
          facePos: BOARDROOM_CENTER,
          thought: "In Boardroom Sync",
        };
      }
    }

    output.dialogueTurns.forEach((turn, idx) => {
      nextLive[turn.speakerId] = {
        ...(nextLive[turn.speakerId] ?? {}),
        thought: turn.thought,
        ...(idx === 0 ? { speech: turn.speech } : {}),
      };
    });
    setAgentLiveMap(nextLive);

    const leadSpeaker = output.dialogueTurns[0];
    const staffMeta = AI_STAFF_ROSTER.find(
      (s) => s.id === leadSpeaker?.speakerId
    );
    addActivityEvent({
      kind: output.escalation
        ? "decision"
        : output.diff || output.artifactContent
        ? "artifact"
        : "handoff",
      actorId: staffMeta?.id ?? "may-abbott",
      actorName: staffMeta?.name ?? "May Abbott",
      actorColor: staffMeta?.accentColor ?? "#818cf8",
      summary: `${output.stageLabel}: ${
        leadSpeaker?.speech ?? "Completed workflow gate."
      }`,
      detail: output.userInterjection
        ? `CEO Interjection: "${output.userInterjection}"`
        : undefined,
      ...(output.diff ? { diff: output.diff } : {}),
    });

    if (output.escalation) {
      const esc = output.escalation;
      setSimDecisions((prev) => {
        if (prev.some((p) => p.id === esc.id)) return prev;
        return [
          {
            ...esc,
            createdAt: `Today · ${formatNowClock()}`,
          },
          ...prev,
        ];
      });
    }
  };

  const handleSelectRoom = (room: HubRoom | null) => {
    setSelectedStaff(null);
    setSelectedCamera(null);
    setCommandSeatActive(false);
    if (room && selectedRoom?.id === room.id) {
      setSelectedRoom(null);
      return;
    }
    setSelectedRoom(room);
    if (room && floorMode !== "all" && room.floor !== floorMode) {
      setFloorMode(room.floor);
    }
  };

  const handleSelectStaff = (staff: AIStaffMember | null) => {
    setSelectedRoom(null);
    setSelectedCamera(null);
    setCommandSeatActive(false);
    if (staff && selectedStaff?.id === staff.id) {
      setSelectedStaff(null);
      return;
    }
    setSelectedStaff(staff);
    if (staff && floorMode !== "all") {
      const isGroundRobot = DEMO_ROBOT_ROSTER.some((r) => r.id === staff.id);
      setFloorMode(isGroundRobot ? "ground" : "level1");
    }
  };

  const handleSelectCamera = (cam: CctvCameraSpec | null) => {
    setSelectedRoom(null);
    setSelectedStaff(null);
    setCommandSeatActive(false);
    setSelectedCamera(cam);
  };

  const toggleTelemetryLayer = (key: keyof TelemetryLayersState) => {
    setTelemetryLayers((prev) => {
      const nextVal = !prev[key];
      if (key === "drone" && nextVal && !fullSite) {
        setSelectedRoom(null);
        setSelectedStaff(null);
        setSelectedCamera(null);
        setFullSite(true);
      }
      if (key === "drone" && !nextVal) {
        setDroneDeployed(false);
      }
      if (key === "cctv" && !nextVal) {
        setSelectedCamera(null);
      }
      return { ...prev, [key]: nextVal };
    });
  };

  const handleToggleDroneDeploy = () => {
    if (!droneDeployed && weather === "storm") {
      addActivityEvent({
        kind: "decision",
        actorId: "roshan-pillai",
        actorName: "Roshan Pillai",
        actorColor: "#f59e0b",
        summary:
          "Drone deploy blocked by Storm Interlock — 19 outdoor CCTVs holding perimeter watch.",
      });
      return;
    }

    const next = !droneDeployed;
    setDroneDeployed(next);
    if (next) {
      setTelemetryLayers((p) => ({ ...p, drone: true }));
      if (!fullSite) {
        setSelectedRoom(null);
        setSelectedStaff(null);
        setSelectedCamera(null);
        setFullSite(true);
      }
      if (playbackSpeed === 0) setPlaybackSpeed(1);
    }

    addActivityEvent({
      kind: "tool",
      actorId: "roshan-pillai",
      actorName: "Roshan Pillai",
      actorColor: "#10b981",
      summary: next
        ? `Deployed Drone Patrol from Park AC Nest (Mission: ${droneMission}).`
        : "Recalled Autonomous Drone back to Park AC Nest.",
    });
  };

  const updateRoomBas = (roomId: string, patch: Partial<RoomBasState>) => {
    setRoomBasMap((prev) => {
      const cur = prev[roomId];
      if (!cur) return prev;
      return { ...prev, [roomId]: { ...cur, ...patch } };
    });
  };

  const cutAllEnergyWaste = () => {
    setRoomBasMap((prev) => {
      const next = { ...prev };
      for (const room of ALL_HUB_ROOMS) {
        const cur = next[room.id];
        if (!cur) continue;
        const { effectiveOccupied } = computeRoomEnergyKw(
          room,
          cur,
          visitorCount
        );
        if (!effectiveOccupied && (cur.lightingOn || cur.hvacOn)) {
          next[room.id] = { ...cur, lightingOn: false, hvacOn: false };
        }
      }
      return next;
    });
  };

  const handleToggleWargameActive = () => {
    setWargameConfig((prev) => {
      const nextActive = !prev.active;
      if (nextActive) {
        if (visitorCount === 0) {
          setVisitorCount(Math.min(12, prev.guestCount));
        }
        addActivityEvent({
          kind: "handoff",
          actorId: "jia-hui-tan",
          actorName: "Jia Hui Tan",
          actorColor: "#38bdf8",
          summary: `Launched Mode 2 VIP Event Wargame: "${prev.scenarioName}" (${prev.guestCount} guests).`,
          detail: prev.shuttleLoopEnabled
            ? "VIP Shuttle Loop enabled at Boom Gate & Front Drop-off; 4 vendor NPCs deployed."
            : "4 outsourced vendor NPCs deployed on Ground Floor.",
        });
      }
      return { ...prev, active: nextActive };
    });
  };

  const handleUpdateVendor = (
    vendorId: string,
    patch: Partial<VendorNpcState>
  ) => {
    const cur = vendorNpcs.find((v) => v.id === vendorId);
    setVendorNpcs((prev) =>
      prev.map((v) => (v.id === vendorId ? { ...v, ...patch } : v))
    );
    if (cur) {
      addActivityEvent({
        kind: "tool",
        actorId: "jia-hui-tan",
        actorName: "Jia Hui Tan",
        actorColor: "#38bdf8",
        summary: `Updated vendor clearance for ${cur.roleLabel} (${cur.name}).`,
        detail: [
          patch.permitLogged ? "Entry Permit Logged" : "",
          patch.escorted ? "Security Escort Assigned" : "",
        ]
          .filter(Boolean)
          .join(" · "),
      });
    }
  };

  const handleInjectChaos = (type: ChaosFaultType) => {
    const spec = CHAOS_CATALOG[type];
    const id = `inc-${type}-${Date.now().toString(36)}`;
    const now = formatNowClock();
    const incident: WargameIncident = {
      id,
      type,
      title: spec.title,
      severity: spec.severity,
      triggeredAt: now,
      summary: spec.summary,
      mitigationAction: spec.mitigationAction,
      resolved: false,
      ownerName: spec.ownerName,
    };
    setWargameIncidents((prev) => [incident, ...prev]);

    if (!wargameConfig.active) {
      setWargameConfig((p) => ({ ...p, active: true }));
    }

    if (type === "bidet_jam") {
      updateRoomBas("gf-unisex-toilet", { waterValveOk: false });
    } else if (type === "unescorted_vendor") {
      setVendorNpcs((prev) =>
        prev.map((v) =>
          v.id === "vendor-av-1"
            ? { ...v, nearRestricted: true, escorted: false }
            : v
        )
      );
      setTelemetryLayers((p) => ({ ...p, cctv: true }));
    } else if (type === "storm_burst") {
      setWeather("storm");
      setTelemetryLayers((p) => ({ ...p, drone: true, cctv: true }));
    }

    addActivityEvent({
      kind: "decision",
      actorId: spec.ownerId,
      actorName: spec.ownerName,
      actorColor: "#f87171",
      summary: `CHAOS FAULT: ${spec.title}`,
      detail: spec.summary,
    });

    if (spec.severity === "high") {
      setSimDecisions((prev) => [
        {
          id: `dec-${id}`,
          channelId: "dept-digital-exp",
          title: `Authorize Mitigation: ${spec.title}`,
          department: "Event Operations & Security",
          reportedBy: spec.ownerName,
          summary: spec.summary,
          recommendation: spec.mitigationAction,
          status: "pending",
          createdAt: `Today · ${now}`,
        },
        ...prev,
      ]);
    }
  };

  const handleMitigateIncident = (incidentId: string) => {
    const target = wargameIncidents.find((i) => i.id === incidentId);
    if (!target || target.resolved) return;
    const now = formatNowClock();

    setWargameIncidents((prev) =>
      prev.map((i) =>
        i.id === incidentId ? { ...i, resolved: true, resolvedAt: now } : i
      )
    );

    if (target.type === "bidet_jam") {
      updateRoomBas("gf-unisex-toilet", { waterValveOk: true });
    } else if (target.type === "unescorted_vendor") {
      setVendorNpcs((prev) =>
        prev.map((v) =>
          v.id === "vendor-av-1"
            ? { ...v, nearRestricted: false, escorted: true }
            : v
        )
      );
    } else if (target.type === "av_late") {
      setVendorNpcs((prev) =>
        prev.map((v) =>
          v.id === "vendor-av-1" ? { ...v, permitLogged: true } : v
        )
      );
    }

    addActivityEvent({
      kind: "tool",
      actorId: "jia-hui-tan",
      actorName: target.ownerName,
      actorColor: "#10b981",
      summary: `Mitigated Fault: ${target.title}`,
      detail: target.mitigationAction,
    });
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#060a12]">
      <HubScene
        floorMode={floorMode}
        fullSite={fullSite}
        demoLayout={demoLayout}
        visitorCount={visitorCount}
        cameraResetKey={cameraResetKey}
        navMode={navMode}
        isTopDown={isTopDown}
        onExitTopDown={() => setIsTopDown(false)}
        onExitFullSite={() => setFullSite(false)}
        selectedRoom={selectedRoom}
        onSelectRoom={(room) => handleSelectRoom(room)}
        selectedStaff={selectedStaff}
        onSelectStaff={(staff) => handleSelectStaff(staff)}
        activeZoneFilter={activeZoneFilter}
        telemetryLayers={telemetryLayers}
        weather={weather}
        droneMission={droneMission}
        droneDeployed={droneDeployed}
        roomBasMap={roomBasMap}
        selectedCamera={selectedCamera}
        onSelectCamera={handleSelectCamera}
        playbackSpeed={playbackSpeed}
        agentLiveMap={agentLiveMap}
        wargameActive={wargameConfig.active}
        shuttleLoopEnabled={wargameConfig.shuttleLoopEnabled}
        vendorNpcs={vendorNpcs}
        wargameIncidents={wargameIncidents}
        commandSeatActive={commandSeatActive}
        onToggleTelemetryLayer={toggleTelemetryLayer}
        onChangeWeather={setWeather}
        onChangeDroneMission={setDroneMission}
        onToggleDroneDeploy={handleToggleDroneDeploy}
        onCutAllEnergyWaste={cutAllEnergyWaste}
        onOpenFullSite={() => {
          setCommandSeatActive(false);
          setFullSite(true);
        }}
        onExitCommandSeat={() => {
          setCommandSeatActive(false);
          setCameraResetKey((k) => k + 1);
        }}
      />

      <HubHud
        floorMode={floorMode}
        onChangeFloorMode={(m) => {
          setCommandSeatActive(false);
          setFloorMode(m);
        }}
        fullSite={fullSite}
        onToggleFullSite={() => {
          setSelectedRoom(null);
          setSelectedStaff(null);
          setSelectedCamera(null);
          setCommandSeatActive(false);
          setFullSite((prev) => !prev);
        }}
        demoLayout={demoLayout}
        onChangeDemoLayout={setDemoLayout}
        visitorCount={visitorCount}
        onChangeVisitorCount={setVisitorCount}
        onResetCamera={() => {
          setSelectedRoom(null);
          setSelectedStaff(null);
          setSelectedCamera(null);
          setCommandSeatActive(false);
          setIsTopDown(false);
          setCameraResetKey((k) => k + 1);
        }}
        navMode={navMode}
        onChangeNavMode={setNavMode}
        isTopDown={isTopDown}
        onToggleTopDown={() => {
          setCommandSeatActive(false);
          setIsTopDown((prev) => !prev);
        }}
        selectedRoom={selectedRoom}
        onSelectRoom={handleSelectRoom}
        selectedStaff={selectedStaff}
        onSelectStaff={handleSelectStaff}
        activeZoneFilter={activeZoneFilter}
        onChangeZoneFilter={setActiveZoneFilter}
        telemetryLayers={telemetryLayers}
        onToggleTelemetryLayer={toggleTelemetryLayer}
        weather={weather}
        onChangeWeather={setWeather}
        droneMission={droneMission}
        onChangeDroneMission={setDroneMission}
        droneDeployed={droneDeployed}
        onToggleDroneDeploy={handleToggleDroneDeploy}
        roomBasMap={roomBasMap}
        onUpdateRoomBas={updateRoomBas}
        onCutAllEnergyWaste={cutAllEnergyWaste}
        selectedCamera={selectedCamera}
        onSelectCamera={handleSelectCamera}
        playbackSpeed={playbackSpeed}
        onChangePlaybackSpeed={setPlaybackSpeed}
        activityEvents={activityEvents}
        onAddActivityEvent={addActivityEvent}
        simDecisions={simDecisions}
        onTriggerBoardroomSync={handleTriggerBoardroomSync}
        projectPanelOpen={projectPanelOpen}
        onToggleProjectPanel={() => {
          setWargamePanelOpen(false);
          setProjectPanelOpen((p) => !p);
        }}
        onApplyProjectStage={handleApplyProjectStage}
        wargamePanelOpen={wargamePanelOpen}
        onToggleWargamePanel={() => {
          setProjectPanelOpen(false);
          setWargamePanelOpen((p) => !p);
        }}
        wargameConfig={wargameConfig}
        onChangeWargameConfig={(patch) => {
          setWargameConfig((prev) => {
            const next = { ...prev, ...patch };
            if (patch.guestCount !== undefined && next.active) {
              setVisitorCount(Math.min(12, patch.guestCount));
            }
            return next;
          });
        }}
        onToggleWargameActive={handleToggleWargameActive}
        onShowFullSiteShuttle={() => {
          setSelectedRoom(null);
          setSelectedStaff(null);
          setSelectedCamera(null);
          setFullSite(true);
        }}
        vendorNpcs={vendorNpcs}
        onUpdateVendor={handleUpdateVendor}
        wargameIncidents={wargameIncidents}
        onInjectChaos={handleInjectChaos}
        onMitigateIncident={handleMitigateIncident}
        commandSeatActive={commandSeatActive}
        onToggleCommandSeat={() => {
          if (commandSeatActive) {
            setCommandSeatActive(false);
            setCameraResetKey((k) => k + 1);
          } else {
            setSelectedRoom(null);
            setSelectedStaff(null);
            setSelectedCamera(null);
            setFullSite(false);
            if (floorMode === "level1") setFloorMode("ground");
            setCommandSeatActive(true);
          }
        }}
      />
    </main>
  );
}
