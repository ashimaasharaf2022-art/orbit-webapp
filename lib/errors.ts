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

    return {
      ok: false,
      error: "Upload failed. Please check the server logs.",
    };
  }
}
