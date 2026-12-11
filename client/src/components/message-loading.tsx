import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { PlanActivity } from "../types";
import { BrandLogo } from "./brand-logo";

const ROTATING_STATUSES = [
  "Thinking…",
  "Planning…",
  "Building…",
  "Reviewing…",
  "Almost ready…",
];

function formatActivityLabel(activity: PlanActivity): string {
  const agent = activity.agent
    ? activity.agent.charAt(0).toUpperCase() + activity.agent.slice(1)
    : "Agent";
  return activity.details ? `${agent} · ${activity.details}` : `${agent}…`;
}

export function MessageLoading({ activity }: { activity: PlanActivity | null }) {
  const [statusIndex, setStatusIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % ROTATING_STATUSES.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, []);

  const label = activity
    ? formatActivityLabel(activity)
    : ROTATING_STATUSES[statusIndex];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <BrandLogo size="sm" />
        <span className="text-[13px] font-medium text-[var(--text)]">
          LovableJS
        </span>
      </div>
      <div className="flex items-center gap-2 pl-8 text-[13px] text-[var(--text-muted)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
        <span className="truncate">{label}</span>
      </div>
    </div>
  );
}
