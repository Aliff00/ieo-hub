"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bus,
  Check,
  CheckCircle2,
  ClipboardCopy,
  CloudLightning,
  Download,
  FileText,
  Flame,
  Play,
  Shield,
  Square,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  DEMO_LAYOUT_PRESETS,
  type DemoLayoutPreset,
} from "./hub-data";
import type { WeatherCondition } from "@/lib/hub-telemetry";
import {
  compileEventRunbookMarkdown,
  type ChaosFaultType,
  type VendorNpcState,
  type WargameConfig,
  type WargameIncident,
} from "@/lib/hub-wargame";

interface WargamePanelProps {
  open: boolean;
  onClose: () => void;
  config: WargameConfig;
  onChangeConfig: (patch: Partial<WargameConfig>) => void;
  onToggleActive: () => void;
  demoLayout: DemoLayoutPreset;
  onChangeDemoLayout: (layout: DemoLayoutPreset) => void;
  fullSite: boolean;
  onShowFullSiteShuttle: () => void;
  vendors: VendorNpcState[];
  onUpdateVendor: (vendorId: string, patch: Partial<VendorNpcState>) => void;
  incidents: WargameIncident[];
  onInjectChaos: (type: ChaosFaultType) => void;
  onMitigateIncident: (incidentId: string) => void;
  weather: WeatherCondition;
}

export function WargamePanel({
  open,
  onClose,
  config,
  onChangeConfig,
  onToggleActive,
  demoLayout,
  onChangeDemoLayout,
  fullSite,
  onShowFullSiteShuttle,
  vendors,
  onUpdateVendor,
  incidents,
  onInjectChaos,
  onMitigateIncident,
  weather,
}: WargamePanelProps) {
  const [tab, setTab] = useState<"setup" | "chaos" | "sop">("setup");
  const [copied, setCopied] = useState(false);

  const sopMarkdown = useMemo(
    () =>
      compileEventRunbookMarkdown({
        config,
        demoLayout,
        vendors,
        incidents,
        weather,
      }),
    [config, demoLayout, vendors, incidents, weather]
  );

  if (!open) return null;

  const openIncidentCount = incidents.filter((i) => !i.resolved).length;

  const handleCopySop = () => {
    void navigator.clipboard?.writeText(sopMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadSop = () => {
    const blob = new Blob([sopMarkdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ieo-hub-event-ops-runbook.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="pointer-events-auto fixed left-4 top-28 z-30 flex max-h-[calc(100vh-11rem)] w-[395px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/90 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-orange-400" />
          <div>
            <h2 className="text-xs font-semibold tracking-wide text-white">
              Mode 2 · VIP Event Wargaming
            </h2>
            <p className="text-[10px] text-slate-400">
              {config.active
                ? `Live · ${config.guestCount} guests · ${openIncidentCount} open faults`
                : "Configure scenario & launch event wargame"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleActive}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition ${
              config.active
                ? "border border-red-400/50 bg-red-500/20 text-red-200 hover:bg-red-500/30"
                : "bg-emerald-600 text-white hover:bg-emerald-500"
            }`}
          >
            {config.active ? (
              <>
                <Square className="h-3 w-3" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Launch
              </>
            )}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-white/10 bg-white/[0.02] p-1.5">
        <button
          onClick={() => setTab("setup")}
          className={`rounded-lg py-1.5 text-[10px] font-semibold transition ${
            tab === "setup"
              ? "bg-orange-600 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          1. Event Setup
        </button>
        <button
          onClick={() => setTab("chaos")}
          className={`rounded-lg py-1.5 text-[10px] font-semibold transition ${
            tab === "chaos"
              ? "bg-orange-600 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          2. Chaos ({openIncidentCount})
        </button>
        <button
          onClick={() => setTab("sop")}
          className={`rounded-lg py-1.5 text-[10px] font-semibold transition ${
            tab === "sop"
              ? "bg-orange-600 text-white"
              : "text-slate-400 hover:text-white"
          }`}
        >
          3. Runbook SOP
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {tab === "setup" && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                VIP Event Scenario
              </label>
              <input
                value={config.scenarioName}
                onChange={(e) => onChangeConfig({ scenarioName: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white focus:border-orange-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Guest Count
                </div>
                <div className="flex gap-1">
                  {[12, 24, 40].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => onChangeConfig({ guestCount: cnt })}
                      className={`flex-1 rounded-lg border py-1 text-[11px] font-semibold transition ${
                        config.guestCount === cnt
                          ? "border-orange-400 bg-orange-500/20 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  VIP Arrival Wave
                </div>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "staggered", label: "2-Wave" },
                      { id: "single-convoy", label: "Convoy" },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      onClick={() => onChangeConfig({ vipWaveMode: w.id })}
                      className={`flex-1 rounded-lg border py-1 text-[10px] font-semibold transition ${
                        config.vipWaveMode === w.id
                          ? "border-indigo-400 bg-indigo-500/20 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shuttle Van Loop */}
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bus className="h-4 w-4 text-indigo-400" />
                  <div>
                    <div className="text-[11px] font-semibold text-white">
                      VIP Shuttle Van Loop
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Prevents single-road Boom Gate congestion
                    </div>
                  </div>
                </div>
                <button
                  onClick={() =>
                    onChangeConfig({
                      shuttleLoopEnabled: !config.shuttleLoopEnabled,
                    })
                  }
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                    config.shuttleLoopEnabled
                      ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {config.shuttleLoopEnabled ? "Enabled" : "Off"}
                </button>
              </div>
              {config.shuttleLoopEnabled && !fullSite && (
                <button
                  onClick={onShowFullSiteShuttle}
                  className="mt-2 w-full rounded-lg border border-indigo-400/30 bg-indigo-500/15 py-1 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-500/25"
                >
                  View Live Shuttle on Full Site
                </button>
              )}
            </div>

            {/* Quick Space Config Preset */}
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Ground Floor Space Config
              </div>
              <div className="grid grid-cols-4 gap-1">
                {DEMO_LAYOUT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onChangeDemoLayout(p.id)}
                    title={p.description}
                    className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                      demoLayout === p.id
                        ? "border-orange-400 bg-orange-500/20 text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "chaos" && (
          <div className="space-y-3">
            {/* Chaos & Fault Injector */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Inject Live Fault / Chaos
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onInjectChaos("bidet_jam")}
                  className="rounded-xl border border-red-400/30 bg-red-500/10 px-2.5 py-2 text-left text-[10px] font-semibold text-red-200 transition hover:bg-red-500/20"
                >
                  🚽 Smart Bidet Jam
                </button>
                <button
                  onClick={() => onInjectChaos("av_late")}
                  className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-2.5 py-2 text-left text-[10px] font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  🎬 Late AV / LED Fault
                </button>
                <button
                  onClick={() => onInjectChaos("unescorted_vendor")}
                  className="rounded-xl border border-red-400/30 bg-red-500/10 px-2.5 py-2 text-left text-[10px] font-semibold text-red-200 transition hover:bg-red-500/20"
                >
                  🛡 Unescorted Contractor
                </button>
                <button
                  onClick={() => onInjectChaos("storm_burst")}
                  className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-2 text-left text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                >
                  <CloudLightning className="mr-1 inline h-3 w-3" />
                  Sudden Storm Burst
                </button>
              </div>
            </div>

            {/* Active / Mitigated Incidents */}
            {incidents.length > 0 && (
              <div className="space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Incident Response Log
                </div>
                {incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className={`rounded-xl border p-2.5 text-[11px] ${
                      inc.resolved
                        ? "border-emerald-500/25 bg-emerald-500/5"
                        : "border-red-400/40 bg-red-500/10"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {inc.title}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.2 text-[9px] font-bold uppercase ${
                          inc.resolved
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-red-500/30 text-red-100"
                        }`}
                      >
                        {inc.resolved ? "Mitigated" : inc.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-slate-300">
                      {inc.summary}
                    </p>
                    {!inc.resolved ? (
                      <button
                        onClick={() => onMitigateIncident(inc.id)}
                        className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-[10px] font-semibold text-white transition hover:bg-emerald-500"
                      >
                        <Wrench className="h-3 w-3" />
                        Execute Mitigation ({inc.ownerName})
                      </button>
                    ) : (
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Resolved at {inc.resolvedAt}: {inc.mitigationAction}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Outsourced Vendor Permits & Escorts */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <Shield className="h-3.5 w-3.5 text-indigo-400" />
                Outsourced Vendor Permits &amp; Escorts
              </div>
              {vendors.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[10px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: v.color }}
                      />
                      <span>{v.roleLabel}</span>
                    </div>
                    <div className="truncate text-slate-400">{v.zoneLabel}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!v.permitLogged ? (
                      <button
                        onClick={() =>
                          onUpdateVendor(v.id, { permitLogged: true })
                        }
                        className="rounded-md border border-amber-400/40 bg-amber-500/20 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-500/30"
                      >
                        Log Permit
                      </button>
                    ) : (
                      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                        Permit OK
                      </span>
                    )}
                    {(v.nearRestricted || !v.escorted) && (
                      <button
                        onClick={() =>
                          onUpdateVendor(v.id, {
                            escorted: true,
                            nearRestricted: false,
                          })
                        }
                        className="flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 font-semibold text-white hover:bg-indigo-500"
                      >
                        <UserCheck className="h-3 w-3" />
                        Escort
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "sop" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                <FileText className="h-3.5 w-3.5" />
                Compiled Event Ops Runbook
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleCopySop}
                  className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/15"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <ClipboardCopy className="h-3 w-3" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  onClick={handleDownloadSop}
                  className="flex items-center gap-1 rounded-lg bg-cyan-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-cyan-500"
                >
                  <Download className="h-3 w-3" />
                  .md
                </button>
              </div>
            </div>
            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-[10px] leading-relaxed text-slate-200">
              {sopMarkdown}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
