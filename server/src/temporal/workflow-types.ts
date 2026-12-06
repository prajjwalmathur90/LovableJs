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
) {
  return {
    projectId: input.projectId,
    sandboxId: input.projectId,
    prompt: input.prompt,
    state,
  };
}
