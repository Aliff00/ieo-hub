import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

function formatMsgTime(d: Date): string {
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export async function GET() {
  try {
    const [messages, channelStates, decisions] = await Promise.all([
      db.hubMessage.findMany({ orderBy: { createdAt: "asc" } }),
      db.hubChannelState.findMany(),
      db.hubDecision.findMany({ orderBy: { createdAt: "desc" } }),
    ]);

    const threads: Record<
      string,
      { role: "user" | "assistant"; speakerId?: string; content: string; timestamp: string }[]
    > = {};

    for (const msg of messages) {
      if (!threads[msg.channelId]) threads[msg.channelId] = [];
      threads[msg.channelId].push({
        role: msg.role === "user" ? "user" : "assistant",
        speakerId: msg.speakerId ?? undefined,
        content: msg.content,
        timestamp: formatMsgTime(msg.createdAt),
      });
    }

    const unreadMap: Record<string, boolean> = {};
    const activityMap: Record<string, number> = {};
    for (const st of channelStates) {
      unreadMap[st.channelId] = st.unread;
      activityMap[st.channelId] = st.lastActivityAt.getTime();
    }

    return NextResponse.json({
      persisted: true,
      threads,
      unreadMap,
      activityMap,
      decisions,
    });
  } catch {
    return NextResponse.json({
      persisted: false,
      threads: {},
      unreadMap: {},
      activityMap: {},
      decisions: [],
    });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const channelId = String(body?.channelId ?? "").trim();
    const unread = Boolean(body?.unread);
    if (!channelId) {
      return NextResponse.json({ error: "channelId required" }, { status: 400 });
    }

    await db.hubChannelState.upsert({
      where: { channelId },
      create: { channelId, unread },
      update: { unread },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, persisted: false });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const channelId = req.nextUrl.searchParams.get("channelId")?.trim();
    if (!channelId) {
      return NextResponse.json({ error: "channelId required" }, { status: 400 });
    }

    await db.hubMessage.deleteMany({ where: { channelId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, persisted: false });
  }
}
