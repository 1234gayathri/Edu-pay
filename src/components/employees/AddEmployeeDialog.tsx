import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { addEmployeeFn } from "@/lib/api/employee.functions";

export function AddEmployeeDialog({
  open,
  onOpenChange,
  instituteId,
  onEmployeeAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  instituteId: string;
  onEmployeeAdded?: () => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    id: "",
    name: "",
    email: "",
    phone: "",
    position: "",
    department: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id || !form.name || !form.email) {
      toast.error("ID, Name and Email are required");
      return;
    }
    setIsLoading(true);
    try {
      const res = await addEmployeeFn({
        data: {
          id: form.id.trim(),
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone || undefined,
          position: form.position || undefined,
          department: form.department || undefined,
          instituteId,
        },
      });
      if (res.success) {
        toast.success("Employee added successfully");
        setForm({ id: "", name: "", email: "", phone: "", position: "", department: "" });
        onOpenChange(false);
        onEmployeeAdded?.();
      } else {
        toast.error(res.error || "Failed to add employee");
      }
    } catch (err: any) {
      toast.error(err.message || "Unexpected error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">Add New Employee</DialogTitle>
          <DialogDescription>
            Fill in the employee details. An ID must be unique within the institute.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input name="id" placeholder="Employee ID" value={form.id} onChange={handleChange} required />
          <Input name="name" placeholder="Full Name" value={form.name} onChange={handleChange} required />
          <Input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} required />
          <Input name="phone" placeholder="Phone (optional)" value={form.phone} onChange={handleChange} />
          <Input name="position" placeholder="Position (optional)" value={form.position} onChange={handleChange} />
          <Input name="department" placeholder="Department (optional)" value={form.department} onChange={handleChange} />
          <DialogFooter className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}
              className="rounded-xl"
            >Cancel</Button>
            <Button type="submit" disabled={isLoading} className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70">
              {isLoading ? "Adding..." : (<><Plus className="mr-1.5 size-4" />Add Employee</>)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
