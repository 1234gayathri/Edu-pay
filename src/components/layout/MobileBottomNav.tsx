import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, CreditCard, Receipt, Users, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileBottomNav({ variant }: { variant: "admin" | "student" | "superadmin" }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const items = variant === "admin"
    ? [
        { to: "/admin", label: "Home", icon: LayoutDashboard },
        { to: "/admin/students", label: "Students", icon: Users },
        { to: "/admin/collect", label: "Collect", icon: CreditCard, primary: true },
        { to: "/admin/receipts", label: "Receipts", icon: Receipt },
        { to: "/admin/fees", label: "Fees", icon: Wallet },
      ]
    : [
        { to: "/student", label: "Home", icon: LayoutDashboard },
        { to: "/student/payments", label: "Payments", icon: CreditCard },
        { to: "/student/receipts", label: "Receipts", icon: Receipt },
        { to: "/student/profile", label: "Profile", icon: Users },
      ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t border-border bg-card/95 px-2 py-2 backdrop-blur-md shadow-pop lg:hidden">
      {items.map(({ to, label, icon: Icon, primary }) => {
        const active = to === `/${variant}` ? path === to : path.startsWith(to);
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-medium",
              active && !primary && "text-primary",
              !active && !primary && "text-muted-foreground",
              primary && "bg-gradient-brand text-white shadow-pop",
            )}
          >
            <Icon className={cn("size-5", primary && "size-5")} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
