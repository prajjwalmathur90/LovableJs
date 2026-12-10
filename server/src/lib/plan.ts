export type ToDoStatus = "pending" | "in_progress" | "completed" | "cancelled";
export const STATUSES: ToDoStatus[] = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
];

export type ToDoPhase = "design" | "build" | "review" | "cancelled";
export const PHASES: ToDoPhase[] = ["design", "build", "review", "cancelled"];

const PHASE_INDEX: Record<ToDoPhase, number> = {
  design: 0,
  build: 1,
  review: 2,
  cancelled: 3,
};

const EXPLICIT_PHASE_RE = /\bphase\s*:\s*(design|build|review)\b|\[(design|build|review)\]/;

const REVIEW_PHASE_RE =
  /\b(review\w*|polish\w*|summar(?:y|ies|ize|izing|ised|ising)\b|export\w*|verif(?:y|ies|ied|ying|ication)\b|preview\w*|audit\w*|validat(?:e|es|ed|ing|ion)\b|check(?:s|ed|ing)?\b|lint\w*|typecheck\w*|compil(?:e|es|ed|ing|ation)\b|bundl(?:e|es|ed|ing)\b|qa\b|inspect\w*|finaliz\w*|test(?:s|ed|ing)?\b|edge\s*cases?\b)/;

const DESIGN_PHASE_RE =
  /\b(design\w*|visual\w*|ux\b|ui\/ux\b|architect\w*|reason\w*|wirefram\w*|blueprint\w*|palette\w*|typograph\w*|aesthetic\w*|hierarch\w*|mockup\w*|color\s*(?:scheme|palette|system)s?\b|user\s*flows?\b|information\s*architecture\b|data\s*model\w*|schema\w*|type\s*scale\b|brand(?:ing)?\b|layout\s*(?:plan|structure|strategy|direction)\b)/;

export function inferToDoPhase(content: string): ToDoPhase {
  const lower = content.toLowerCase();

  const explicit = lower.match(EXPLICIT_PHASE_RE);
  if (explicit) {
    return (explicit[1] ?? explicit[2]) as ToDoPhase;
  }

  if (REVIEW_PHASE_RE.test(lower)) {
    return "review";
  }

  if (DESIGN_PHASE_RE.test(lower)) {
    return "design";
  }

  return "build";
}

export const inferTodoPhase = inferToDoPhase;

export function parsePhase(value: unknown, content: string): ToDoPhase {
  if (typeof value === "string") {
    const rawPhase = value.trim().toLowerCase();
    if (PHASES.includes(rawPhase as ToDoPhase)) {
      return rawPhase as ToDoPhase;
    }
  }

  return inferToDoPhase(content);
}

const STATUS_TRANSITIONS: Record<ToDoStatus, ToDoStatus[]> = {
  pending: ["in_progress", "completed", "cancelled"],
  in_progress: ["pending", "completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function canTransition(from: ToDoStatus, to: ToDoStatus): boolean {
  if (from === to) {
    return true;
  }
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionStatus(from: ToDoStatus, to: ToDoStatus): ToDoStatus {
  if (canTransition(from, to)) {
    return to;
  }

  throw new Error(`Invalid status transition: ${from} -> ${to}`);
}

export function applyStatus(todo: TodoItem, to: ToDoStatus): TodoItem {
  const status = transitionStatus(todo.status, to);
  return {
    ...todo,
    status,
  };
}

const TOOL_NAME_TO_PHASE: Record<string, ToDoPhase> = {
  design_app: "design",
  designer: "design",
  build_ui: "build",
  builder: "build",
  review_app: "review",
  reviewer: "review",
  cancelled: "cancelled",
};

export function phaseForToolName(toolName: string): ToDoPhase | null {
  const key = toolName.trim().toLowerCase();
  if (key in TOOL_NAME_TO_PHASE) {
    return TOOL_NAME_TO_PHASE[key];
  }

  return null;
}

export function updateTodoStatusForAgent(
  todos: TodoItem[],
  toolName: string,
  stage: "start" | "complete" | "cancel",
): TodoItem[] {
  if (stage === "cancel") {
    return todos.map((todo) =>
      todo.status === "completed" || todo.status === "cancelled"
        ? todo
        : applyStatus(todo, "cancelled"),
    );
  }

  const pipelinePhase = phaseForToolName(toolName);

  if (!pipelinePhase) {
    return todos;
  }

  const currentPhaseIndex = PHASE_INDEX[pipelinePhase];
  let markedCurrent = false;

  return todos.map((todo) => {
    if (todo.status === "cancelled") {
      return todo;
    }

    const todoIndex = PHASE_INDEX[todo.phase];

    if (todoIndex < currentPhaseIndex) {
      return applyStatus(todo, "completed");
    } else if (todoIndex > currentPhaseIndex) {
      if (todo.status === "in_progress") {
        return applyStatus(todo, "pending");
      }
      return todo;
    }

    if (stage === "complete") {
      return applyStatus(todo, "completed");
    }

    if (!markedCurrent && todo.status !== "completed") {
      markedCurrent = true;
      return applyStatus(todo, "in_progress");
    }

    if (todo.status === "in_progress") {
      return applyStatus(todo, "pending");
    }

    return todo;
  });
}

export function inferToDoPhaseFromTool(toolName: string): ToDoPhase {
  return TOOL_NAME_TO_PHASE[toolName] ?? inferToDoPhase(toolName);
}

export interface TodoItem {
  content: string;
  status: ToDoStatus;
  phase: ToDoPhase;
}

export const PLAN_KIND = "plan";

export interface PlanActivity {
  agent: string;
  details: string;
}

export interface PlanMessage {
  todo: TodoItem[];
  kind: typeof PLAN_KIND;
  activity?: PlanActivity;
}

export function normalizeToDo(value: unknown): TodoItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;

  if (typeof record.content !== "string") {
    return null;
  }

  const content = record.content.trim();
  if (!content) {
    return null;
  }

  let status: ToDoStatus = "pending";
  if (typeof record.status === "string") {
    const rawStatus = record.status.trim().toLowerCase();
    if (STATUSES.includes(rawStatus as ToDoStatus)) {
      status = rawStatus as ToDoStatus;
    }
  }

  const phase = parsePhase(record.phase, content);

  return {
    content,
    status,
    phase,
  };
}

export function parsePlannerTodos(value: unknown): TodoItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => normalizeToDo(item))
    .filter((item): item is TodoItem => Boolean(item));
}

export const normalizeTodo = normalizeToDo;

export function parseToDos(value: unknown): TodoItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => normalizeToDo(item))
    .filter((item): item is TodoItem => item !== null);
}

export const parseTodos = parseToDos;

export function formatPlanForAgent(todos: TodoItem[]): string {
  if (!todos || todos.length === 0) {
    return "";
  }

  const lines = todos.map(
    (todo, index) => `${index + 1}. [${todo.status}] ${todo.content}`,
  );

  return `Current plan:\n${lines.join("\n")}\n\nFollow this plan in order, update it with write_todos as you complete steps.`;
}

function formatStepsForPhase(
  todos: TodoItem[],
  phase: ToDoPhase,
  heading: string,
  closingInstruction: string,
): string {
  const phaseTodos = parseToDos(todos).filter(
    (todo) => todo.phase === phase && todo.status !== "cancelled",
  );

  if (phaseTodos.length === 0) {
    return "";
  }

  const checklist = phaseTodos
    .map(
      (todo) =>
        `- [${todo.status === "completed" ? "x" : " "}] ${todo.content}`,
    )
    .join("\n");

  return `${heading}\n${checklist}\n\n${closingInstruction}`;
}

export function formatDesignStepsForDesigner(todos: TodoItem[]): string {
  return formatStepsForPhase(
    todos,
    "design",
    "Design steps from the plan:",
    "Do not implement or build these steps — only produce the design spec.",
  );
}

export function formatBuildStepsForBuilder(todos: TodoItem[]): string {
  return formatStepsForPhase(
    todos,
    "build",
    "Build steps from the plan:",
    "Implement all build steps completely, ensure src/App.tsx wires everything together, and verify with compilePreview.",
  );
}

export function parsePlanMessage(content: string): TodoItem[] | null {
  try {
    const parsed: Partial<PlanMessage> = JSON.parse(content);

    if (!parsed || parsed.kind !== PLAN_KIND) {
      return null;
    }

    const todos = parseToDos(
      parsed.todo ?? (parsed as Record<string, unknown>).todos,
    );

    return todos.length > 0 ? todos : null;
  } catch {
    return null;
  }
}

export function serializePlanMessage(
  todos: TodoItem[],
  activity?: PlanActivity | null,
): string {
  const payload: PlanMessage = { todo: todos, kind: PLAN_KIND };
  if (activity && activity.details) {
    payload.activity = activity;
  }
  return JSON.stringify(payload);
}

export function defaultPlan(prompt: string): TodoItem[] {
  const sanitizedPrompt = prompt.trim() || "the application";

  return [
    {
      content: `Reason about the UX, layout, and visual hierarchy for "${sanitizedPrompt}"`,
      status: "pending",
      phase: "design",
    },
    {
      content:
        "Set up boilerplate structure in src/App.tsx with root component",
      status: "pending",
      phase: "build",
    },
    {
      content:
        "Build modular UI components under src/components/ with Tailwind CSS",
      status: "pending",
      phase: "build",
    },
    {
      content:
        "Implement local state management, interactivity, and data flows",
      status: "pending",
      phase: "build",
    },
    {
      content:
        "Polish visual styling, spacing, typography, and responsive design",
      status: "pending",
      phase: "review",
    },
    {
      content:
        "Verify build compilation, review edge cases, and ensure preview readiness",
      status: "pending",
      phase: "review",
    },
  ];
}
