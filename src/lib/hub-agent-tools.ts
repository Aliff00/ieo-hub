import {
  ALL_HUB_ROOMS,
  type CeoInboxItem,
} from "@/components/virtual-hub/hub-data";
import { db } from "@/lib/db";

export interface ToolExecutionContext {
  actorId: string;
  actorName: string;
  defaultDepartment: string;
  defaultChannelId: string;
  createdDecisions: CeoInboxItem[];
  toolActions: string[];
}

export const HUB_TOOL_DECLARATIONS = [
  {
    name: "read_asset_register",
    description:
      "Read the IEO Hub asset register across Ground Floor and Level 1 rooms, including any live database updates/overrides. Use this before answering detailed questions about room assets, owners, or relocated equipment.",
    parameters: {
      type: "OBJECT",
      properties: {
        roomQuery: {
          type: "STRING",
          description:
            "Optional room name or keyword filter (e.g. 'Demo Area 2', 'Pantry', 'Test Lab', 'Open Demo').",
        },
        assetQuery: {
          type: "STRING",
          description:
            "Optional asset name or category filter (e.g. '5G Router', 'Robotic', 'LED', 'Server').",
        },
      },
    },
  },
  {
    name: "update_asset_record",
    description:
      "Update or assign an asset record in the IEO Hub live asset register database (owner, status, quantity, or operational note).",
    parameters: {
      type: "OBJECT",
      properties: {
        roomName: {
          type: "STRING",
          description: "Exact or partial room name (e.g. 'Demo Area 2', 'Pantry Area', 'Test Lab 1').",
        },
        assetName: {
          type: "STRING",
          description: "Name of the asset (e.g. '5G Router', 'Robotic Fleet (X2 / A2 / D1 / C5)').",
        },
        owner: {
          type: "STRING",
          description: "Assigned owner or section (e.g. 'Jia Hui Tan / Digital Experience', 'Roshan Pillai / SO').",
        },
        status: {
          type: "STRING",
          description: "Asset status (e.g. 'Active', 'Relocated', 'Maintenance', 'Audited').",
        },
        qty: {
          type: "STRING",
          description: "Optional updated quantity string.",
        },
        note: {
          type: "STRING",
          description: "Operational note or audit remark.",
        },
      },
      required: ["roomName", "assetName"],
    },
  },
  {
    name: "log_pipeline_item",
    description:
      "Log a new PoC, robotics pilot, or enterprise partner pipeline item into the IEO Hub database.",
    parameters: {
      type: "OBJECT",
      properties: {
        title: {
          type: "STRING",
          description: "Short title of the PoC or partner initiative.",
        },
        partnerName: {
          type: "STRING",
          description: "Partner, startup, or enterprise client name.",
        },
        stage: {
          type: "STRING",
          description: "Pipeline stage (e.g. 'Scoping', 'Sandbox Validation', 'Pilot Ready', 'Commercializing').",
        },
        department: {
          type: "STRING",
          description: "Owning department (e.g. 'AI Sandbox', 'Ventures', 'Digital Experience').",
        },
        summary: {
          type: "STRING",
          description: "Concise 1-2 sentence scope and expected outcome.",
        },
      },
      required: ["title", "partnerName", "summary"],
    },
  },
  {
    name: "post_decision_card",
    description:
      "Post a formal 'Decision Required' action card for the CEO into a department or management chat channel and the CEO Inbox.",
    parameters: {
      type: "OBJECT",
      properties: {
        channelId: {
          type: "STRING",
          description:
            "Target channel ID: 'management-exco', 'dept-ai-sandbox', 'dept-digital-exp', or 'dept-ventures'.",
        },
        title: {
          type: "STRING",
          description: "Clear, concise decision title.",
        },
        department: {
          type: "STRING",
          description: "Department requesting approval.",
        },
        summary: {
          type: "STRING",
          description: "Context and problem/opportunity summary.",
        },
        recommendation: {
          type: "STRING",
          description: "Recommended action for the CEO to approve or revise.",
        },
      },
      required: ["title", "summary", "recommendation"],
    },
  },
];

export async function executeHubToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  if (name === "read_asset_register") {
    const roomQ = String(args.roomQuery ?? "").trim().toLowerCase();
    const assetQ = String(args.assetQuery ?? "").trim().toLowerCase();

    let overrides: {
      roomId: string;
      assetName: string;
      owner: string | null;
      status: string;
      note: string | null;
      qty: string;
      updatedBy: string;
    }[] = [];
    try {
      overrides = await db.hubAssetRecord.findMany();
    } catch {
      // DB offline — continue with static register
    }

    const overrideMap = new Map(
      overrides.map((o) => [`${o.roomId}::${o.assetName.toLowerCase()}`, o])
    );

    const matches = ALL_HUB_ROOMS.filter(
      (r) => !roomQ || r.name.toLowerCase().includes(roomQ) || r.id.toLowerCase().includes(roomQ)
    )
      .slice(0, 8)
      .map((r) => {
        const assets = (r.assets ?? [])
          .filter(
            (a) =>
              !assetQ ||
              a.name.toLowerCase().includes(assetQ) ||
              a.category.toLowerCase().includes(assetQ)
          )
          .map((a) => {
            const ov = overrideMap.get(`${r.id}::${a.name.toLowerCase()}`);
            return {
              name: a.name,
              category: a.category,
              qty: ov?.qty ?? a.qty,
              owner: ov?.owner ?? "Unassigned",
              status: ov?.status ?? "Active",
              note: ov?.note ?? a.note ?? "",
            };
          });
        return {
          roomId: r.id,
          roomName: r.name,
          floor: r.floor,
          assets,
        };
      })
      .filter((r) => !assetQ || r.assets.length > 0);

    ctx.toolActions.push("Read Asset Register");
    return { ok: true, rooms: matches };
  }

  if (name === "update_asset_record") {
    const roomQuery = String(args.roomName ?? "").trim();
    const assetName = String(args.assetName ?? "").trim();
    const matchedRoom =
      ALL_HUB_ROOMS.find(
        (r) =>
          r.name.toLowerCase() === roomQuery.toLowerCase() ||
          r.name.toLowerCase().includes(roomQuery.toLowerCase())
      ) ?? null;

    const roomId =
      matchedRoom?.id ??
      roomQuery.toLowerCase().replace(/[^a-z0-9]+/g, "-") ??
      "custom-room";
    const roomName = matchedRoom?.name ?? roomQuery;
    const owner = args.owner ? String(args.owner).trim() : null;
    const status = args.status ? String(args.status).trim() : "Updated";
    const note = args.note ? String(args.note).trim() : null;
    const qty = args.qty ? String(args.qty).trim() : "1";

    try {
      const record = await db.hubAssetRecord.upsert({
        where: { roomId_assetName: { roomId, assetName } },
        create: {
          roomId,
          roomName,
          assetName,
          qty,
          owner,
          status,
          note,
          updatedBy: ctx.actorName,
        },
        update: {
          roomName,
          ...(args.qty ? { qty } : {}),
          ...(owner !== null ? { owner } : {}),
          status,
          ...(note !== null ? { note } : {}),
          updatedBy: ctx.actorName,
        },
      });
      ctx.toolActions.push(`Updated Asset: ${assetName} (${roomName})`);
      return { ok: true, persisted: true, record };
    } catch {
      ctx.toolActions.push(`Updated Asset (local): ${assetName}`);
      return { ok: true, persisted: false, roomName, assetName, owner, status, note };
    }
  }

  if (name === "log_pipeline_item") {
    const title = String(args.title ?? "Untitled PoC").trim();
    const partnerName = String(args.partnerName ?? "External Partner").trim();
    const stage = String(args.stage ?? "Scoping").trim();
    const department = String(args.department ?? ctx.defaultDepartment).trim();
    const summary = String(args.summary ?? "").trim();

    try {
      const item = await db.hubPipelineItem.create({
        data: {
          title,
          partnerName,
          stage,
          department,
          ownerId: ctx.actorId,
          summary,
        },
      });
      ctx.toolActions.push(`Logged Pipeline: ${title} (${partnerName})`);
      return { ok: true, persisted: true, item };
    } catch {
      ctx.toolActions.push(`Logged Pipeline (local): ${title}`);
      return { ok: true, persisted: false, title, partnerName, stage, department };
    }
  }

  if (name === "post_decision_card") {
    const allowedChannels = new Set([
      "management-exco",
      "dept-ai-sandbox",
      "dept-digital-exp",
      "dept-ventures",
    ]);
    const rawChannel = String(args.channelId ?? ctx.defaultChannelId).trim();
    const channelId = allowedChannels.has(rawChannel)
      ? rawChannel
      : ctx.defaultChannelId;
    const title = String(args.title ?? "CEO Decision Required").trim();
    const department = String(args.department ?? ctx.defaultDepartment).trim();
    const summary = String(args.summary ?? "").trim();
    const recommendation = String(args.recommendation ?? "").trim();
    const id = `dec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const decisionItem: CeoInboxItem = {
      id,
      channelId,
      title,
      department,
      reportedBy: ctx.actorName,
      summary,
      recommendation,
      status: "pending",
      createdAt: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    };

    try {
      await db.hubDecision.create({
        data: {
          id,
          channelId,
          title,
          department,
          reportedBy: ctx.actorName,
          summary,
          recommendation,
          status: "pending",
        },
      });
    } catch {
      // Still surface in UI even if DB is temporarily unreachable
    }

    ctx.createdDecisions.push(decisionItem);
    ctx.toolActions.push(`Posted Decision Card: ${title}`);
    return { ok: true, decision: decisionItem };
  }

  return { ok: false, error: `Unknown tool: ${name}` };
}
