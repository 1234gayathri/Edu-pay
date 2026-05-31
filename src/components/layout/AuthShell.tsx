import { Link } from "@tanstack/react-router";
import { GraduationCap, ShieldCheck, Sparkles, Wallet } from "lucide-react";

export function AuthShell({
  title, subtitle, children, footer,
}: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left: gradient story panel */}
      <div className="relative hidden overflow-hidden bg-gradient-brand p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -left-32 -top-32 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-20 size-[28rem] rounded-full bg-black/20 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-2.5">
          <div className="grid size-10 place-items-center rounded-xl bg-white/15 backdrop-blur">
            <GraduationCap className="size-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">EduPay Suite</span>
        </Link>

        <div className="relative mt-auto">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Universal Fee Management</p>
          <h2 className="mt-3 text-4xl font-bold leading-tight tracking-tight">
            One platform to collect, track and reconcile institute fees.
          </h2>
          <p className="mt-4 max-w-md text-sm text-white/80">
            Built for schools, universities and coaching institutes. Beautiful dashboards,
            instant digital receipts, custom fee structures, and real-time analytics.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { icon: Wallet, label: "₹14.2 Cr+ collected" },
              { icon: ShieldCheck, label: "Bank-grade security" },
              { icon: Sparkles, label: "Premium UX" },
            ].map((f) => (
              <div key={f.label} className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur">
                <f.icon className="size-4" />
                <p className="mt-2 text-[11px] font-medium leading-tight">{f.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex flex-col bg-background">
        <div className="flex items-center justify-between p-6 lg:hidden">
          <Link to="/" className="flex items-center gap-2 font-bold">
            <div className="grid size-9 place-items-center rounded-xl bg-gradient-brand text-white">
              <GraduationCap className="size-5" />
            </div>
            EduPay
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-8 lg:py-12">
          <div className="w-full max-w-md animate-in fade-in-50 slide-in-from-bottom-3 duration-500">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
