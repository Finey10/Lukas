import { NextResponse } from "next/server";
import { parseAccessibilityIssueWithGroq } from "@ai/campusAi";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const text =
    typeof (body as Record<string, unknown>).text === "string"
      ? ((body as Record<string, unknown>).text as string).trim()
      : "";

  if (!text) {
    return NextResponse.json(
      { error: "Please describe the accessibility barrier." },
      { status: 400 }
    );
  }

  const parsed = await parseAccessibilityIssueWithGroq(text);
  return NextResponse.json({ draft: parsed }, { status: 200 });
}
