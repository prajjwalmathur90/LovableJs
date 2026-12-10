export function messageText(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((part) => {
      if (typeof part === "string") {
        return part;
      }
      if (part && typeof part === "object" && "text" in part) {
        return part.text;
      }
    })
    .join("\n")
    .trim();
}

export function lastAssistantText(messages: unknown[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i] as { type?: string; content?: unknown };

    let isAssistant = message?.type === "ai";
    if (!isAssistant) {
      continue;
    }

    const text = messageText(message.content);
    if (text) return text;
  }

  return "";
}

export type AgentStreamState = {
  todos: unknown[];
  messages: unknown[];
};

function streamStateFromChunk(chunk: unknown): AgentStreamState {
  if (!chunk || typeof chunk !== "object") {
    return { todos: [], messages: [] };
  }

  const record = chunk as Record<string, unknown>;

  if ("todos" in record) {
    return {
      todos: Array.isArray(record.todos) ? record.todos : [],
      messages: Array.isArray(record.messages) ? record.messages : [],
    };
  }

  if (Array.isArray(record.messages)) {
    return { todos: [], messages: record.messages };
  }

  return { todos: [], messages: [] };
}

export async function streamAgentValues(
  stream: AsyncIterable<unknown> | Promise<AsyncIterable<unknown>>,
  onProgress?: () => void,
  onState?: (state: AgentStreamState) => void,
): Promise<{ todos: unknown[]; messages: unknown[] }> {
  let lastMessages: unknown[] = [];
  let lastTodos: unknown[] = [];

  for await (const chunk of await stream) {
    onProgress?.();

    console.log(chunk);

    const { messages, todos } = streamStateFromChunk(chunk);
    if (messages.length > 0) {
      lastMessages = messages;
    }
    if (todos.length > 0) {
      lastTodos = todos;
    }
    if (messages.length > 0 || todos.length > 0) {
      onState?.({ todos: lastTodos, messages: lastMessages });
    }
  }

  return { todos: lastTodos, messages: lastMessages };
}

export function isRecursionLimitExceeded(error: unknown): boolean {
  if (!error || typeof error != "object") {
    return false;
  }

  const record = error as {
    message?: string;
    lc_error_code?: string;
    name?: string;
  };

  return (
    record.message?.includes("Recursion limit exceeded") ||
    record.lc_error_code === "GRAPH_RECURSION_LIMIT" ||
    record.name === "GraphRecursionError"
  );
}
