import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  paid: "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
  Completed: "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
  pending: "bg-[color-mix(in_oklch,var(--warning)_25%,transparent)] text-amber-700",
  Pending: "bg-[color-mix(in_oklch,var(--warning)_25%,transparent)] text-amber-700",
  partial: "bg-accent text-accent-foreground",
  overdue: "bg-[color-mix(in_oklch,var(--destructive)_15%,transparent)] text-[var(--destructive)]",
  Failed: "bg-[color-mix(in_oklch,var(--destructive)_15%,transparent)] text-[var(--destructive)]",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = styles[status] || "bg-secondary text-secondary-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize", cls)}>
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
