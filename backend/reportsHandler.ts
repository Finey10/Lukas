import { NextResponse } from "next/server";
import {
  createAccessibilityReport,
  listReports,
  updateReportStatus,
} from "@backend/campusStore";
import type { IssueCategory, ReportStatus } from "@backend/types";

const VALID_STATUSES = new Set<ReportStatus>([
  "Pending",
  "Acknowledged",
  "In Progress",
  "Resolved",
]);

const VALID_CATEGORIES = new Set<IssueCategory>([
  "Blocked Ramp",
  "Broken Lift",
  "Obstructed Tactile Paving",
  "Inaccessible Entrance",
  "Unavailable Accessible Washroom",
  "Other Barrier",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const filter =
    statusParam && VALID_STATUSES.has(statusParam as ReportStatus)
      ? (statusParam as ReportStatus)
      : undefined;

  const reports = await listReports(filter);
  return NextResponse.json({ reports }, { status: 200 });
}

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

  const r = body as Record<string, unknown>;
  const location = typeof r.location === "string" ? r.location.trim() : "";
  const description =
    typeof r.description === "string" ? r.description.trim() : "";
  const rawCategory =
    typeof r.category === "string" ? r.category.trim() : "Other Barrier";
  const category: IssueCategory = VALID_CATEGORIES.has(
    rawCategory as IssueCategory
  )
    ? (rawCategory as IssueCategory)
    : "Other Barrier";

  if (!location || !description) {
    return NextResponse.json(
      { error: "Location and description are required to submit a report." },
      { status: 400 }
    );
  }

  let imageDataUrl: string | undefined;
  if (typeof r.imageDataUrl === "string" && r.imageDataUrl.startsWith("data:image/")) {
    if (r.imageDataUrl.length <= 2 * 1024 * 1024) {
      imageDataUrl = r.imageDataUrl;
    }
  }

  const report = await createAccessibilityReport({
    location,
    category,
    description,
    imageDataUrl,
  });

  return NextResponse.json({ report }, { status: 201 });
}

export async function PATCH(request: Request) {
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

  const r = body as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  const rawStatus = typeof r.status === "string" ? r.status.trim() : "";
  const adminNote =
    typeof r.adminNote === "string" ? r.adminNote.trim() : undefined;

  if (!id || !VALID_STATUSES.has(rawStatus as ReportStatus)) {
    return NextResponse.json(
      { error: "Valid report id and status are required." },
      { status: 400 }
    );
  }

  const report = await updateReportStatus(
    id,
    rawStatus as ReportStatus,
    adminNote
  );
  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  return NextResponse.json({ report }, { status: 200 });
}
