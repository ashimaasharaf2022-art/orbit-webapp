export class AppError extends Error {
  constructor(
    message: string,
    public code: "validation" | "forbidden" | "auth" | "notfound" = "validation",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type Res<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const bad = (message: string): never => {
  throw new AppError(message, "validation");
};

export const forbid = (
  message = "You do not have permission to do this.",
): never => {
  throw new AppError(message, "forbidden");
};

export const missing = (message = "Not found."): never => {
  throw new AppError(message, "notfound");
};

/**
 * Runs a service call and converts known application errors into
 * a client-safe response. Unexpected errors are logged on the server
 * with their stack trace to make debugging easier.
 */

/**
 * Prisma raises P2021 (table missing) / P2022 (column missing) when the code is newer than the
 * database, i.e. a migration was not applied. Say so plainly instead of a vague failure.
 */
export function schemaHint(error: unknown): string | null {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  const msg = error instanceof Error ? error.message : "";
  if (code === "P2021" || code === "P2022" || /does not exist in the current database|column .* does not exist|relation .* does not exist/i.test(msg)) {
    return "The database is not up to date with this version of Orbit. Ask an admin to run `npx prisma migrate deploy` and restart the server.";
  }
  return null;
}

export async function guard<T>(
  fn: () => Promise<T>,
): Promise<Res<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, error: error.message };
    }

    // Log the full error on the server, not in the browser response.
    console.error("[orbit] Server action failed:", error);

    if (error instanceof Error) {
      console.error("[orbit] Error message:", error.message);
      if (error.stack) {
        console.error("[orbit] Stack trace:", error.stack);
      }
    }

    const hintMsg = schemaHint(error);
    if (hintMsg) return { ok: false, error: hintMsg };

    return {
      ok: false,
      error: "Something went wrong on the server. Please try again, and contact an admin if it keeps happening.",
    };
  }
}

const STATUS: Record<AppError["code"], number> = { validation: 400, forbidden: 403, auth: 401, notfound: 404 };

/**
 * Converts an error thrown inside an API route into a JSON response with the right status.
 * Application errors keep their message; anything unexpected is logged and replaced with a
 * generic message so database or stack details never reach the browser.
 */
export function apiFail(error: unknown, fallback = "Request failed.") {
  if (error instanceof AppError) {
    return Response.json({ ok: false, error: error.message }, { status: STATUS[error.code] });
  }
  console.error("[orbit] API route failed:", error);
  return Response.json({ ok: false, error: schemaHint(error) ?? fallback }, { status: 500 });
}
