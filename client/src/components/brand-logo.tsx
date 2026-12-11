import { cn } from "../lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md";
  className?: string;
}

export function BrandLogo({ size = "md", className }: BrandLogoProps) {
  const dim = size === "sm" ? "h-6 w-6 text-[11px]" : "h-7 w-7 text-xs";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--primary)] font-semibold tracking-tight text-[var(--primary-fg)]",
        dim,
        className,
      )}
    >
      L
    </span>
  );
}
