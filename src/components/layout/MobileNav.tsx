import { Link, useRouterState } from "@tanstack/react-router";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  LayoutDashboard, Users, Wallet, Receipt, CreditCard, FileBarChart2,
  SlidersHorizontal, Settings, Bell, LogOut, GraduationCap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const adminItems = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/fees", label: "Fee Structure", icon: Wallet },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/receipts", label: "Receipts", icon: Receipt },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
];

const studentItems = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard },
  { to: "/student/payments", label: "My Payments", icon: CreditCard },
  { to: "/student/receipts", label: "Receipts", icon: Receipt },
  { to: "/student/profile", label: "Profile", icon: Users },
];

const superadminItems = [
  { to: "/superadmin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/superadmin/institutes", label: "Admin Control", icon: Users },
  { to: "/superadmin/fields", label: "Custom Fields", icon: FileBarChart2 },
];

export function MobileNav({ open, onClose, variant }: { open: boolean; onClose: () => void; variant: "admin" | "student" | "superadmin" }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const items = variant === "superadmin" ? superadminItems : variant === "admin" ? adminItems : studentItems;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="left" className="w-72 border-r border-sidebar-border bg-sidebar p-0">
        <SheetHeader className="px-5 pt-6">
          <SheetTitle className="flex items-center gap-2.5 text-left">
            <div className="grid size-9 place-items-center rounded-xl bg-gradient-brand text-white">
              <GraduationCap className="size-5" />
            </div>
            <span>EduPay</span>
          </SheetTitle>
        </SheetHeader>
        <nav className="mt-4 space-y-0.5 px-3">
          {items.map(({ to, label, icon: Icon }) => {
            const active = to === `/${variant}` ? path === to : path.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/70",
                )}
              >
                <Icon className={cn("size-[18px]", active && "text-primary")} />
                {label}
              </Link>
            );
          })}
          <Link to="/login" onClick={onClose} className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground">
            <LogOut className="size-[18px]" /> Logout
          </Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
