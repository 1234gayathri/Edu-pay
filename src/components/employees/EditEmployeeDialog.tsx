import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { getEmployeeDetailsFn, editEmployeeFn } from "@/lib/api/employee.functions";

export function EditEmployeeDialog({
  open,
  onOpenChange,
  employeeId,
  onEmployeeUpdated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  employeeId: string;
  onEmployeeUpdated?: () => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    position: "",
    department: "",
  });

  useEffect(() => {
    if (open && employeeId) {
      const fetchDetails = async () => {
        setIsFetching(true);
        try {
          const res = await getEmployeeDetailsFn({ data: { employeeId } });
          if (res.success && res.employee) {
            setForm({
              name: res.employee.name || "",
              email: res.employee.email || "",
              phone: res.employee.phone || "",
              position: res.employee.position || "",
              department: res.employee.department || "",
            });
          } else {
            toast.error(res.error || "Failed to load employee details");
            onOpenChange(false);
          }
        } catch (err: any) {
          toast.error(err.message || "Failed to load employee details");
          onOpenChange(false);
        } finally {
          setIsFetching(false);
        }
      };
      fetchDetails();
    }
  }, [open, employeeId, onOpenChange]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email) {
      toast.error("Name and Email are required");
      return;
    }
    setIsLoading(true);
    try {
      const res = await editEmployeeFn({
        data: {
          id: employeeId,
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone || undefined,
          position: form.position || undefined,
          department: form.department || undefined,
        },
      });
      if (res.success) {
        toast.success("Employee updated successfully");
        onOpenChange(false);
        onEmployeeUpdated?.();
      } else {
        toast.error(res.error || "Failed to update employee");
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
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-brand text-white shadow-pop">
              <Pencil className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg">Edit Employee</DialogTitle>
              <DialogDescription>
                Update the employee's details below.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {isFetching ? (
          <div className="flex h-40 flex-col items-center justify-center gap-3">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading details...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Full Name *</label>
              <Input name="name" placeholder="Full Name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Email *</label>
              <Input name="email" type="email" placeholder="Email" value={form.email} onChange={handleChange} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Phone</label>
              <Input name="phone" placeholder="Phone (optional)" value={form.phone} onChange={handleChange} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Position</label>
              <Input name="position" placeholder="Position (optional)" value={form.position} onChange={handleChange} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Department</label>
              <Input name="department" placeholder="Department (optional)" value={form.department} onChange={handleChange} />
            </div>
            <DialogFooter className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">Cancel</Button>
              <Button type="submit" disabled={isLoading} className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70">
                {isLoading ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
