"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Hash,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Shield,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  AI_STAFF_ROSTER,
  COMMS_CHANNELS,
  type AIStaffMember,
  type CeoInboxItem,
  type ChatChannel,
} from "./hub-data";

export interface CommsMessage {
  role: "user" | "assistant";
  speakerId?: string;
  content: string;
  timestamp?: string;
}

type ChatFilter = "all" | "unread" | "group";

interface ChatListItem {
  id: string;
  title: string;
  subtitle: string;
  isGroup: boolean;
  isManagement: boolean;
  accentColor: string;
  initial: string;
  lastActivityAt: number;
  lastTimeLabel: string;
  preview: string;
  pendingCount: number;
}

interface CommsDrawerProps {
  open: boolean;
  activeChannelId: string;
  onSelectChannelId: (channelId: string) => void;
  onClose: () => void;
  inboxItems: CeoInboxItem[];
  onInboxDecision: (
    item: CeoInboxItem,
    decision: "approved" | "declined" | "revising"
  ) => void;
  onAddDecisions?: (items: CeoInboxItem[]) => void;
}

const CHANNEL_DISPLAY_NAMES: Record<string, string> = {
  "management-exco": "Management · ExCo",
  "ai-sandbox": "AI Sandbox",
  "digital-experience": "Digital Experience",
  "ventures-alliances": "Ventures & Alliances",
};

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
              className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-sky-300"
            >
              {renderInlineBold(heading)}
            </div>
          );
        }

        const bulletMatch = line.match(/^([-*]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          const marker =
            bulletMatch[1] === "-" || bulletMatch[1] === "*"
              ? "•"
              : bulletMatch[1];
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-0.5 shrink-0 font-semibold text-sky-300">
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

function buildInitialThreads(): Record<string, CommsMessage[]> {
  const map: Record<string, CommsMessage[]> = {};
  for (const ch of COMMS_CHANNELS) {
    map[ch.id] = [];
  }
  for (const staff of AI_STAFF_ROSTER) {
    map[`dm-${staff.id}`] = [];
  }
  return map;
}

function buildInitialActivity(): Record<string, number> {
  return {
    "management-exco": 100,
    "ventures-alliances": 95,
    "digital-experience": 90,
    "ai-sandbox": 85,
    "dm-may-abbott": 80,
    "dm-roshan-pillai": 75,
    "dm-jia-hui-tan": 70,
    "dm-aiman-hakim": 65,
  };
}

export function CommsDrawer({
  open,
  activeChannelId,
  onSelectChannelId,
  onClose,
  inboxItems,
  onInboxDecision,
  onAddDecisions,
}: CommsDrawerProps) {
  const [threads, setThreads] =
    useState<Record<string, CommsMessage[]>>(buildInitialThreads);
  const [activityMap, setActivityMap] =
    useState<Record<string, number>>(buildInitialActivity);
  const [unreadMap, setUnreadMap] = useState<Record<string, boolean>>({});
  const [chatFilter, setChatFilter] = useState<ChatFilter>("all");
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [aiMode, setAiMode] = useState<string | null>(null);
  const [aiReason, setAiReason] = useState<string | null>(null);
  const [topicsOpen, setTopicsOpen] = useState(true);
  const [selectedMentions, setSelectedMentions] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const staffById = useMemo(
    () => Object.fromEntries(AI_STAFF_ROSTER.map((s) => [s.id, s])),
    []
  );

  const activeGroupChannel: ChatChannel | null = useMemo(
    () => COMMS_CHANNELS.find((c) => c.id === activeChannelId) ?? null,
    [activeChannelId]
  );

  const activeDmStaff: AIStaffMember | null = useMemo(() => {
    if (!activeChannelId.startsWith("dm-")) return null;
    return staffById[activeChannelId.slice(3)] ?? null;
  }, [activeChannelId, staffById]);

  const activeThread = useMemo(
    () => threads[activeChannelId] ?? [],
    [threads, activeChannelId]
  );

  const channelInboxItems = useMemo(
    () => inboxItems.filter((item) => item.channelId === activeChannelId),
    [inboxItems, activeChannelId]
  );

  const totalPendingCount = useMemo(
    () => inboxItems.filter((item) => item.status === "pending").length,
    [inboxItems]
  );

  const chatListItems = useMemo(() => {
    const items: ChatListItem[] = [];

    for (const ch of COMMS_CHANNELS) {
      const msgs = threads[ch.id] ?? [];
      const lastMsg = msgs[msgs.length - 1];
      const lead = staffById[ch.leadId];
      const preview = (lastMsg?.content ?? ch.description).replace(/\*\*/g, "");

      items.push({
        id: ch.id,
        title: CHANNEL_DISPLAY_NAMES[ch.id] ?? ch.name,
        subtitle: ch.description,
        isGroup: true,
        isManagement: ch.kind === "management",
        accentColor: lead?.accentColor ?? "#0A84FF",
        initial: ch.kind === "management" ? "E" : ch.name.charAt(0).toUpperCase(),
        lastActivityAt: activityMap[ch.id] ?? 0,
        lastTimeLabel: lastMsg?.timestamp ?? "",
        preview,
        pendingCount: 0,
      });
    }

    for (const staff of AI_STAFF_ROSTER) {
      const dmId = `dm-${staff.id}`;
      const msgs = threads[dmId] ?? [];
      const lastMsg = msgs[msgs.length - 1];
      items.push({
        id: dmId,
        title: staff.name,
        subtitle: staff.title,
        isGroup: false,
        isManagement: false,
        accentColor: staff.accentColor,
        initial: staff.name.charAt(0),
        lastActivityAt: activityMap[dmId] ?? 0,
        lastTimeLabel: lastMsg?.timestamp ?? "",
        preview: (
          lastMsg?.content ?? `${staff.title} - ${staff.department}`
        ).replace(/\*\*/g, ""),
        pendingCount: 0,
      });
    }

    return items
      .filter((item) => {
        if (chatFilter === "group") return item.isGroup;
        if (chatFilter === "unread") return Boolean(unreadMap[item.id]);
        return true;
      })
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  }, [threads, inboxItems, activityMap, unreadMap, chatFilter, staffById]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/virtual-hub/state");
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data?.persisted || cancelled) return;
        if (data.threads && typeof data.threads === "object") {
          setThreads((prev) => ({ ...prev, ...data.threads }));
        }
        if (data.unreadMap && typeof data.unreadMap === "object") {
          setUnreadMap((prev) => ({ ...prev, ...data.unreadMap }));
        }
        if (data.activityMap && typeof data.activityMap === "object") {
          setActivityMap((prev) => ({ ...prev, ...data.activityMap }));
        }
      } catch {
        // ignore network errors on mount
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread.length, channelInboxItems.length, isSending, activeChannelId]);

  useEffect(() => {
    setTopicsOpen(activeThread.length <= 1);
    setSelectedMentions([]);
    setCopiedIdx(null);
    setUnreadMap((prev) => {
      if (!prev[activeChannelId]) return prev;
      void fetch("/api/virtual-hub/state", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: activeChannelId, unread: false }),
      }).catch(() => {});
      return { ...prev, [activeChannelId]: false };
    });
  }, [activeChannelId]);

  const touchChannelActivity = (channelId: string) => {
    setActivityMap((prev) => ({ ...prev, [channelId]: Date.now() }));
  };

  const toggleMention = (id: string) => {
    if (id === "all") {
      setSelectedMentions((prev) => (prev.includes("all") ? [] : ["all"]));
      return;
    }
    setSelectedMentions((prev) => {
      const withoutAll = prev.filter((x) => x !== "all");
      return withoutAll.includes(id)
        ? withoutAll.filter((x) => x !== id)
        : [...withoutAll, id];
    });
  };

  const sendMessage = async (
    textToSend: string,
    overrideChannelId?: string
  ) => {
    const targetChannelId = overrideChannelId ?? activeChannelId;
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    const targetGroup =
      COMMS_CHANNELS.find((c) => c.id === targetChannelId) ?? null;
    const targetDm = targetChannelId.startsWith("dm-")
      ? staffById[targetChannelId.slice(3)] ?? null
      : null;

    const current = threads[targetChannelId] ?? [];
    const nextThread: CommsMessage[] = [
      ...current,
      { role: "user", content: trimmed, timestamp: formatTimeNow() },
    ];

    setThreads((prev) => ({ ...prev, [targetChannelId]: nextThread }));
    touchChannelActivity(targetChannelId);
    setTopicsOpen(false);
    setIsSending(true);

    try {
      if (targetGroup) {
        const res = await fetch("/api/virtual-hub/group-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channelId: targetGroup.id,
            mentionIds: selectedMentions,
            messages: nextThread.map(({ role, speakerId, content }) => ({
              role,
              speakerId,
              content,
            })),
          }),
        });
        const data = await res.json();
        if (data?.mode) setAiMode(data.mode);
        setAiReason(data?.fallbackReason ?? null);
        if (Array.isArray(data?.createdDecisions) && data.createdDecisions.length > 0) {
          onAddDecisions?.(data.createdDecisions as CeoInboxItem[]);
        }

        const turns: CommsMessage[] = Array.isArray(data?.responses)
          ? data.responses.map((r: { speakerId: string; text: string }) => ({
              role: "assistant" as const,
              speakerId: r.speakerId,
              content: r.text,
              timestamp: formatTimeNow(),
            }))
          : [
              {
                role: "assistant",
                speakerId: targetGroup.leadId,
                content:
                  "Received, Boss. Let's review this with the team and follow up shortly.",
                timestamp: formatTimeNow(),
              },
            ];

        setThreads((prev) => ({
          ...prev,
          [targetChannelId]: [...nextThread, ...turns],
        }));
        touchChannelActivity(targetChannelId);
      } else if (targetDm) {
        const res = await fetch("/api/virtual-hub/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agentId: targetDm.id,
            messages: nextThread.map(({ role, content }) => ({ role, content })),
          }),
        });
        const data = await res.json();
        if (data?.mode) setAiMode(data.mode);
        setAiReason(data?.fallbackReason ?? null);
        if (Array.isArray(data?.createdDecisions) && data.createdDecisions.length > 0) {
          onAddDecisions?.(data.createdDecisions as CeoInboxItem[]);
        }

        const reply =
          data?.reply ??
          "I had trouble reaching the executive relay. Please try again, Boss.";

        setThreads((prev) => ({
          ...prev,
          [targetChannelId]: [
            ...nextThread,
            {
              role: "assistant",
              speakerId: targetDm.id,
              content: reply,
              timestamp: formatTimeNow(),
            },
          ],
        }));
        touchChannelActivity(targetChannelId);
      }
    } catch {
      setThreads((prev) => ({
        ...prev,
        [targetChannelId]: [
          ...nextThread,
          {
            role: "assistant",
            speakerId: targetGroup?.leadId ?? targetDm?.id ?? "may-abbott",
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

  const handleInlineDecision = (
    item: CeoInboxItem,
    decision: "approved" | "declined" | "revising"
  ) => {
    onInboxDecision(item, decision);
    touchChannelActivity(item.channelId);

    if (decision === "revising") {
      void sendMessage(
        `Team, regarding "${item.title}": let's review the details here before I sign off.`,
        item.channelId
      );
      return;
    }

    const statusLine =
      decision === "approved"
        ? `**CEO Approved:** "${item.title}" — proceed with execution.`
        : `**CEO Declined:** "${item.title}" — hold off on this for now.`;

    setThreads((prev) => ({
      ...prev,
      [item.channelId]: [
        ...(prev[item.channelId] ?? []),
        {
          role: "user",
          content: statusLine,
          timestamp: formatTimeNow(),
        },
      ],
    }));
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft("");
    void sendMessage(text);
  };

  const handleResetActiveThread = () => {
    const initial = buildInitialThreads()[activeChannelId] ?? [];
    setThreads((prev) => ({ ...prev, [activeChannelId]: initial }));
    setTopicsOpen(true);
    void fetch(`/api/virtual-hub/state?channelId=${encodeURIComponent(activeChannelId)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const handleCopy = async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const activeQuickPrompts =
    activeGroupChannel?.quickPrompts ?? activeDmStaff?.quickPrompts ?? [];

  const channelMembers = activeGroupChannel
    ? activeGroupChannel.memberIds
        .map((id) => staffById[id])
        .filter(Boolean)
    : activeDmStaff
    ? [activeDmStaff]
    : [];

  return (
    <div
      aria-hidden={!open}
      className={`fixed right-4 top-4 z-50 origin-top-right overflow-hidden border border-white/15 bg-slate-900/55 backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_24px_60px_rgba(0,0,0,0.6)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open
          ? "pointer-events-auto h-[calc(100vh-2rem)] w-[min(860px,calc(100vw-2rem))] rounded-[26px] opacity-100"
          : "pointer-events-none h-9 w-28 rounded-xl opacity-0"
      }`}
    >
      <div
        className={`flex h-full w-full transition-opacity duration-200 ${
          open ? "opacity-100 delay-100" : "opacity-0"
        }`}
      >
      {/* Left Liquid Glass Sidebar */}
      <div className="flex w-72 shrink-0 flex-col border-r border-white/10 bg-white/[0.04]">
        <div className="border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-semibold tracking-tight text-white">
              Messages
            </span>
          </div>

          {/* Apple Segmented Control */}
          <div className="mt-2.5 grid grid-cols-3 rounded-full border border-white/10 bg-white/[0.06] p-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "unread", label: "Unread" },
                { id: "group", label: "Group" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setChatFilter(tab.id)}
                className={`rounded-full py-1 text-[10px] font-medium transition ${
                  chatFilter === tab.id
                    ? "bg-white/20 text-white shadow-sm"
                    : "text-white/55 hover:text-white/90"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2">
          {chatListItems.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-white/45">
              No conversations here.
            </div>
          ) : (
            chatListItems.map((item) => {
              const active = activeChannelId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectChannelId(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2.5 text-left transition ${
                    active
                      ? "border border-white/20 bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                      : "border border-transparent text-white/75 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <div className="relative shrink-0">
                    {item.isManagement ? (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/35 bg-amber-400/20 text-amber-200 backdrop-blur-md">
                        <Shield className="h-4 w-4" />
                      </div>
                    ) : item.isGroup ? (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-300/30 bg-sky-400/20 text-sky-200 backdrop-blur-md">
                        <Users className="h-4 w-4" />
                      </div>
                    ) : (
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-xs font-semibold text-white shadow-inner"
                        style={{ backgroundColor: `${item.accentColor}cc` }}
                      >
                        {item.initial}
                      </div>
                    )}
                    {item.pendingCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-slate-950 shadow">
                        {item.pendingCount}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold tracking-tight">
                        {item.title}
                      </span>
                      {item.lastTimeLabel && (
                        <span className="shrink-0 text-[10px] text-white/45">
                          {item.lastTimeLabel}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-white/55">
                      {item.preview}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Glass Conversation Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Frosted Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            {activeGroupChannel ? (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white">
                {activeGroupChannel.kind === "management" ? (
                  <Shield className="h-4 w-4 text-amber-300" />
                ) : (
                  <Hash className="h-4 w-4 text-sky-300" />
                )}
              </div>
            ) : activeDmStaff ? (
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 text-sm font-semibold text-white"
                style={{ backgroundColor: `${activeDmStaff.accentColor}cc` }}
              >
                {activeDmStaff.name.charAt(0)}
              </div>
            ) : null}

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white">
                <span className="truncate">
                  {activeGroupChannel
                    ? CHANNEL_DISPLAY_NAMES[activeGroupChannel.id] ??
                      activeGroupChannel.name
                    : activeDmStaff?.name ?? "Chat"}
                </span>
              </div>
              <div className="truncate text-[11px] text-white/55">
                {activeGroupChannel
                  ? activeGroupChannel.description
                  : activeDmStaff
                  ? `${activeDmStaff.title} - ${activeDmStaff.department}`
                  : ""}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {channelMembers.length > 1 && (
              <div className="mr-1 hidden items-center -space-x-1.5 sm:flex">
                {channelMembers.map((m) => (
                  <div
                    key={m.id}
                    title={`${m.name} (${m.title})`}
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-white/25 text-[10px] font-semibold text-white shadow"
                    style={{ backgroundColor: m.accentColor }}
                  >
                    {m.name.charAt(0)}
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={handleResetActiveThread}
              title="Clear conversation"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-white/75 hover:bg-white/15 hover:text-white transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onClose}
              title="Close Messages"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-white/75 hover:bg-white/15 hover:text-white transition"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Message Stream (bottom-anchored like WhatsApp) */}
        <div className="flex flex-1 flex-col overflow-y-auto p-4">
          <div className="mt-auto space-y-3">
          {activeThread.length === 0 && !isSending && (
            <div className="py-8 text-center text-xs text-white/40">
              No messages yet. Start the conversation below.
            </div>
          )}

          {activeThread.map((m, idx) => {
            const speaker = m.speakerId ? staffById[m.speakerId] : null;
            const isUser = m.role === "user";
            return (
              <div
                key={idx}
                className={`group flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                {!isUser && speaker && (
                  <div className="mb-1 flex items-center gap-1.5 px-1">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                      style={{ backgroundColor: speaker.accentColor }}
                    >
                      {speaker.name.charAt(0)}
                    </span>
                    <span className="text-[11px] font-semibold text-white/90">
                      {speaker.name}
                    </span>
                    <span className="text-[10px] text-white/45">
                      {speaker.title}
                    </span>
                    {m.timestamp && (
                      <span className="text-[10px] text-white/35">
                        · {m.timestamp}
                      </span>
                    )}
                  </div>
                )}

                <div
                  className={`relative max-w-[84%] px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? "rounded-[18px] rounded-br-[6px] bg-gradient-to-b from-[#0A84FF] to-[#0066CC] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_18px_rgba(10,132,255,0.3)]"
                      : "rounded-[18px] rounded-bl-[6px] border border-white/12 bg-white/[0.08] text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  }`}
                >
                  <FormattedChatContent content={m.content} />

                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(idx, m.content)}
                      title="Copy message"
                      className="absolute -right-2 -top-2 hidden rounded-full border border-white/20 bg-slate-900/90 p-1 text-white/80 shadow hover:text-white group-hover:block"
                    >
                      {copiedIdx === idx ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>

                {isUser && m.timestamp && (
                  <span className="mt-1 px-1 text-[10px] text-white/45">
                    {m.timestamp}
                  </span>
                )}
              </div>
            );
          })}

          {isSending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-[18px] rounded-bl-[6px] border border-white/12 bg-white/[0.08] px-3.5 py-2 text-xs text-white/70 backdrop-blur-md">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                {activeGroupChannel
                  ? "Leadership team is responding..."
                  : `${activeDmStaff?.name ?? "Staff"} is thinking...`}
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
          </div>
        </div>

        {/* Collapsible Suggested Topics */}
        {activeQuickPrompts.length > 0 && (
          <div className="border-t border-white/10 px-3.5 py-2">
            <button
              type="button"
              onClick={() => setTopicsOpen((v) => !v)}
              className="flex w-full items-center justify-between text-[10px] font-medium uppercase tracking-wider text-white/50 hover:text-white/85 transition"
            >
              <span>Suggested Topics ({activeQuickPrompts.length})</span>
              {topicsOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
            {topicsOpen && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {activeQuickPrompts.map((opt) => (
                  <button
                    key={opt.id}
                    disabled={isSending}
                    onClick={() => void sendMessage(opt.userMessage)}
                    className="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] text-white/85 hover:bg-white/15 disabled:opacity-50 transition"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* @Mention Quick-Pick in Group Channels */}
        {activeGroupChannel && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 bg-white/[0.02] px-3.5 py-1.5">
            <span className="flex items-center gap-1 text-[10px] font-medium text-white/50">
              <Users className="h-3 w-3" /> Address:
            </span>
            {channelMembers.map((m) => {
              const selected = selectedMentions.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMention(m.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition ${
                    selected
                      ? "bg-[#0A84FF] text-white shadow-sm"
                      : "border border-white/10 bg-white/[0.06] text-white/75 hover:bg-white/15"
                  }`}
                >
                  @{m.name.split(" ")[0]}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => toggleMention("all")}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition ${
                selectedMentions.includes("all")
                  ? "bg-amber-400 text-slate-950 font-semibold"
                  : "border border-white/10 bg-white/[0.06] text-white/75 hover:bg-white/15"
              }`}
            >
              @All
            </button>
          </div>
        )}

        {/* Liquid Glass Composer */}
        <form onSubmit={handleSubmit} className="border-t border-white/10 p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/[0.07] p-1.5 pl-3 backdrop-blur-md focus-within:border-white/30 transition">
            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              disabled={isSending}
              placeholder={
                activeGroupChannel
                  ? `Message ${
                      CHANNEL_DISPLAY_NAMES[activeGroupChannel.id] ??
                      activeGroupChannel.name
                    }...`
                  : `Message ${activeDmStaff?.name ?? "staff"}...`
              }
              className="max-h-24 min-h-[30px] flex-1 resize-none bg-transparent py-1 text-xs text-white placeholder:text-white/40 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A84FF] text-white shadow hover:bg-[#1e90ff] disabled:opacity-40 transition"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
      </div>
    </div>
  );
}
