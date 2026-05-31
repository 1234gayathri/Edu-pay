import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { getCurrentUserFn } from "../lib/api/auth.functions";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    // Skip auth guard for the admin login page itself
    if (location.pathname === "/admin/login") {
      return {};
    }

    try {
      const session = await getCurrentUserFn();
      if (!session.success || !session.user || session.user.role !== "admin") {
        throw redirect({ to: "/admin/login" });
      }
      return {
        user: session.user,
        institute: session.institute,
      };
    } catch (err: any) {
      // Propagate TanStack Router redirect exceptions (they have isRedirect property)
      if (err?.isRedirect) throw err;
      throw redirect({ to: "/admin/login" });
    }
  },
  component: () => <Outlet />,
});
