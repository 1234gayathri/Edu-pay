import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UploadCloud, FileSpreadsheet, FileText, Check, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { bulkUploadStudentsFn } from "@/lib/api/student.functions";

export function BulkUploadDialog({
  open,
  onOpenChange,
  instituteId,
  onUploadSuccess,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  instituteId: string;
  onUploadSuccess?: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      validateAndSetFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndSetFile(files[0]);
    }
  };

  const validateAndSetFile = (selectedFile: File) => {
    const ext = selectedFile.name.split(".").pop()?.toLowerCase();
    if (ext === "xlsx" || ext === "pdf") {
      setFile(selectedFile);
    } else {
      alert("Unsupported file format!\n\nPlease upload a valid Excel (.xlsx) or PDF (.pdf) file.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      alert("Please select a file first");
      return;
    }

    setIsLoading(true);
    try {
      const reader = new FileReader();
      
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          // Extract base64 part of the data URL
          const base64 = result.split(",")[1];
          resolve(base64);
        };
        reader.onerror = (err) => reject(err);
      });
      
      reader.readAsDataURL(file);
      const fileBase64 = await base64Promise;

      const response = await bulkUploadStudentsFn({
        data: {
          fileBase64,
          fileName: file.name,
          instituteId,
        },
      });

      if (response.success) {
        toast.success(`Successfully uploaded roster!`, {
          description: `Imported ${response.count} student accounts.`,
        });
        setFile(null);
        onOpenChange(false);
        onUploadSuccess?.();
      } else {
        alert(`Invalid File Format!\n\n${response.error || "Failed to parse file."}\n\nPlease make sure your document contains the headers: name, email, and password, and conforms to the Excel/PDF structure.`);
      }
    } catch (err: any) {
      console.error(err);
      alert(`Invalid File Format!\n\n${err.message || "An unexpected error occurred during upload."}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden">
        <div className="border-b border-border bg-gradient-to-r from-primary/5 to-[var(--brand-2)]/5 px-6 py-5">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-gradient-brand text-white shadow-pop">
                <UploadCloud className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg">Bulk Upload Students</DialogTitle>
                <DialogDescription>
                  Upload student roster using Excel (.xlsx) or PDF format.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 ${
              isDragOver
                ? "border-primary bg-primary/5"
                : file
                ? "border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/10"
                : "border-border hover:border-primary hover:bg-secondary/10"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".xlsx,.pdf"
              className="hidden"
            />
            {file ? (
              <div className="flex flex-col items-center gap-3">
                <div className="size-12 rounded-xl bg-emerald-500/10 text-emerald-500 grid place-items-center">
                  {file.name.endsWith(".xlsx") ? (
                    <FileSpreadsheet className="size-6" />
                  ) : (
                    <FileText className="size-6" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold truncate max-w-[280px]">{file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB • Ready to upload
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs text-emerald-500 font-medium">
                  <Check className="size-3.5" /> File Selected
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <div className="size-12 rounded-xl bg-primary/10 text-primary grid place-items-center">
                  <UploadCloud className="size-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Drag & drop your file here, or click to browse</p>
                  <p className="text-xs text-muted-foreground">Supports Excel (.xlsx) and PDF (.pdf)</p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 flex gap-2.5 items-start">
            <AlertCircle className="size-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <h4 className="text-xs font-semibold text-amber-600 dark:text-amber-400">Roster Requirements</h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Make sure your document contains the headers: <span className="font-semibold">name</span>, <span className="font-semibold">email</span>, and <span className="font-semibold">password</span>. Other columns like <span className="font-semibold">phone</span>, <span className="font-semibold">parent</span>, <span className="font-semibold">course</span>, <span className="font-semibold">semester</span>, or custom fee fields will be imported automatically.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                setFile(null);
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!file || isLoading}
              className="rounded-xl bg-gradient-brand text-white shadow-pop hover:opacity-90 disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                "Upload & Parse"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
