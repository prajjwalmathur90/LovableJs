import { TodoItem } from "../lib/plan";
import { CodeAgentInput } from "./workflows/code-agent.workflow";

export interface WorkflowAgentMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

//this message will be passed between activities of the workflow
export interface WorkflowPipelineState {
  todos: TodoItem[];
  thread: WorkflowAgentMessage[];
  files: Record<string, string>;
  design: string;
  builderNotes: string;
  review: string;
  summary: string;
  planMessageId?: string;
}

export interface AgentBasePayload {
  projectId: string;
  sandboxId: string;
  prompt: string;
  state: WorkflowPipelineState;
}

export function emptyPipeineState(thread: WorkflowAgentMessage[]) {
  return {
    todos: [],
    thread,
    files: {},
    design: "",
    builderNotes: "",
    review: "",
    summary: "",
  };
}

export function createAgentBasePayload(
  input: CodeAgentInput,
  state: WorkflowPipelineState,
  sandboxId = input.projectId,
) {
  return {
    projectId: input.projectId,
    sandboxId,
    prompt: input.prompt,
    state,
  };
}

export function extractMustFixSection(review: string): string | null {
  if (!review || !review.trim()) {
    return null;
  }

  const match = review.match(
    /MUST\s*FIX\s*:([\s\S]*?)(?:\n\s*NICE\s*TO\s*HAVE\s*:|$)/i,
  );
  if (!match) {
    return null;
  }

  const body = match[1].trim();
  const normalized = body.replace(/^[-*•\s]+/gm, "").trim();

  if (!normalized || /^none\.?$/i.test(normalized)) {
    return null;
  }

  return `MUST FIX:\n${body}`;
}
