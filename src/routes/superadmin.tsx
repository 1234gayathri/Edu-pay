import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { getCurrentUserFn } from "../lib/api/auth.functions";

export const Route = createFileRoute("/superadmin")({
  beforeLoad: async ({ location }) => {
    if (location.pathname === "/superadmin/login") return;

    try {
      const session = await getCurrentUserFn();
      if (!session.success || !session.user || session.user.role !== "superadmin") {
        throw redirect({ to: "/superadmin/login" });
      }
      return {
        user: session.user,
      };
    } catch (err: any) {
      if (err?.isRedirect) throw err;
      throw err;
    }
  },
  component: () => <Outlet />,
});
