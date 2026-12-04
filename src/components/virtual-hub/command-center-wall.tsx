"use client";

import React, { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import { ALL_HUB_ROOMS } from "./hub-data";
import {
  computeRoomEnergyKw,
  computeSolarTelemetry,
  type DroneMissionMode,
  type RoomBasState,
  type TelemetryLayersState,
  type WeatherCondition,
} from "@/lib/hub-telemetry";

export type CommandScreenMode = "cctv" | "energy" | "drone";

interface CommandCenterVideoWallProps {
  active: boolean;
  telemetryLayers: TelemetryLayersState;
  onToggleTelemetryLayer: (key: keyof TelemetryLayersState) => void;
  weather: WeatherCondition;
  onChangeWeather: (w: WeatherCondition) => void;
  droneMission: DroneMissionMode;
  onChangeDroneMission: (m: DroneMissionMode) => void;
  droneDeployed: boolean;
  onToggleDroneDeploy: () => void;
  roomBasMap: Record<string, RoomBasState>;
  onCutAllEnergyWaste: () => void;
  visitorCount: number;
  onOpenFullSite: () => void;
  onExitSeat: () => void;
}

export function CommandCenterVideoWall({
  active,
  telemetryLayers,
  onToggleTelemetryLayer,
  weather,
  onChangeWeather,
  droneMission,
  onChangeDroneMission,
  droneDeployed,
  onToggleDroneDeploy,
  roomBasMap,
  onCutAllEnergyWaste,
  visitorCount,
  onOpenFullSite,
  onExitSeat,
}: CommandCenterVideoWallProps) {
  const [mode, setMode] = useState<CommandScreenMode>("cctv");

  const energy = useMemo(() => {
    let totalKw = 0;
    let wasteCount = 0;
    for (const room of ALL_HUB_ROOMS) {
      const bas = roomBasMap[room.id];
      if (!bas) continue;
      const { kw, isWaste } = computeRoomEnergyKw(room, bas, visitorCount);
      totalKw += kw;
      if (isWaste) wasteCount += 1;
    }
    const solar = computeSolarTelemetry(weather);
    return {
      totalKw: Number(totalKw.toFixed(1)),
      wasteCount,
      solarKw: solar.solarKw,
      netKw: Number((totalKw - solar.solarKw).toFixed(1)),
      weatherLabel: solar.weatherLabel,
    };
  }, [roomBasMap, visitorCount, weather]);

  if (!active) return null;

  const toiletFault = roomBasMap["gf-unisex-toilet"]?.waterValveOk === false;

  return (
    <group position={[-13.38, 1.95, -4.8]} rotation={[0, -Math.PI / 2, 0]}>
      <Html
        transform
        distanceFactor={1.42}
        zIndexRange={[25, 0]}
        style={{ width: "760px", pointerEvents: "auto" }}
      >
        <div className="w-[760px] rounded-xl border border-slate-700/80 bg-[#020617] p-2 text-slate-100 shadow-2xl">
          {/* Top Video Wall Mode Switcher */}
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-400" />
              <span className="text-xs font-bold tracking-wider uppercase text-cyan-200">
                IEO Command Console · 2×2 Video Wall
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/50 p-1">
              {(
                [
                  { id: "cctv", label: "1. HikCentral CCTV (41)" },
                  { id: "energy", label: "2. Digital Twin (BAS)" },
                  { id: "drone", label: "3. Drone Control" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    mode === tab.id
                      ? "bg-cyan-600 text-white shadow"
                      : "text-slate-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              onClick={onExitSeat}
              className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20"
            >
              Exit Seat
            </button>
          </div>

          {/* 2x2 Four-Screen Grid */}
          {mode === "cctv" && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1 bg-black/80 p-0.5 rounded-lg">
                {[
                  {
                    code: "GF-CAM-01",
                    title: "Entrance Tunnel",
                    stat: `${Math.max(1, Math.round(visitorCount * 0.35))} tracked`,
                    tag: "Queue Nominal",
                  },
                  {
                    code: "GF-CAM-05",
                    title: "Open Demo Arena",
                    stat: `${Math.max(2, Math.round(visitorCount * 0.65))} tracked`,
                    tag: "Robotics Clear",
                  },
                  {
                    code: "L1-CAM-16",
                    title: "Executive Corridor",
                    stat: "4 Leadership",
                    tag: "VIP Escort Ready",
                  },
                  {
                    code: "EXT-CAM-01",
                    title: "Main Boom Gate & Turnstile",
                    stat: weather === "storm" ? "Storm Primary" : "LPR Active",
                    tag: "19 Outdoor Online",
                  },
                ].map((feed) => (
                  <div
                    key={feed.code}
                    className="flex h-36 flex-col justify-between rounded-xl border border-cyan-500/30 bg-gradient-to-br from-slate-900 to-cyan-950/30 p-3"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-cyan-300">
                        {feed.code}
                      </span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        LIVE AI
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {feed.title}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-300">
                      <span>{feed.stat}</span>
                      <span className="text-cyan-200">{feed.tag}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs">
                <span className="text-slate-300">
                  Inventory: <strong>22 Indoor</strong> +{" "}
                  <strong>19 Outdoor</strong> = 41 Cameras
                </span>
                <button
                  onClick={() => onToggleTelemetryLayer("cctv")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    telemetryLayers.cctv
                      ? "bg-cyan-600 text-white"
                      : "border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                  }`}
                >
                  {telemetryLayers.cctv
                    ? "3D CCTV Pins: ON"
                    : "Enable 3D CCTV Overlay"}
                </button>
              </div>
            </div>
          )}

          {mode === "energy" && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1 bg-black/80 p-0.5 rounded-lg">
                <div className="flex h-36 flex-col justify-between rounded-xl border border-amber-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-amber-300">
                    Screen 1 · Aquila Building Load
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {energy.totalKw} kW
                  </div>
                  <div className="text-xs text-slate-300">
                    Net Grid Draw: <strong>{energy.netKw} kW</strong>
                  </div>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-emerald-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-emerald-300">
                    Screen 2 · Rooftop Solar &amp; Weather
                  </div>
                  <div className="text-2xl font-bold text-emerald-300">
                    {energy.solarKw} kW
                  </div>
                  <div className="flex gap-1">
                    {(["clear", "overcast", "storm"] as const).map((w) => (
                      <button
                        key={w}
                        onClick={() => onChangeWeather(w)}
                        className={`flex-1 rounded py-1 text-[10px] font-semibold capitalize ${
                          weather === w
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-red-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-red-300">
                    Screen 3 · Unoccupied Energy Waste
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {energy.wasteCount} Rooms
                  </div>
                  <button
                    onClick={onCutAllEnergyWaste}
                    disabled={energy.wasteCount === 0}
                    className="rounded-lg bg-red-600 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40"
                  >
                    {energy.wasteCount > 0
                      ? `Cut ${energy.wasteCount} Waste Rooms`
                      : "Zero Waste Detected"}
                  </button>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-sky-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-sky-300">
                    Screen 4 · BAS HVAC &amp; Water Lines
                  </div>
                  <div className="text-lg font-bold text-white">
                    {toiletFault
                      ? "⚠ GF Restroom Valve Fault"
                      : "All Pipes Nominal"}
                  </div>
                  <div className="text-xs text-slate-300">
                    Click any room outside to adjust Lights &amp; °C
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs">
                <span className="text-slate-300">
                  Weather: <strong>{energy.weatherLabel}</strong>
                </span>
                <button
                  onClick={() => onToggleTelemetryLayer("energy")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    telemetryLayers.energy
                      ? "bg-amber-600 text-white"
                      : "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  {telemetryLayers.energy
                    ? "3D Energy Heatmap: ON"
                    : "Enable 3D Energy Heatmap"}
                </button>
              </div>
            </div>
          )}

          {mode === "drone" && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1 bg-black/80 p-0.5 rounded-lg">
                <div className="flex h-36 flex-col justify-between rounded-xl border border-emerald-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-emerald-300">
                    Screen 1 · Park Drone-in-a-Box
                  </div>
                  <div className="text-lg font-bold text-white">
                    {weather === "storm"
                      ? "Retracted · Storm Interlock"
                      : droneDeployed
                      ? "Airborne · Patrolling"
                      : "Docked · Park Island"}
                  </div>
                  <button
                    onClick={onToggleDroneDeploy}
                    disabled={weather === "storm" && !droneDeployed}
                    className={`rounded-lg py-1.5 text-xs font-semibold text-white transition ${
                      weather === "storm"
                        ? "bg-amber-600/40 text-amber-200"
                        : droneDeployed
                        ? "bg-red-600 hover:bg-red-500"
                        : "bg-emerald-600 hover:bg-emerald-500"
                    }`}
                  >
                    {weather === "storm"
                      ? "Storm Interlock Active"
                      : droneDeployed
                      ? "Recall & Dock Drone"
                      : "Deploy Drone Patrol"}
                  </button>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-cyan-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-cyan-300">
                    Screen 2 · Mission Profile
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {(
                      [
                        { id: "perimeter", label: "Perimeter Fence Patrol" },
                        { id: "solar", label: "Rooftop Solar Thermal" },
                        { id: "convoy", label: "VIP Convoy Road Watch" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => onChangeDroneMission(m.id)}
                        className={`rounded-lg px-2 py-1 text-left text-[11px] font-semibold ${
                          droneMission === m.id
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-indigo-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-indigo-300">
                    Screen 3 · Weather &amp; RF Link
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {weather === "storm"
                      ? "19 Outdoor CCTVs Primary"
                      : "5.4m Mast · RF Sphere Clear"}
                  </div>
                  <div className="flex gap-1">
                    {(["clear", "overcast", "storm"] as const).map((w) => (
                      <button
                        key={w}
                        onClick={() => onChangeWeather(w)}
                        className={`flex-1 rounded py-1 text-[10px] font-semibold capitalize ${
                          weather === w
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex h-36 flex-col justify-between rounded-xl border border-orange-400/30 bg-slate-900/90 p-3">
                  <div className="text-[11px] font-semibold uppercase text-orange-300">
                    Screen 4 · Full Site Observation
                  </div>
                  <div className="text-xs text-slate-300">
                    Jump to Full Site view to watch the Park Nest elevate and
                    patrol live.
                  </div>
                  <button
                    onClick={onOpenFullSite}
                    className="rounded-lg bg-orange-600 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    Open Full Site View
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
