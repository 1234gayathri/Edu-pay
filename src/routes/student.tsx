import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { getCurrentUserFn } from "../lib/api/auth.functions";

export const Route = createFileRoute("/student")({
  beforeLoad: async () => {
    try {
      const session = await getCurrentUserFn();
      if (!session.success || !session.user || session.user.role !== "student") {
        throw redirect({ to: "/login" });
      }
      return {
        user: session.user,
        institute: session.institute,
      };
    } catch (err: any) {
      if (err?.isRedirect) throw err;
      throw redirect({ to: "/login" });
    }
  },
  component: () => <Outlet />,
});
