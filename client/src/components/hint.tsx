import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface HintProps {
  label: string;
  side?: "top" | "bottom";
  children: ReactNode;
  className?: string;
}

export function Hint({ label, side = "bottom", children, className }: HintProps) {
  return (
    <span className={cn("relative inline-flex group/hint", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text)] shadow-sm opacity-0 transition-opacity duration-150 group-hover/hint:opacity-100 group-focus-within/hint:opacity-100",
          side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
        )}
      >
        {label}
      </span>
    </span>
  );
}
