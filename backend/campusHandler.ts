import { NextResponse } from "next/server";
import {
  listFacilities,
  setFacilityVerification,
  upsertFacility,
} from "@backend/campusStore";
import type { FacilityCategory } from "@backend/types";

const VALID_CATEGORIES = new Set<FacilityCategory>([
  "Academic",
  "Administration",
  "Library",
  "Washroom",
  "Accessibility",
  "Common Area",
  "Other",
]);

export async function GET() {
  const facilities = await listFacilities();
  return NextResponse.json({ facilities }, { status: 200 });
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
  const name = typeof r.name === "string" ? r.name.trim() : "";
  const building = typeof r.building === "string" ? r.building.trim() : "";
  const floor = typeof r.floor === "string" ? r.floor.trim() : "";
  const landmark = typeof r.landmark === "string" ? r.landmark.trim() : "";
  const description =
    typeof r.description === "string" ? r.description.trim() : "";
  const accessibilityInfo =
    typeof r.accessibilityInfo === "string" ? r.accessibilityInfo.trim() : "";
  const rawCategory =
    typeof r.category === "string" ? r.category.trim() : "Other";
  const category: FacilityCategory = VALID_CATEGORIES.has(
    rawCategory as FacilityCategory
  )
    ? (rawCategory as FacilityCategory)
    : "Other";
  const verified = r.verified === true;
  const id = typeof r.id === "string" ? r.id.trim() : undefined;

  if (!name || !building || !floor) {
    return NextResponse.json(
      { error: "Name, building, and floor are required." },
      { status: 400 }
    );
  }

  const facility = await upsertFacility({
    id,
    name,
    category,
    building,
    floor,
    landmark: landmark || "No landmark listed",
    description: description || `${name} in ${building}.`,
    accessibilityInfo:
      accessibilityInfo || "Accessibility details pending verification.",
    verified,
  });

  return NextResponse.json({ facility }, { status: 200 });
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
  if (!id || typeof r.verified !== "boolean") {
    return NextResponse.json(
      { error: "Facility id and boolean verified status are required." },
      { status: 400 }
    );
  }

  const facility = await setFacilityVerification(id, r.verified);
  if (!facility) {
    return NextResponse.json(
      { error: "Campus facility not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ facility }, { status: 200 });
}
