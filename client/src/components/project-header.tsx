import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";
import { useTheme } from "../hooks/use-theme";
import { cn } from "../lib/utils";
import type { Project, ThemeMode } from "../types";
import { BrandLogo } from "./brand-logo";
import { Skeleton } from "./ui/skeleton";

interface ProjectHeaderProps {
  project: Project | undefined;
  isLoading: boolean;
}

const APPEARANCE_OPTIONS: {
  mode: ThemeMode;
  label: string;
  Icon: typeof Sun;
}[] = [
  { mode: "light", label: "Light", Icon: Sun },
  { mode: "dark", label: "Dark", Icon: Moon },
  { mode: "system", label: "System", Icon: Monitor },
];

export function ProjectHeader({ project, isLoading }: ProjectHeaderProps) {
  const [open, setOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
        setAppearanceOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setAppearanceOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--bg)] px-3">
      <div ref={menuRef} className="relative min-w-0">
        {isLoading ? (
          <div className="flex items-center gap-2 px-1">
            <Skeleton className="h-6 w-6 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="flex max-w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
          >
            <BrandLogo size="sm" />
            <span className="truncate text-[13px] font-semibold text-[var(--text)]">
              {project?.name || "Project"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          </button>
        )}

        {open && (
          <div
            role="menu"
            className="absolute top-full left-0 z-50 mt-1.5 w-52 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                navigate("/");
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>Go to Dashboard</span>
            </button>

            <div className="my-1 h-px bg-[var(--border)]" />

            <div className="relative">
              <button
                type="button"
                role="menuitem"
                aria-expanded={appearanceOpen}
                onClick={() => setAppearanceOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sun className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>Appearance</span>
                </span>
                <ChevronRight
                  className={cn(
                    "h-3.5 w-3.5 text-[var(--text-muted)] transition-transform",
                    appearanceOpen && "rotate-90",
                  )}
                />
              </button>

              {appearanceOpen && (
                <div className="mt-1 space-y-0.5 border-t border-[var(--border)] pt-1 pl-2">
                  {APPEARANCE_OPTIONS.map(({ mode, label, Icon }) => {
                    const active = theme === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setTheme(mode);
                          setOpen(false);
                          setAppearanceOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[12px] text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          <span>{label}</span>
                        </span>
                        {active && (
                          <Check className="h-3.5 w-3.5 text-[var(--text)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
