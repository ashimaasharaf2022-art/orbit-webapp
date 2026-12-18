import { NextResponse } from "next/server";

/** Keep authentication/permission errors distinct from unexpected server failures. */
export function apiErrorResponse(error: unknown, scope: string, fallback: string) {
  const message = error instanceof Error ? error.message : "";

  if (
    message === "Please sign in again." ||
    message === "Please change your temporary password first."
  ) {
    return NextResponse.json({ message }, { status: 401 });
  }

  if (
    message.toLowerCase().includes("permission") ||
    message.includes("Only an Owner") ||
    message.includes("Only an admin") ||
    message.includes("Employees cannot")
  ) {
    return NextResponse.json({ message }, { status: 403 });
  }

  console.error(`${scope} failed:`, error);
  return NextResponse.json({ message: fallback }, { status: 500 });
}
