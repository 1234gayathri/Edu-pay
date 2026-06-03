import { Link } from "@tanstack/react-router";
import { Bell, Search, Plus, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { MobileNav } from "./MobileNav";

import { useRouteContext } from "@tanstack/react-router";

export function Topbar({ variant = "admin", title }: { variant?: "admin" | "student" | "superadmin"; title?: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  
  // Dynamically resolve route context (user and institute data returned by our route guard loaders)
  const routeContext = useRouteContext({ strict: false }) as any;
  const user = routeContext?.user;
  const institute = routeContext?.institute;

  // Deriving display info
  const isStudent = variant === "student" || user?.role === "student";
  const studentName = user?.studentName;
  const studentId = user?.studentId;

  const displayName = isStudent 
    ? (studentName || (user?.email ? user.email.split("@")[0] : "Student"))
    : (user?.email ? user.email.split("@")[0] : "Administrator");
    
  const displaySub = isStudent
    ? (studentId || "Student")
    : (institute?.name || "EduPay Admin");
    
  const initials = isStudent && studentName
    ? studentName.substring(0, 2).toUpperCase()
    : (user?.email ? user.email.substring(0, 2).toUpperCase() : (isStudent ? "ST" : "AD"));

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md md:px-6">
        <button
          onClick={() => setMobileOpen(true)}
          className="grid size-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>

        <div className="flex flex-1 items-center gap-3">
          {title && <h2 className="hidden text-sm font-semibold md:block">{title}</h2>}
          <div className="relative ml-auto hidden md:block md:w-80">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search students, receipts, transactions…"
              className="h-10 w-full rounded-xl border border-border bg-secondary/60 pl-9 pr-3 text-sm outline-none transition-all focus:bg-card focus:ring-4 focus:ring-primary/15"
            />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {variant === "admin" && (
            <Button asChild size="sm" className="hidden bg-gradient-brand text-white shadow-pop hover:opacity-90 sm:inline-flex">
              <Link to="/admin/collect"><Plus className="mr-1.5 size-4" /> Collect Payment</Link>
            </Button>
          )}
          
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card py-1 pl-1 pr-3">
            {variant === "admin" && institute?.logoUrl ? (
              <img 
                src={institute.logoUrl} 
                alt="Logo" 
                className="size-7 rounded-lg object-cover" 
              />
            ) : (
              <div className="grid size-7 place-items-center rounded-lg bg-gradient-brand text-[11px] font-bold text-white uppercase">
                {initials}
              </div>
            )}
            
            <div className="hidden text-right leading-none sm:block">
              <p className="text-xs font-semibold capitalize">{displayName}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                {displaySub}
              </p>
            </div>
          </div>
        </div>
      </header>
      <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} variant={variant} />
    </>
  );
}
