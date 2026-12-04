import { db } from "@/lib/db";

export interface PersistTurn {
  role: "user" | "assistant";
  speakerId?: string;
  content: string;
}

/**
 * Persist a chat exchange to PostgreSQL when available; fail silently if DB is offline.
 */
export async function persistChannelTurns(
  channelId: string,
  turns: PersistTurn[]
): Promise<void> {
  if (!channelId || turns.length === 0) return;
  try {
    const now = new Date();
    await db.hubMessage.createMany({
      data: turns.map((t, idx) => ({
        channelId,
        role: t.role,
        speakerId: t.speakerId ?? null,
        content: t.content,
        createdAt: new Date(now.getTime() + idx),
      })),
    });

    await db.hubChannelState.upsert({
      where: { channelId },
      create: { channelId, unread: false, lastActivityAt: now },
      update: { unread: false, lastActivityAt: now },
    });
  } catch {
    // DB not reachable yet — keep chat responsive
  }
}
