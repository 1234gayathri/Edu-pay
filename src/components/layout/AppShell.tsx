import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileBottomNav } from "./MobileBottomNav";

export function AppShell({
  variant, title, children,
}: { variant: "admin" | "student" | "superadmin"; title?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar variant={variant} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar variant={variant} title={title} />
        <main className="flex-1 px-4 pb-24 pt-6 md:px-8 lg:pb-10">
          <div className="mx-auto w-full max-w-[1400px] animate-in fade-in-50 slide-in-from-bottom-2 duration-500">
            {children}
          </div>
        </main>
        <MobileBottomNav variant={variant} />
      </div>
    </div>
  );
}
