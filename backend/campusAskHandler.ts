import { NextResponse } from "next/server";
import { generateCampusGroundedAnswer } from "@ai/campusAi";
import { searchCampusFacilities } from "@backend/campusStore";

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
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const question =
    typeof (body as Record<string, unknown>).question === "string"
      ? ((body as Record<string, unknown>).question as string).trim()
      : "";

  if (!question) {
    return NextResponse.json(
      { error: "Please enter or speak a campus question." },
      { status: 400 }
    );
  }

  if (question.length > 400) {
    return NextResponse.json(
      { error: "Question must be under 400 characters." },
      { status: 400 }
    );
  }

  // Ground strictly in structured campus store before calling LLM
  const matchedFacilities = await searchCampusFacilities(question);
  const result = await generateCampusGroundedAnswer(question, matchedFacilities);
  return NextResponse.json(result, { status: 200 });
}
