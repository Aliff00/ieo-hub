import { NextRequest, NextResponse } from "next/server";
import { AI_STAFF_ROSTER } from "@/components/virtual-hub/hub-data";
import { callGeminiWithRetry } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const staffId: string = body?.staffId ?? "roshan-pillai";
    const topic: string =
      body?.topic ?? "Review current Ground Floor assets and digital-first improvements";

    const lead =
      AI_STAFF_ROSTER.find((s) => s.id === staffId) ?? AI_STAFF_ROSTER[1];
    const may = AI_STAFF_ROSTER[0];

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const prompt = `Simulate a short, realistic 3-message internal work chat between May Abbott (Head of IEO) and ${lead.name} (${lead.title}, ${lead.department}) about: "${topic}".
Return ONLY valid JSON with this exact shape:
{
  "messages": [
    { "fromId": "${lead.id}", "fromName": "${lead.name}", "toName": "May Abbott", "text": "..." },
    { "fromId": "may-abbott", "fromName": "May Abbott", "toName": "${lead.name}", "text": "..." },
    { "fromId": "${lead.id}", "fromName": "${lead.name}", "toName": "May Abbott", "text": "..." }
  ],
  "escalateToCeo": {
    "title": "Short executive approval title",
    "summary": "1-2 sentence summary of the issue or proposal",
    "recommendation": "1 sentence clear recommendation for the CEO to approve or decline"
  }
}`;

      const geminiResult = await callGeminiWithRetry(geminiKey, {
        systemInstruction: {
          parts: [
            {
              text: `You coordinate internal discussions at IEO Hub. ${may.systemPrompt} ${lead.systemPrompt}`,
            },
          ],
        },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.75,
          maxOutputTokens: 700,
          responseMimeType: "application/json",
        },
      });

      if (geminiResult.ok) {
        try {
          const parsed = JSON.parse(geminiResult.text);
          return NextResponse.json({ ...parsed, mode: "gemini" });
        } catch {
          // fall through to fallback
        }
      }
    }

    return NextResponse.json({
      messages: [
        {
          fromId: lead.id,
          fromName: lead.name,
          toName: "May Abbott",
          text: `May, I just reviewed "${topic}" for ${lead.department}. We have a clear action item that needs the Boss's sign-off.`,
        },
        {
          fromId: "may-abbott",
          fromName: "May Abbott",
          toName: lead.name,
          text: `Got it, ${lead.name}. Keep it concise—I'll package the recommendation and drop it into the Boss's CEO Inbox now.`,
        },
      ],
      escalateToCeo: {
        title: `${lead.department}: ${topic}`,
        summary: `${lead.name} and May Abbott reviewed "${topic}" and prepared an action item for CEO review.`,
        recommendation: `Approve ${lead.name} to proceed with the proposed ${lead.department} update.`,
      },
      mode: "simulation",
    });
  } catch (error) {
    console.error("Team sync error:", error);
    return NextResponse.json(
      { error: "Failed to run team sync" },
      { status: 500 }
    );
  }
}
