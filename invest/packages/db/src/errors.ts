import { DrizzleQueryError } from "drizzle-orm/errors";

/**
 * A failed query without the values that were in it. Drizzle puts every parameter in its error message and
 * Postgres quotes the offending row, so the originals would write share counts to the logs.
 */
export class DatabaseError extends Error {
  override readonly name = "DatabaseError";
  constructor(
    /** SQLSTATE, or a connection error code such as ECONNREFUSED. */
    readonly code: string,
    readonly constraint: string | null = null,
  ) {
    super(constraint === null ? `Database error ${code}` : `Database error ${code} (${constraint})`);
  }
}

interface DriverError {
  readonly code: string;
  readonly constraint: string | null;
}

function readDriverError(error: unknown): DriverError | null {
  if (!(error instanceof Error) || !("code" in error) || typeof error.code !== "string") return null;
  const fields = error as { constraint_name?: unknown; constraint?: unknown };
  const constraint = fields.constraint_name ?? fields.constraint;
  return { code: error.code, constraint: typeof constraint === "string" ? constraint : null };
}

/** Runs a query and replaces any database error it throws. Errors from your own code pass through. */
export async function hideValues<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const fromQuery = error instanceof DrizzleQueryError;
    const driver = readDriverError(fromQuery ? error.cause : error);
    if (driver) throw new DatabaseError(driver.code, driver.constraint);
    if (fromQuery) throw new DatabaseError("UNKNOWN");
    throw error;
  }
}
