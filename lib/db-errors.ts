/**
 * Postgres error classification for Prisma 7 + @prisma/adapter-pg. The real SQLSTATE lives
 * under meta.driverAdapterError.cause, the same place lib/booking/service.ts reads it from.
 */
type PrismaLikeError = {
  code?: unknown;
  meta?: { driverAdapterError?: { cause?: { code?: unknown; originalCode?: unknown } } };
};

function postgresCode(error: unknown): string | null {
  const cause = (error as PrismaLikeError | null)?.meta?.driverAdapterError?.cause;
  const code = cause?.originalCode ?? cause?.code;
  return typeof code === "string" ? code : null;
}

/** A UNIQUE constraint was violated (Prisma P2002 / SQLSTATE 23505). */
export function isUniqueViolation(error: unknown): boolean {
  return (error as PrismaLikeError | null)?.code === "P2002" || postgresCode(error) === "23505";
}

/** A row that was expected to exist was not found (Prisma P2025). */
export function isRecordNotFound(error: unknown): boolean {
  return (error as PrismaLikeError | null)?.code === "P2025";
}

/** A foreign key pointed at a row that does not exist (Prisma P2003 / SQLSTATE 23503). */
export function isForeignKeyViolation(error: unknown): boolean {
  return (error as PrismaLikeError | null)?.code === "P2003" || postgresCode(error) === "23503";
}
