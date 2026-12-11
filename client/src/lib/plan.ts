import type { PlanActivity, PlanData, PlanTodo, TodoStatus } from "../types";

const VALID_STATUSES = new Set<TodoStatus>([
  "pending",
  "in_progress",
  "completed",
  "cancelled",
]);

function normalizeStatus(value: unknown): TodoStatus {
  if (typeof value === "string" && VALID_STATUSES.has(value as TodoStatus)) {
    return value as TodoStatus;
  }
  return "pending";
}

function normalizeTodo(raw: unknown): PlanTodo | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.content !== "string" || !record.content.trim()) {
    return null;
  }

  // Strip trailing "Phase: xxx" annotation added by planner prompt for cleaner UI copy
  const cleanContent = record.content
    .replace(/\s*\bPhase\s*:\s*(design|build|review)\b\.?$/i, "")
    .trim();

  return {
    content: cleanContent || record.content.trim(),
    status: normalizeStatus(record.status),
    phase: typeof record.phase === "string" ? record.phase : undefined,
  };
}

function normalizeActivity(raw: unknown): PlanActivity | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const agent = typeof record.agent === "string" ? record.agent.trim() : "";
  const details =
    typeof record.details === "string" ? record.details.trim() : "";
  if (!agent && !details) return null;
  return {
    agent: agent || "Agent",
    details,
  };
}

export function parsePlanMessage(content: string): PlanData | null {
  if (!content || !content.trim().startsWith("{")) {
    return null;
  }

  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    if (!parsed || parsed.kind !== "plan") {
      return null;
    }

    const rawList = Array.isArray(parsed.todo)
      ? parsed.todo
      : Array.isArray(parsed.todos)
        ? parsed.todos
        : [];

    const todos = rawList
      .map(normalizeTodo)
      .filter((item): item is PlanTodo => item !== null);

    if (todos.length === 0) {
      return null;
    }

    return {
      kind: "plan",
      todos,
      activity: normalizeActivity(parsed.activity),
    };
  } catch {
    return null;
  }
}

export function isPlanMessage(content: string): boolean {
  return parsePlanMessage(content) !== null;
}
