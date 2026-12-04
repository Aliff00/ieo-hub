"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  FileDiff,
  Loader2,
  MessageSquarePlus,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import type { AIStaffMember, CeoInboxItem } from "./hub-data";
import type { ActivityEvent, PlaybackSpeed } from "@/lib/hub-simulation";

type StreamFilter = "all" | "handoff" | "tool" | "artifact";

interface ActivityStreamRailProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  playbackSpeed: PlaybackSpeed;
  events: ActivityEvent[];
  inboxItems: CeoInboxItem[];
  onInboxDecision: (
    item: CeoInboxItem,
    decision: "approved" | "declined" | "revising"
  ) => void;
  onInterjectFromDecision: (item: CeoInboxItem) => void;
  onTriggerBoardroomSync: () => void;
}

export function ActivityStreamRail({
  open,
  onOpen,
  onClose,
  playbackSpeed,
  events,
  inboxItems,
  onInboxDecision,
  onInterjectFromDecision,
  onTriggerBoardroomSync,
}: ActivityStreamRailProps) {
  const [filter, setFilter] = useState<StreamFilter>("all");
  const [expandedDiffIds, setExpandedDiffIds] = useState<Record<string, boolean>>(
    {}
  );

  const pendingEscalations = useMemo(
    () => inboxItems.filter((item) => item.status === "pending"),
    [inboxItems]
  );

  const filteredEvents = useMemo(() => {
    if (filter === "all") return events;
    return events.filter((e) => e.kind === filter);
  }, [events, filter]);

  return (
    <>
      {/* Right-Edge Slide-Out Handle (stuck to right screen edge like a history panel) */}
      {!open && (
        <button
          onClick={onOpen}
          title="Open Activity & Approvals History"
          className="pointer-events-auto fixed right-0 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl border border-r-0 border-white/15 bg-slate-950/90 px-2 py-3.5 text-slate-200 shadow-2xl backdrop-blur-xl transition hover:bg-slate-900 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4 text-indigo-300" />
          <Activity className="h-4 w-4 text-cyan-400" />
          <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-semibold tracking-wider uppercase text-slate-300">
            Activity
          </span>
          {pendingEscalations.length > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 shadow">
              {pendingEscalations.length}
            </span>
          )}
        </button>
      )}

      <aside
        className={`pointer-events-auto fixed bottom-0 right-0 top-0 z-40 flex w-[390px] max-w-[100vw] flex-col overflow-hidden border-l border-white/15 bg-slate-950/95 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
      {/* Rail Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              playbackSpeed === 0
                ? "bg-amber-400"
                : "animate-pulse bg-emerald-400"
            }`}
          />
          <div>
            <h2 className="text-xs font-semibold tracking-wide text-white">
              Activity &amp; Approvals
            </h2>
            <p className="text-[10px] text-slate-400">
              {playbackSpeed === 0
                ? "Simulation Paused"
                : playbackSpeed === 2
                ? "Live Stream · 2x Speed"
                : "Live Stream · 1x Speed"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onTriggerBoardroomSync}
            title="Walk Section Leads to U-shaped Boardroom for a live sync"
            className="flex items-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-2 py-1 text-[10px] font-semibold text-indigo-200 transition hover:bg-indigo-500/30"
          >
            <Play className="h-3 w-3" />
            Boardroom Sync
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body: Pinned Escalations + Chronological Stream */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* Pinned Human-in-the-Loop Escalation Cards */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Pinned Escalations
            </span>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              {pendingEscalations.length} Pending
            </span>
          </div>

          {pendingEscalations.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-[11px] text-slate-400">
              All escalation gates cleared. Agents will pin new decisions here when human sign-off is needed.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingEscalations.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/10 to-slate-900/90 p-3 shadow-lg"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-semibold text-amber-200">
                      {item.reportedBy}
                    </span>
                    <span className="truncate text-slate-400">
                      {item.department}
                    </span>
                  </div>
                  <h3 className="mt-1 text-xs font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {item.summary}
                  </p>
                  <div className="mt-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[10px] text-indigo-200">
                    <span className="font-semibold text-indigo-300">Rec: </span>
                    {item.recommendation}
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      onClick={() => onInboxDecision(item, "approved")}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600/90 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => onInboxDecision(item, "declined")}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 py-1.5 text-[11px] font-semibold text-red-200 transition hover:bg-red-500/25"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      onClick={() => onInterjectFromDecision(item)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/30"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      Interject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Chronological Activity Stream */}
        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <Activity className="h-3.5 w-3.5 text-cyan-400" />
              Chronological Stream
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "handoff", label: "Handoffs" },
                  { id: "tool", label: "Tools" },
                  { id: "artifact", label: "Diffs" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                    filter === tab.id
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {filteredEvents.map((ev) => {
              const diffOpen = Boolean(expandedDiffIds[ev.id]);
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 transition hover:border-white/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: ev.actorColor }}
                      />
                      <span className="text-[11px] font-semibold text-white">
                        {ev.actorName}
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.2 text-[9px] font-medium uppercase text-slate-300">
                        {ev.kind}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {ev.timestamp}
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] leading-snug text-slate-200">
                    {ev.summary}
                  </p>
                  {ev.detail && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {ev.detail}
                    </p>
                  )}

                  {ev.diff && (
                    <div className="mt-2">
                      <button
                        onClick={() =>
                          setExpandedDiffIds((prev) => ({
                            ...prev,
                            [ev.id]: !prev[ev.id],
                          }))
                        }
                        className="flex w-full items-center justify-between rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                      >
                        <span className="flex items-center gap-1.5">
                          <FileDiff className="h-3 w-3" />
                          {ev.diff.filename} ({ev.diff.fromVersion} →{" "}
                          {ev.diff.toVersion})
                        </span>
                        {diffOpen ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>

                      {diffOpen && (
                        <div className="mt-1.5 space-y-1 rounded-lg border border-white/10 bg-black/50 p-2 font-mono text-[10px]">
                          {ev.diff.removedLines.map((line, i) => (
                            <div key={`rm-${i}`} className="text-red-300/90">
                              {line}
                            </div>
                          ))}
                          {ev.diff.addedLines.map((line, i) => (
                            <div key={`add-${i}`} className="text-emerald-300">
                              {line}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
      </aside>
    </>
  );
}

interface FloatingAvatarInterjectProps {
  staff: AIStaffMember;
  messages: { role: "user" | "assistant"; content: string; timestamp?: string }[];
  isSending: boolean;
  aiMode: string | null;
  recentToolActions: string[];
  railOpen: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}

export function FloatingAvatarInterject({
  staff,
  messages,
  isSending,
  aiMode,
  recentToolActions,
  railOpen,
  onSend,
  onClose,
}: FloatingAvatarInterjectProps) {
  const [draft, setDraft] = useState("");
  const [showCatalog, setShowCatalog] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isSending, staff.id]);

  return (
    <div
      className={`pointer-events-auto fixed bottom-16 z-40 flex w-[348px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/90 shadow-2xl backdrop-blur-xl transition-all ${
        railOpen ? "right-[414px]" : "right-4"
      }`}
    >
      {/* Popover Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: staff.accentColor }}
            />
            <span className="truncate text-xs font-semibold text-white">
              {staff.name}
            </span>
            {aiMode && (
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.2 text-[9px] font-medium text-indigo-200">
                {aiMode}
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate text-[10px] font-medium text-indigo-300">
            {staff.title}
          </div>
          <div className="truncate text-[10px] text-slate-400">
            {staff.deskZone ?? staff.locationLabel}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {(staff.coreMandate || staff.allowedTools?.length) && (
            <button
              onClick={() => setShowCatalog((p) => !p)}
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold transition ${
                showCatalog
                  ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                  : "border-white/10 bg-white/[0.05] text-slate-300 hover:text-white"
              }`}
            >
              Mandate
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showCatalog && (staff.coreMandate || staff.allowedTools?.length) && (
        <div className="space-y-1.5 border-b border-white/10 bg-white/[0.03] px-3.5 py-2 text-[10px]">
          {staff.coreMandate && (
            <p className="leading-snug text-slate-300">
              <span className="font-semibold text-cyan-300">Mandate: </span>
              {staff.coreMandate}
            </p>
          )}
          {staff.allowedTools && staff.allowedTools.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {staff.allowedTools.map((tool) => (
                <span
                  key={tool}
                  className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[9px] text-indigo-200"
                >
                  {tool}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Executed Tool Chips */}
      {recentToolActions.length > 0 && (
        <div className="flex flex-wrap gap-1 border-b border-white/10 bg-emerald-500/5 px-3 py-1.5">
          {recentToolActions.slice(-3).map((act, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-200"
            >
              <Wrench className="h-2.5 w-2.5" />
              {act}
            </span>
          ))}
        </div>
      )}

      {/* Compact Dialogue History */}
      <div className="max-h-56 space-y-2 overflow-y-auto p-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-2.5 py-1.5 text-[11px] leading-relaxed ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "border border-white/10 bg-white/[0.05] text-slate-200"
              }`}
            >
              {msg.content}
            </div>
            {msg.timestamp && (
              <span className="mt-0.5 text-[9px] text-slate-500">
                {msg.timestamp}
              </span>
            )}
          </div>
        ))}
        {isSending && (
          <div className="flex items-center gap-1.5 text-[11px] text-indigo-300">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>{staff.name} is thinking…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Interject Chips */}
      {staff.quickPrompts.length > 0 && (
        <div className="flex flex-wrap gap-1 border-t border-white/10 px-3 py-1.5">
          {staff.quickPrompts.map((qp) => (
            <button
              key={qp.id}
              onClick={() => onSend(qp.userMessage)}
              disabled={isSending}
              className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300 transition hover:border-indigo-400/50 hover:text-white disabled:opacity-50"
            >
              <Sparkles className="h-2.5 w-2.5 text-indigo-400" />
              {qp.label}
            </button>
          ))}
        </div>
      )}

      {/* Direct Interject Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim() || isSending) return;
          const text = draft;
          setDraft("");
          onSend(text);
        }}
        className="flex items-center gap-1.5 border-t border-white/10 p-2.5"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Direct interject to ${staff.name}…`}
          className="flex-1 rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || isSending}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
