import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { AuthShell } from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Building2, Mail, Phone, MapPin, Upload, ArrowRight, Lock } from "lucide-react";
import { useState } from "react";
import { getCurrentUserFn } from "../lib/api/auth.functions";

export const Route = createFileRoute("/register")({
  beforeLoad: async () => {
    try {
      const session = await getCurrentUserFn();
      if (session.success && session.user?.role === "admin") {
        throw redirect({ to: "/admin" });
      }
    } catch (err: any) {
      // Propagate TanStack Router redirect exceptions
      if (err?.isRedirect) throw err;
      // Otherwise ignore - user is not logged in, stay on register page
    }
  },
  head: () => ({ meta: [{ title: "Create your institute — EduPay" }, { name: "description", content: "Register your institute on EduPay" }] }),
  component: RegisterPage,
});

import { toast } from "sonner";
import { registerAdminFn } from "../lib/api/auth.functions";

function RegisterPage() {
  const nav = useNavigate();
  const [logo, setLogo] = useState<string | null>(null);
  
  // Controlled inputs
  const [instituteName, setInstituteName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Logo file size must be less than 2MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instituteName || !email || !password) {
      toast.error("Please fill in all required fields (Institute Name, Email, Password)");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setIsLoading(true);
    try {
      const response = await registerAdminFn({
        data: {
          instituteName,
          email,
          phone: phone || undefined,
          address: address || undefined,
          logoUrl: logo,
          password,
        },
      });

      if (response.success) {
        toast.success(`Successfully registered ${response.institute?.name}! Please sign in.`);
        nav({ to: "/admin/login" });
      } else {
        toast.error(response.error || "Failed to register institute");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your institute"
      subtitle="Set up your fee management workspace in under 2 minutes."
      footer={<>Already have an account? <Link to="/admin/login" className="font-semibold text-primary hover:underline">Admin Sign in</Link> · <Link to="/login" className="font-semibold text-primary hover:underline">Student Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Institute Logo</Label>
          <label className="flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed border-border bg-secondary/50 p-4 transition-colors hover:border-primary/40 hover:bg-accent/40">
            <div className="grid size-14 place-items-center overflow-hidden rounded-xl bg-card">
              {logo ? <img src={logo} alt="logo" className="size-full object-cover" /> : <Upload className="size-5 text-muted-foreground" />}
            </div>
            <div className="text-xs">
              <p className="font-semibold">Click to upload or drag & drop</p>
              <p className="text-muted-foreground">PNG, JPG or SVG · max 2MB</p>
            </div>
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={handleLogoChange}
            />
          </label>
        </div>

        <Field label="Institute Name" icon={Building2}>
          <Input 
            placeholder="Sharda University" 
            className="h-11 pl-9 rounded-xl" 
            required 
            value={instituteName} 
            onChange={(e) => setInstituteName(e.target.value)} 
          />
        </Field>
        
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" icon={Mail}>
            <Input 
              type="email" 
              placeholder="admin@institute.edu" 
              className="h-11 pl-9 rounded-xl" 
              required 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
            />
          </Field>
          
          <Field label="Phone Number" icon={Phone}>
            <Input 
              placeholder="+91 98201 47280" 
              className="h-11 pl-9 rounded-xl" 
              value={phone} 
              onChange={(e) => setPhone(e.target.value)} 
            />
          </Field>
        </div>
        
        <Field label="Address" icon={MapPin}>
          <Textarea 
            placeholder="Street, City, State, PIN" 
            className="min-h-[88px] rounded-xl pl-9 pt-2.5" 
            value={address} 
            onChange={(e) => setAddress(e.target.value)} 
          />
        </Field>
        
        <Field label="Password" icon={Lock}>
          <Input 
            type="password" 
            placeholder="Create a strong password (min. 6 chars)" 
            className="h-11 pl-9 rounded-xl" 
            required 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
          />
        </Field>

        <Button 
          type="submit" 
          disabled={isLoading}
          className="group h-11 w-full bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70"
        >
          {isLoading ? "Creating Institute..." : "Create Institute"}
          {!isLoading && <ArrowRight className="ml-1 size-4 transition-transform group-hover:translate-x-0.5" />}
        </Button>
      </form>
    </AuthShell>
  );
}

function Field({ label, icon: Icon, children }: { label: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="relative">
        <Icon className="absolute left-3 top-3.5 size-4 text-muted-foreground" />
        {children}
      </div>
    </div>
  );
}
