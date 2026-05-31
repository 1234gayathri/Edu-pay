import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, ArrowRight } from "lucide-react";
import { useState } from "react";
import { getCurrentUserFn } from "../../lib/api/auth.functions";

export const Route = createFileRoute("/admin/login")({
  beforeLoad: async () => {
    try {
      const session = await getCurrentUserFn();
      if (session.success && session.user) {
        if (session.user.role === "admin") {
          throw redirect({ to: "/admin" });
        }
        if (session.user.role === "student") {
          throw redirect({ to: "/student" });
        }
      }
    } catch (err: any) {
      if (err?.isRedirect) throw err;
    }
  },
  head: () => ({
    meta: [
      { title: "Admin Sign In — EduPay" },
      { name: "description", content: "Admin login to EduPay Fee Management Suite" },
    ],
  }),
  component: AdminLoginPage,
});

import { toast } from "sonner";
import { loginAdminFn } from "../../lib/api/auth.functions";

function AdminLoginPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Please fill in both Email and Password fields");
      return;
    }

    setIsLoading(true);
    try {
      const response = await loginAdminFn({
        data: {
          email,
          password,
          role: "admin",
        },
      });

      if (response.success) {
        toast.success("Welcome back!");
        nav({ to: "/admin" });
      } else {
        toast.error(response.error || "Failed to sign in");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred during sign in");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title="Admin Sign In"
      subtitle="Sign in to manage your institute's fees in one place."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="you@institute.edu"
              className="h-11 pl-9 rounded-xl"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="h-11 pl-9 rounded-xl"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <Button
          type="submit"
          disabled={isLoading}
          className="group h-11 w-full bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70"
        >
          {isLoading ? "Signing in..." : "Sign in as Admin"}
          {!isLoading && (
            <ArrowRight className="ml-1 size-4 transition-transform group-hover:translate-x-0.5" />
          )}
        </Button>

        <p className="text-center text-[11px] text-muted-foreground">
          By signing in, you agree to our Terms & Privacy Policy.
        </p>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an institute account?{" "}
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Register here
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
