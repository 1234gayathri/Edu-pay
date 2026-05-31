import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "primary" | "brand" | "success" | "warning" | "danger";

const toneRing: Record<Tone, string> = {
  primary: "from-primary/10 to-primary/0 text-primary",
  brand: "from-[color-mix(in_oklch,var(--brand-2)_15%,transparent)] to-transparent text-[var(--brand-2)]",
  success: "from-[color-mix(in_oklch,var(--success)_15%,transparent)] to-transparent text-[var(--success)]",
  warning: "from-[color-mix(in_oklch,var(--warning)_22%,transparent)] to-transparent text-amber-700",
  danger: "from-[color-mix(in_oklch,var(--destructive)_15%,transparent)] to-transparent text-[var(--destructive)]",
};

export function StatCard({
  label, value, delta, positive, tone = "primary", sub, icon: Icon,
}: {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
  tone?: Tone;
  sub?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-soft transition-all hover:shadow-card hover:-translate-y-0.5">
      <div className={cn("absolute -right-10 -top-10 size-36 rounded-full bg-gradient-to-br opacity-60", toneRing[tone])} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight md:text-[28px]">{value}</h3>
          {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
        </div>
        {Icon && (
          <div className={cn("grid size-10 place-items-center rounded-xl bg-gradient-to-br", toneRing[tone])}>
            <Icon className="size-5" />
          </div>
        )}
      </div>
      {delta && (
        <div className="relative mt-4 inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
          {positive ? (
            <ArrowUpRight className="size-3 text-[var(--success)]" />
          ) : (
            <ArrowDownRight className="size-3 text-[var(--destructive)]" />
          )}
          <span className={positive ? "text-[var(--success)]" : "text-[var(--destructive)]"}>{delta}</span>
        </div>
      )}
    </div>
  );
}
