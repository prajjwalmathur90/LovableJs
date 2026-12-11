export type ThemeMode = "light" | "dark" | "system";

export type FileCollection = Record<string, string>;

export interface Fragment {
  id: string;
  messageId: string;
  title: string;
  sandboxUrl: string;
  files: FileCollection;
  createdAt: string;
  updatedAt: string;
}

export type MessageRole = "USER" | "ASSISTANT";
export type MessageType = "RESULT" | "ERROR";

export interface Message {
  id: string;
  content: string;
  role: MessageRole;
  type: MessageType;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  fragment: Fragment | null;
}

export interface Project {
  id: string;
  name: string;
  userId: string;
  e2bSandboxId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TodoStatus = "pending" | "in_progress" | "completed" | "cancelled";

export interface PlanTodo {
  content: string;
  status: TodoStatus;
  phase?: string;
}

export interface PlanActivity {
  agent: string;
  details: string;
}

export interface PlanData {
  kind: "plan";
  todos: PlanTodo[];
  activity: PlanActivity | null;
}
