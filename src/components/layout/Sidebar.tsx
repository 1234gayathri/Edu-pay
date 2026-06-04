import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, Wallet, Receipt, CreditCard, FileBarChart2,
  SlidersHorizontal, Settings, Bell, LogOut, GraduationCap, ChevronLeft, Building, Briefcase
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

type Item = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string };

const adminItems: Item[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/employees", label: "Employees", icon: Briefcase },
  { to: "/admin/fees", label: "Fee Structure", icon: Wallet },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/hostel-fees", label: "Hostel Fees", icon: Building },
  { to: "/admin/receipts", label: "Receipts", icon: Receipt },
  { to: "/admin/settings", label: "Institute Settings", icon: Settings },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
];

const studentItems: Item[] = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard },
  { to: "/student/payments", label: "My Payments", icon: CreditCard },
  { to: "/student/receipts", label: "Receipts", icon: Receipt },
  { to: "/student/profile", label: "Profile", icon: Users },
];

const superadminItems: Item[] = [
  { to: "/superadmin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/superadmin/institutes", label: "Admin Control", icon: Users },
  { to: "/superadmin/fields", label: "Custom Fields", icon: FileBarChart2 },
];

import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { logoutFn } from "../../lib/api/auth.functions";

export function Sidebar({ variant = "admin" }: { variant?: "admin" | "student" | "superadmin" }) {
  const items = variant === "superadmin" ? superadminItems : variant === "admin" ? adminItems : studentItems;
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logoutFn();
      toast.success("Logged out successfully");
      navigate({ to: variant === "superadmin" ? "/superadmin/login" : variant === "admin" ? "/admin/login" : "/login" });
    } catch (error) {
      toast.error("Failed to log out");
    }
  };

  const isActive = (to: string) =>
    to === `/${variant}` ? path === to : path.startsWith(to);

  return (
    <aside
      className={cn(
        "hidden lg:flex sticky top-0 h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-300",
        collapsed ? "w-[78px]" : "w-64",
      )}
    >
      <div className="flex h-16 items-center gap-3 px-5">
        <Link to="/admin" className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-gradient-brand text-white shadow-pop">
            <GraduationCap className="size-5" />
          </div>
          {!collapsed && (
            <div className="leading-none">
              <p className="text-sm font-bold tracking-tight">EduPay</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">Fee Suite</p>
            </div>
          )}
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-2">
        {items.map(({ to, label, icon: Icon, badge }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gradient-brand" />
              )}
              <Icon className={cn("size-[18px] shrink-0", active && "text-primary")} />
              {!collapsed && <span className="truncate">{label}</span>}
              {!collapsed && badge && (
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3">
        {!collapsed && variant === "admin" && (
          <div className="mb-3 rounded-2xl bg-gradient-brand p-4 text-white shadow-pop">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">Enterprise Plan</p>
            <p className="mt-1 text-sm font-semibold">Premium Suite</p>
            <p className="mt-1 text-[11px] text-white/80">75% of monthly limit used</p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-white/20">
              <div className="h-full w-3/4 rounded-full bg-white" />
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent"
        >
          <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed && "Collapse"}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          <LogOut className="size-[18px]" />
          {!collapsed && "Logout"}
        </button>
      </div>
    </aside>
  );
}
