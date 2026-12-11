import { AlertTriangle, ChevronRight, Code2 } from "lucide-react";
import { parsePlanMessage } from "../lib/plan";
import { cn, formatExactTime } from "../lib/utils";
import type { Fragment, Message } from "../types";
import { BrandLogo } from "./brand-logo";
import { PlanList } from "./plan-list";

interface MessageCardProps {
  message: Message;
  isActiveFragment: boolean;
  onSelectFragment: (fragment: Fragment) => void;
}

export function MessageCard({
  message,
  isActiveFragment,
  onSelectFragment,
}: MessageCardProps) {
  if (message.role === "USER") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-[14px] leading-relaxed text-[var(--text)] shadow-2xs">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </div>
    );
  }

  const plan = parsePlanMessage(message.content);
  const timeLabel = formatExactTime(message.createdAt);

  return (
    <div className="group/msg flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <BrandLogo size="sm" />
        <span className="text-[13px] font-medium text-[var(--text)]">
          LovableJS
        </span>
        {timeLabel && (
          <span className="text-[11px] text-[var(--text-muted)] opacity-0 transition-opacity duration-150 group-hover/msg:opacity-100">
            {timeLabel}
          </span>
        )}
      </div>

      <div className="pl-8 space-y-2.5">
        {plan ? (
          <PlanList plan={plan} />
        ) : message.type === "ERROR" ? (
          <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-[13px] text-red-600 dark:text-red-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[var(--text)]">
            {message.content}
          </p>
        )}

        {message.fragment && (
          <button
            type="button"
            onClick={() => onSelectFragment(message.fragment!)}
            className={cn(
              "flex w-full max-w-xs items-center justify-between gap-3 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)]",
              isActiveFragment
                ? "border-[var(--primary)] bg-[var(--surface-muted)]"
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)]",
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]">
                <Code2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-[var(--text)]">
                  {message.fragment.title}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Open preview
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
        )}
      </div>
    </div>
  );
}
