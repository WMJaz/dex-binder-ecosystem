import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";

// text-base on phones: smaller text makes iOS zoom in when a box is tapped
export function Field({ label, className, error, ...props }) {
  return (
    <Label className={cn("flex min-w-0 flex-col items-stretch gap-1.5", className)}>
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <Input className="h-11 bg-card text-base md:text-sm" aria-invalid={Boolean(error)} {...props} />
      {error && <span className="text-xs font-normal text-destructive">{error}</span>}
    </Label>
  );
}

// The system's own picker: the easiest to use on a phone for long lists
export function Select({ className, children, ...props }) {
  return (
    <select
      className={cn("h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 md:text-sm", className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function SelectField({ label, className, children, ...props }) {
  return (
    <Label className={cn("flex min-w-0 flex-col items-stretch gap-1.5", className)}>
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <Select {...props}>{children}</Select>
    </Label>
  );
}
