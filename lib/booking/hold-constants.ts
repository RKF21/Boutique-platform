/**
 * Hold policy numbers, split out so client components can show them without importing
 * the Prisma runtime that lib/booking/hold.ts needs. One definition, two importers.
 */
export const HOLD_MINUTES = 15;

/** Stops one account from squatting on inventory by opening many holds. */
export const MAX_ACTIVE_HOLDS_PER_USER = 3;
