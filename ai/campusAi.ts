import Groq from "groq-sdk";
import { GroqServiceError } from "@ai/groq";
import type {
  CampusAskResponse,
  CampusFacility,
  IssueCategory,
  NoticeConfidence,
  NoticeFollowUpResponse,
  ParsedIssueDraft,
  StructuredNotice,
} from "@backend/types";

const GROQ_TIMEOUT_MS = 25_000;

function getGroqClient(): { client: Groq; model: string } {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || apiKey === "your_groq_api_key") {
    throw new GroqServiceError(
      "Server configuration error: GROQ_API_KEY is missing or not configured.",
      "MISSING_API_KEY",
      503
    );
  }

  const model = process.env.GROQ_MODEL?.trim();
  if (!model) {
    throw new GroqServiceError(
      "Server configuration error: GROQ_MODEL is not configured.",
      "MISSING_MODEL",
      503
    );
  }

  return {
    client: new Groq({ apiKey, timeout: GROQ_TIMEOUT_MS, maxRetries: 1 }),
    model,
  };
}

function stripFences(raw: string): string {
  const trimmed = raw.trim();
  const m = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return m ? m[1].trim() : trimmed;
}

function formatDeterministicCampusAnswer(
  primary: CampusFacility,
  allMatches: CampusFacility[]
): string {
  if (!primary.verified) {
    return `The campus directory has an unverified entry for ${primary.name} in ${primary.building}, ${primary.floor}, near ${primary.landmark}. Because this record has not been verified by an administrator yet, please confirm with campus staff before relying on it.`;
  }

  const verifiedText = primary.lastVerifiedDate
    ? ` (verified on ${primary.lastVerifiedDate})`
    : "";
  const base = `According to the verified campus directory${verifiedText}, ${primary.name} is located in ${primary.building}, ${primary.floor}, ${primary.landmark}. ${primary.accessibilityInfo}`;
  if (allMatches.length > 1) {
    const second = allMatches[1];
    return `${base} Related entry: ${second.name} in ${second.building}, ${second.floor}.`;
  }
  return base;
}

export async function generateCampusGroundedAnswer(
  question: string,
  matchedFacilities: CampusFacility[]
): Promise<CampusAskResponse> {
  // Never allow the LLM to invent campus locations if the database returned no match
  if (matchedFacilities.length === 0) {
    return {
      answer: "I don't have verified information about that location yet.",
      found: false,
      verified: false,
      sourceLabel: "Campus Directory (No verified match)",
      matchedFacilities: [],
    };
  }

  const primary = matchedFacilities[0];
  const anyVerified = matchedFacilities.some((f) => f.verified);
  const sourceLabel = primary.verified
    ? `Verified Campus Directory${
        primary.lastVerifiedDate ? ` · Verified ${primary.lastVerifiedDate}` : ""
      }`
    : "Unverified Campus Directory Entry (Admin confirmation pending)";

  try {
    const { client, model } = getGroqClient();
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.1,
      max_completion_tokens: 260,
      messages: [
        {
          role: "system",
          content: [
            "You are Lukas, an accessible campus companion for blind and low-vision college students.",
            "Answer the student's question using ONLY the verified campus directory records provided below.",
            "STRICT RULES:",
            "1. NEVER invent building names, floor numbers, landmarks, lifts, ramps, or washrooms that are not explicitly in the records.",
            "2. Explicitly state the source ('According to the campus directory...') and whether the record is verified or unverified.",
            "3. If a record is marked verified=false, warn the user that the facility is not yet verified by an administrator and do not guarantee it is available.",
            "4. Never guarantee a walking path is safe.",
            "5. Keep the answer concise (2 to 3 plain spoken sentences, no markdown or emojis).",
          ].join(" "),
        },
        {
          role: "user",
          content: `Student question: "${question}"\n\nRetrieved Campus Directory Records:\n${JSON.stringify(
            matchedFacilities,
            null,
            2
          )}`,
        },
      ],
    });

    const text = completion.choices?.[0]?.message?.content?.trim();
    return {
      answer: text || formatDeterministicCampusAnswer(primary, matchedFacilities),
      found: true,
      verified: anyVerified,
      sourceLabel,
      matchedFacilities,
    };
  } catch {
    return {
      answer: formatDeterministicCampusAnswer(primary, matchedFacilities),
      found: true,
      verified: anyVerified,
      sourceLabel,
      matchedFacilities,
    };
  }
}

function normalizeConfidence(val: unknown): NoticeConfidence {
  if (val === "high" || val === "medium" || val === "low") return val;
  return "medium";
}

function optString(val: unknown): string | null {
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : null;
}

export async function extractStructuredNoticeWithGroq(
  imageDataUrl: string
): Promise<StructuredNotice> {
  const { client, model } = getGroqClient();

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.1,
    max_completion_tokens: 800,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: [
          "You are Lukas, a blind-first Smart Campus Notice Reader.",
          "Extract structured details from a photo of a college notice, circular, timetable, or announcement.",
          "CRITICAL RULES:",
          "1. Extract ONLY text and details that are actually legible in the image.",
          "2. NEVER invent missing dates, times, venues, deadlines, phone numbers, emails, or instructions. Use null for any field not clearly present.",
          "3. If the image is blurry, dark, cropped, or contains no readable notice text, set confidence to 'low', explain the issue in 'uncertaintyNote', and state clearly in 'spokenSummary' that the notice cannot be read reliably.",
          "4. Keep 'spokenSummary' natural, concise (2 to 4 plain spoken sentences), with no markdown or emojis.",
          'Respond ONLY with JSON matching this schema: { "title": string|null, "eventDescription": string|null, "date": string|null, "time": string|null, "venue": string|null, "registrationDeadline": string|null, "contactInfo": string|null, "importantInstructions": string[], "rawText": string, "spokenSummary": string, "confidence": "high"|"medium"|"low", "uncertaintyNote": string|null }',
        ].join(" "),
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract the structured notice fields and create a spoken summary from this campus notice image.",
          },
          {
            type: "image_url",
            image_url: { url: imageDataUrl },
          },
        ],
      },
    ],
  });

  const content = completion.choices?.[0]?.message?.content;
  if (!content) {
    throw new GroqServiceError(
      "Unable to extract notice information from this image.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripFences(content)) as Record<string, unknown>;
  } catch {
    throw new GroqServiceError(
      "Notice reader returned an unreadable response. Please capture another image.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  const instructions = Array.isArray(parsed.importantInstructions)
    ? parsed.importantInstructions
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim())
        .filter(Boolean)
    : [];

  const spokenSummary =
    optString(parsed.spokenSummary) ??
    "I extracted what text I could see, though some details may be missing. Please review the notice fields.";

  return {
    title: optString(parsed.title),
    eventDescription: optString(parsed.eventDescription),
    date: optString(parsed.date),
    time: optString(parsed.time),
    venue: optString(parsed.venue),
    registrationDeadline: optString(parsed.registrationDeadline),
    contactInfo: optString(parsed.contactInfo),
    importantInstructions: instructions,
    rawText: optString(parsed.rawText) ?? "",
    spokenSummary,
    confidence: normalizeConfidence(parsed.confidence),
    uncertaintyNote: optString(parsed.uncertaintyNote),
  };
}

export async function answerNoticeFollowUpWithGroq(
  question: string,
  notice: StructuredNotice
): Promise<NoticeFollowUpResponse> {
  const { client, model } = getGroqClient();

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.1,
    max_completion_tokens: 300,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: [
          "You are Lukas answering a student's follow-up question about a scanned campus notice.",
          "Answer using ONLY the provided extracted notice JSON.",
          "If the requested detail (like registration deadline, time, or contact info) is null or absent from the notice, state clearly that the scanned notice does not specify it. Never guess or invent information.",
          "Keep 'answer' plain, concise spoken English (1 to 3 sentences, no markdown).",
          'Respond ONLY with JSON: { "answer": string, "confidence": "high"|"medium"|"low", "uncertaintyNote": string|null }',
        ].join(" "),
      },
      {
        role: "user",
        content: `Follow-up question: "${question}"\n\nExtracted Notice Context:\n${JSON.stringify(
          notice,
          null,
          2
        )}`,
      },
    ],
  });

  const content = completion.choices?.[0]?.message?.content;
  if (!content) {
    throw new GroqServiceError(
      "Unable to answer the notice question right now.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripFences(content)) as Record<string, unknown>;
  } catch {
    throw new GroqServiceError(
      "Received an invalid follow-up response format.",
      "INVALID_AI_RESPONSE",
      502
    );
  }

  return {
    answer:
      optString(parsed.answer) ??
      "I could not find that detail in the scanned notice.",
    confidence: normalizeConfidence(parsed.confidence),
    uncertaintyNote: optString(parsed.uncertaintyNote),
  };
}

const VALID_ISSUE_CATEGORIES = new Set<IssueCategory>([
  "Blocked Ramp",
  "Broken Lift",
  "Obstructed Tactile Paving",
  "Inaccessible Entrance",
  "Unavailable Accessible Washroom",
  "Other Barrier",
]);

function heuristicParseIssue(rawText: string): ParsedIssueDraft {
  const lower = rawText.toLowerCase();
  let category: IssueCategory = "Other Barrier";
  if (lower.includes("ramp")) category = "Blocked Ramp";
  else if (lower.includes("lift") || lower.includes("elevator"))
    category = "Broken Lift";
  else if (lower.includes("tactile") || lower.includes("paving"))
    category = "Obstructed Tactile Paving";
  else if (lower.includes("washroom") || lower.includes("toilet") || lower.includes("restroom"))
    category = "Unavailable Accessible Washroom";
  else if (lower.includes("entrance") || lower.includes("door") || lower.includes("gate"))
    category = "Inaccessible Entrance";

  const locMatch =
    /\b(?:near|at|in|by|outside|inside|beside|opposite)\s+(?:the\s+)?([a-z0-9\s-]{3,50}?)(?:\s+(?:is|are|was|has|seems)|[.,!?]|$)/i.exec(
      rawText
    );
  const location = locMatch ? locMatch[1].trim() : "";

  return {
    category,
    location,
    description: rawText.trim(),
    needsLocation: location.length === 0,
    confidenceNote:
      location.length === 0
        ? "Please specify where on campus this barrier is located before confirming."
        : null,
  };
}

export async function parseAccessibilityIssueWithGroq(
  rawText: string
): Promise<ParsedIssueDraft> {
  try {
    const { client, model } = getGroqClient();
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.1,
      max_completion_tokens: 260,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: [
            "You categorize campus accessibility barrier reports from blind/low-vision students.",
            'Allowed category values: "Blocked Ramp", "Broken Lift", "Obstructed Tactile Paving", "Inaccessible Entrance", "Unavailable Accessible Washroom", "Other Barrier".',
            "Extract the campus location ONLY if explicitly mentioned by the user; if missing or vague, set location to '' and needsLocation to true.",
            "Do not invent a location or severity.",
            'Respond ONLY with JSON: { "category": string, "location": string, "description": string, "needsLocation": boolean, "confidenceNote": string|null }',
          ].join(" "),
        },
        {
          role: "user",
          content: `Student report text: "${rawText}"`,
        },
      ],
    });

    const content = completion.choices?.[0]?.message?.content;
    if (!content) return heuristicParseIssue(rawText);
    const parsed = JSON.parse(stripFences(content)) as Record<string, unknown>;
    const rawCat = typeof parsed.category === "string" ? parsed.category.trim() : "";
    const category: IssueCategory = VALID_ISSUE_CATEGORIES.has(
      rawCat as IssueCategory
    )
      ? (rawCat as IssueCategory)
      : "Other Barrier";
    const location =
      typeof parsed.location === "string" ? parsed.location.trim() : "";
    const description =
      typeof parsed.description === "string" && parsed.description.trim()
        ? parsed.description.trim()
        : rawText.trim();
    const needsLocation =
      typeof parsed.needsLocation === "boolean"
        ? parsed.needsLocation || location.length === 0
        : location.length === 0;

    return {
      category,
      location,
      description,
      needsLocation,
      confidenceNote: optString(parsed.confidenceNote),
    };
  } catch {
    return heuristicParseIssue(rawText);
  }
}
