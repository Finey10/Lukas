import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isAdminRequestAuthenticated,
  isUsingDemoAdminPasscode,
  verifyAdminPasscode,
} from "@backend/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await isAdminRequestAuthenticated();
  return NextResponse.json(
    {
      authenticated,
      demoPasscodeHint: isUsingDemoAdminPasscode()
        ? "Demo passcode active (set ADMIN_PASSCODE in environment for production): lukas-admin-2026"
        : null,
    },
    { status: 200 }
  );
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

  const passcode =
    body && typeof body === "object" && !Array.isArray(body)
      ? typeof (body as Record<string, unknown>).passcode === "string"
        ? ((body as Record<string, unknown>).passcode as string)
        : ""
      : "";

  if (!verifyAdminPasscode(passcode)) {
    return NextResponse.json(
      { error: "Incorrect administrator passcode. Please try again." },
      { status: 401 }
    );
  }

  const token = createAdminSessionToken();
  const response = NextResponse.json({ authenticated: true }, { status: 200 });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  response.cookies.delete(ADMIN_SESSION_COOKIE);
  return response;
}
