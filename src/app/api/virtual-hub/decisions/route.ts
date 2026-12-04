import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id ?? "").trim();
    const status = String(body?.status ?? "").trim();
    if (!id || !status) {
      return NextResponse.json(
        { error: "id and status are required" },
        { status: 400 }
      );
    }

    await db.hubDecision.upsert({
      where: { id },
      create: {
        id,
        channelId: String(body?.channelId ?? "management-exco"),
        title: String(body?.title ?? "CEO Decision"),
        department: String(body?.department ?? "Executive Office"),
        reportedBy: String(body?.reportedBy ?? "May Abbott"),
        summary: String(body?.summary ?? ""),
        recommendation: String(body?.recommendation ?? ""),
        status,
        ceoNote: body?.ceoNote ? String(body.ceoNote) : null,
      },
      update: {
        status,
        ...(body?.ceoNote !== undefined
          ? { ceoNote: String(body.ceoNote) }
          : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, persisted: false });
  }
}
