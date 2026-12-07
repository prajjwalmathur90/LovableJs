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
  messages: unknown[];
};

function streamStateFromChunk(chunk: unknown): AgentStreamState | null {
  if (!chunk || typeof chunk !== "object") {
    return null;
  }

  const record = chunk as Record<string, unknown>;

  if (Array.isArray(record.messages)) {
    return { messages: record.messages };
  }

  return null;
}

export async function streamAgentValues(
  stream: AsyncIterable<unknown> | Promise<AsyncIterable<unknown>>,
  onProgress?: () => void,
): Promise<unknown[]> {
  let lastMessages: unknown[] = [];

  for await (const chunk of await stream) {
    onProgress?.();

    console.log(chunk);

    const state = streamStateFromChunk(chunk);
    if (state) {
      lastMessages = state.messages;
    }
  }

  return lastMessages;
}
