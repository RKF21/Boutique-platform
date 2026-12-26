import type { BookingStatus } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL } from "@/lib/booking/status";

const VARIANT: Record<BookingStatus, { variant: "default" | "secondary" | "outline" | "destructive"; className?: string }> = {
  PENDING: { variant: "outline", className: "border-[color:var(--bronze)] text-[color:var(--bronze)]" },
  CONFIRMED: { variant: "default" },
  CHECKED_IN: { variant: "secondary" },
  COMPLETED: { variant: "outline" },
  CANCELLED: { variant: "destructive" },
};

/** One badge for every status, on every surface (guest trips and the operator table). */
export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const style = VARIANT[status];
  return (
    <Badge variant={style.variant} className={`${style.className ?? ""} ${className ?? ""}`.trim()}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
