import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Confidence } from "@/lib/types";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export function Button({ variant = "secondary", className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-accent-fg hover:bg-accent/90",
        variant === "secondary" && "border border-line bg-card text-ink hover:bg-paper",
        variant === "ghost" && "text-ink hover:bg-paper",
        variant === "danger" && "text-danger hover:bg-danger-soft",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export const controlClass =
  "h-11 w-full rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm";

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-line bg-paper p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "min-h-11 rounded-md px-3 text-sm font-medium transition-colors duration-150",
            value === option.value ? "bg-field text-onfield" : "text-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({ confidence }: { confidence: Confidence }) {
  const label = confidence === "estimated" ? "Estimated" : confidence === "partial" ? "Partial" : "Detailed";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        confidence === "detailed" && "bg-accent text-accent-fg",
        confidence === "partial" && "bg-warn-soft text-warn",
        confidence === "estimated" && "bg-paper text-muted",
      )}
    >
      {label}
    </span>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">{children}</p>;
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-3xl border border-line bg-card p-4", className)}>{children}</section>;
}
