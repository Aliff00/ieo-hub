"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCode2,
  FileDiff,
  GitCommitHorizontal,
  Loader2,
  MessageCircle,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AI_STAFF_ROSTER } from "./hub-data";
import {
  PROJECT_PRESETS,
  PROJECT_STAGES,
  type ProjectStageOutput,
} from "@/lib/hub-project-mode";

interface ProjectDevPanelProps {
  open: boolean;
  onClose: () => void;
  onApplyStageOutput: (output: ProjectStageOutput) => void;
}

export function ProjectDevPanel({
  open,
  onClose,
  onApplyStageOutput,
}: ProjectDevPanelProps) {
  const [problemStatement, setProblemStatement] = useState(PROJECT_PRESETS[0]);
  const [interjection, setInterjection] = useState("");
  const [completedStages, setCompletedStages] = useState<ProjectStageOutput[]>(
    []
  );
  const [viewingIdx, setViewingIdx] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"dialogue" | "artifact">(
    "dialogue"
  );
  const [isRunning, setIsRunning] = useState(false);

  const staffById = useMemo(
    () => new Map(AI_STAFF_ROSTER.map((s) => [s.id, s])),
    []
  );

  if (!open) return null;

  const nextStageIndex = completedStages.length;
  const isFinished = nextStageIndex >= PROJECT_STAGES.length;
  const activeOutput = completedStages[viewingIdx] ?? null;

  const latestArtifact = [...completedStages]
    .reverse()
    .find((s) => s.artifactContent)?.artifactContent;

  const handleRunNextStage = async () => {
    if (isRunning || isFinished || !problemStatement.trim()) return;
    setIsRunning(true);
    try {
      const res = await fetch("/api/virtual-hub/project-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stageIndex: nextStageIndex,
          problemStatement: problemStatement.trim(),
          userInterjection: interjection.trim() || undefined,
          priorArtifact: latestArtifact,
          completedSummaries: completedStages.map(
            (s) =>
              `${s.stageLabel}: ${s.dialogueTurns
                .map((d) => `${d.speakerName} said "${d.speech}"`)
                .join(" | ")}`
          ),
        }),
      });
      if (!res.ok) return;
      const output = (await res.json()) as ProjectStageOutput;
      setCompletedStages((prev) => [...prev, output]);
      setViewingIdx(output.stageIndex);
      setActiveTab(
        output.artifactContent && !output.diff
          ? "dialogue"
          : output.diff
          ? "artifact"
          : "dialogue"
      );
      setInterjection("");
      onApplyStageOutput(output);
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    setCompletedStages([]);
    setViewingIdx(0);
    setInterjection("");
    setActiveTab("dialogue");
  };

  return (
    <section className="pointer-events-auto fixed left-4 top-28 z-30 flex max-h-[calc(100vh-11rem)] w-[395px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/90 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <GitCommitHorizontal className="h-4 w-4 text-indigo-400" />
          <div>
            <h2 className="text-xs font-semibold tracking-wide text-white">
              Mode 1 · Project Development
            </h2>
            <p className="text-[10px] text-slate-400">
              {isFinished
                ? "All 6 Gates Completed"
                : `Next Gate: ${PROJECT_STAGES[nextStageIndex].label}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {completedStages.length > 0 && (
            <button
              onClick={handleReset}
              title="Reset 6-stage run"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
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

      {/* 6-Stage Stepper */}
      <div className="grid grid-cols-6 gap-1 border-b border-white/10 bg-white/[0.02] px-3 py-2">
        {PROJECT_STAGES.map((stage) => {
          const isDone = stage.index < completedStages.length;
          const isCurrent = stage.index === nextStageIndex && !isFinished;
          const isSelected = stage.index === viewingIdx && isDone;
          return (
            <button
              key={stage.id}
              disabled={!isDone}
              onClick={() => isDone && setViewingIdx(stage.index)}
              title={stage.label}
              className={`flex flex-col items-center rounded-lg border px-1 py-1 text-[9px] font-semibold transition ${
                isSelected
                  ? "border-indigo-400 bg-indigo-500/25 text-white"
                  : isDone
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                  : isCurrent
                  ? "border-indigo-400/50 bg-indigo-500/10 text-indigo-200"
                  : "border-white/5 bg-white/[0.02] text-slate-500"
              }`}
            >
              {isDone ? (
                <CheckCircle2 className="mb-0.5 h-3 w-3 text-emerald-400" />
              ) : (
                <span className="mb-0.5 text-[10px]">{stage.index + 1}</span>
              )}
              <span className="truncate w-full text-center">
                {stage.shortLabel.replace(/^\d+\.\s*/, "")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {/* Problem Statement Setup */}
        {completedStages.length === 0 ? (
          <div className="space-y-2">
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              CEO Problem Statement
            </label>
            <textarea
              rows={2}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
              placeholder="Enter engineering or innovation objective..."
            />
            <div className="flex flex-wrap gap-1.5">
              {PROJECT_PRESETS.map((preset, i) => (
                <button
                  key={i}
                  onClick={() => setProblemStatement(preset)}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-left text-[10px] text-slate-300 transition hover:border-indigo-400/40 hover:text-white"
                >
                  <Sparkles className="mr-1 inline h-2.5 w-2.5 text-indigo-400" />
                  Preset #{i + 1}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-slate-300">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-indigo-300">
              Active Brief:{" "}
            </span>
            {problemStatement}
          </div>
        )}

        {/* Active Stage Output Viewer */}
        {activeOutput && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white">
                  {activeOutput.stageLabel}
                </div>
                <div className="text-[10px] text-slate-400">
                  {PROJECT_STAGES[activeOutput.stageIndex]?.description}
                </div>
              </div>
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-medium text-indigo-200">
                {activeOutput.mode}
              </span>
            </div>

            {/* Dialogue vs Formal Artifact Switcher */}
            {(activeOutput.artifactContent || activeOutput.diff) && (
              <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
                <button
                  onClick={() => setActiveTab("dialogue")}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[10px] font-semibold transition ${
                    activeTab === "dialogue"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <MessageCircle className="h-3 w-3" />
                  Dialogue ({activeOutput.dialogueTurns.length})
                </button>
                <button
                  onClick={() => setActiveTab("artifact")}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 text-[10px] font-semibold transition ${
                    activeTab === "artifact"
                      ? "bg-cyan-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <FileCode2 className="h-3 w-3" />
                  Artifact {activeOutput.artifactVersion ?? ""}
                </button>
              </div>
            )}

            {activeTab === "dialogue" ? (
              <div className="space-y-2">
                {activeOutput.dialogueTurns.map((turn, idx) => {
                  const staff = staffById.get(turn.speakerId);
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: staff?.accentColor ?? "#818cf8",
                            }}
                          />
                          <span className="text-[11px] font-semibold text-white">
                            {turn.speakerName}
                          </span>
                        </div>
                        <span className="truncate rounded-full bg-white/10 px-2 py-0.5 text-[9px] text-slate-300">
                          💭 {turn.thought}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">
                        {turn.speech}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {activeOutput.artifactContent && (
                  <div className="rounded-xl border border-cyan-400/25 bg-black/40 p-3">
                    <div className="mb-1.5 flex items-center justify-between border-b border-white/10 pb-1.5">
                      <span className="text-[11px] font-semibold text-cyan-200">
                        {activeOutput.artifactTitle ?? "Formal Specification"}
                      </span>
                      {activeOutput.artifactVersion && (
                        <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-200">
                          {activeOutput.artifactVersion}
                        </span>
                      )}
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-200">
                      {activeOutput.artifactContent}
                    </pre>
                  </div>
                )}
                {activeOutput.diff && (
                  <div className="rounded-xl border border-emerald-400/25 bg-black/50 p-2.5 font-mono text-[10px]">
                    <div className="mb-1.5 flex items-center gap-1.5 font-sans text-[10px] font-semibold text-emerald-200">
                      <FileDiff className="h-3.5 w-3.5" />
                      {activeOutput.diff.filename} (
                      {activeOutput.diff.fromVersion} →{" "}
                      {activeOutput.diff.toVersion})
                    </div>
                    {activeOutput.diff.removedLines.map((line, i) => (
                      <div key={`rm-${i}`} className="text-red-300/90">
                        {line}
                      </div>
                    ))}
                    {activeOutput.diff.addedLines.map((line, i) => (
                      <div key={`add-${i}`} className="text-emerald-300">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeOutput.escalation && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  Approval card pinned in <strong>Activity &amp; Approvals</strong>{" "}
                  rail on the right.
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Interjection & Advance Bar */}
      <div className="space-y-2 border-t border-white/10 bg-black/30 p-3">
        {!isFinished && (
          <input
            value={interjection}
            onChange={(e) => setInterjection(e.target.value)}
            placeholder="Optional CEO interjection before next gate…"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-indigo-400/60 focus:outline-none"
          />
        )}
        {!isFinished ? (
          <button
            onClick={() => void handleRunNextStage()}
            disabled={isRunning || !problemStatement.trim()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running {PROJECT_STAGES[nextStageIndex].label}…
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                {nextStageIndex === 0
                  ? "Start Stage 1 · Problem Statement"
                  : `Advance to ${PROJECT_STAGES[nextStageIndex].label}`}
              </>
            )}
          </button>
        ) : (
          <button
            onClick={handleReset}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Start New Project Run
          </button>
        )}
      </div>
    </section>
  );
}
