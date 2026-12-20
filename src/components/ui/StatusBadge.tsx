export type StatusBadgeVariant =
  | "neutral"
  | "success"
  | "info"
  | "warning"
  | "danger"
  | "accent";

export interface StatusBadgeProps {
  status: string;
  label?: string;
  variant?: StatusBadgeVariant;
  dot?: boolean;
  size?: "sm" | "md";
  className?: string;
}

const VARIANT_STYLES: Record<StatusBadgeVariant, { container: string; dot: string }> = {
  neutral: {
    container: "bg-slate-500/10 text-slate-300 border-slate-500/25",
    dot: "bg-slate-400",
  },
  success: {
    container: "bg-[#05d686]/12 text-[#05d686] border-[#05d686]/30",
    dot: "bg-[#05d686]",
  },
  accent: {
    container: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  info: {
    container: "bg-sky-500/12 text-sky-300 border-sky-500/30",
    dot: "bg-sky-400",
  },
  warning: {
    container: "bg-amber-500/12 text-amber-300 border-amber-500/30",
    dot: "bg-amber-400",
  },
  danger: {
    container: "bg-rose-500/12 text-rose-300 border-rose-500/30",
    dot: "bg-rose-400",
  },
};

const STATUS_VARIANT_MAP: Record<string, StatusBadgeVariant> = {
  draft: "neutral",
  published: "success",
  closed: "warning",
  archived: "neutral",
  applied: "info",
  screening: "warning",
  interview: "info",
  selected: "accent",
  offered: "success",
  scheduled: "info",
  rescheduled: "warning",
  completed: "success",
  cancelled: "danger",
  issued: "info",
  accepted: "success",
  declined: "danger",
  queued: "neutral",
  sent: "success",
  failed: "danger",
  simulated: "warning",
  pending: "neutral",
  in_progress: "warning",
  admin: "accent",
  hr: "info",
  candidate: "neutral",
};

function formatStatusLabel(status: string): string {
  const trimmed = status.trim();
  if (!trimmed) return "Unknown";
  if (trimmed.toUpperCase() === "HR") return "HR";
  return trimmed
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export default function StatusBadge({
  status,
  label,
  variant,
  dot = true,
  size = "sm",
  className = "",
}: StatusBadgeProps) {
  const normalized = status.trim().toLowerCase().replace(/\s+/g, "_");
  const resolvedVariant: StatusBadgeVariant =
    variant ?? STATUS_VARIANT_MAP[normalized] ?? "neutral";
  const styles = VARIANT_STYLES[resolvedVariant];
  const sizeClasses =
    size === "md" ? "px-3 py-1 text-xs gap-2" : "px-2.5 py-0.5 text-[11px] gap-1.5";

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border whitespace-nowrap ${sizeClasses} ${styles.container} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`}
          aria-hidden="true"
        />
      )}
      <span>{label ?? formatStatusLabel(status)}</span>
    </span>
  );
}
