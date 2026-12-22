import { Loader2 } from "lucide-react";

export interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  centered?: boolean;
  fullHeight?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<LoadingSpinnerProps["size"]>, string> = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-9 w-9",
};

export default function LoadingSpinner({
  size = "md",
  label,
  centered = false,
  fullHeight = false,
  className = "",
}: LoadingSpinnerProps) {
  const spinner = (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 text-slate-300 ${className}`}
    >
      <Loader2
        className={`animate-spin text-[#05d686] shrink-0 ${SIZE_CLASSES[size]}`}
        aria-hidden="true"
      />
      {label ? (
        <span className={size === "sm" ? "text-xs" : "text-sm"}>{label}</span>
      ) : (
        <span className="sr-only">Loading...</span>
      )}
    </span>
  );

  if (centered || fullHeight) {
    return (
      <div
        className={`flex w-full items-center justify-center px-4 ${
          fullHeight ? "min-h-[60vh]" : "py-10"
        }`}
      >
        {spinner}
      </div>
    );
  }

  return spinner;
}
