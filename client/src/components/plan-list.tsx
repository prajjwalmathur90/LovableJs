import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import type { PlanData, TodoStatus } from "../types";
import { cn } from "../lib/utils";

function StatusIcon({ status }: { status: TodoStatus }) {
  if (status === "completed") {
    return (
      <CheckCircle2
        aria-label="Completed"
        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
      />
    );
  }
  if (status === "in_progress") {
    return (
      <Loader2
        aria-label="In progress"
        className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--text)]"
      />
    );
  }
  return (
    <Circle
      aria-label="Pending"
      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
    />
  );
}

function formatAgentName(name: string): string {
  if (!name) return "Agent";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function PlanList({ plan }: { plan: PlanData }) {
  return (
    <div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-muted)] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Plan
        </span>
        {plan.activity && (
          <span className="truncate text-[11px] text-[var(--text-muted)]">
            {formatAgentName(plan.activity.agent)}
            {plan.activity.details ? ` · ${plan.activity.details}` : ""}
          </span>
        )}
      </div>

      <ul className="space-y-1.5">
        {plan.todos.map((todo, index) => (
          <li
            key={`${index}-${todo.content.slice(0, 24)}`}
            className={cn(
              "flex items-start gap-2 text-[13px] leading-snug",
              todo.status === "completed"
                ? "text-[var(--text-muted)]"
                : "text-[var(--text)]",
            )}
          >
            <StatusIcon status={todo.status} />
            <span className="min-w-0 flex-1">{todo.content}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
