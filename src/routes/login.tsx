import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User, Lock, ArrowRight } from "lucide-react";
import { useState } from "react";
import { getCurrentUserFn } from "../lib/api/auth.functions";

export const Route = createFileRoute("/login")({
  beforeLoad: async () => {
    try {
      const session = await getCurrentUserFn();
      if (session.success && session.user) {
        if (session.user.role === "student") {
          throw redirect({ to: "/student" });
        }
        if (session.user.role === "admin") {
          throw redirect({ to: "/admin" });
        }
      }
    } catch (err: any) {
      if (err?.isRedirect) throw err;
    }
  },
  head: () => ({
    meta: [
      { title: "Student Sign In — EduPay" },
      { name: "description", content: "Student login to EduPay Fee Management Suite" },
    ],
  }),
  component: StudentLoginPage,
});

import { toast } from "sonner";
import { loginAdminFn } from "../lib/api/auth.functions";

function StudentLoginPage() {
  const nav = useNavigate();
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !password) {
      toast.error("Please fill in both Student ID and Password fields");
      return;
    }

    setIsLoading(true);
    try {
      const response = await loginAdminFn({
        data: {
          email: studentId,
          password,
          role: "student",
        },
      });

      if (response.success) {
        toast.success("Welcome back!");
        nav({ to: "/student" });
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
      title="Student Sign In"
      subtitle="Access your fee details, payments and receipts."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="studentId">Student ID</Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="studentId"
              type="text"
              placeholder="Enter your Student ID"
              className="h-11 pl-9 rounded-xl"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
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
          {isLoading ? "Signing in..." : "Sign in as Student"}
          {!isLoading && (
            <ArrowRight className="ml-1 size-4 transition-transform group-hover:translate-x-0.5" />
          )}
        </Button>

        <p className="text-center text-[11px] text-muted-foreground">
          By signing in, you agree to our Terms & Privacy Policy.
        </p>
      </form>
    </AuthShell>
  );
}
