import { createAgent } from "langchain";
import { getChatModel, hasllm } from "../../lib/model";
import { ReviewerInput, ReviewerOutput } from "../types";
import { createReviewerTools } from "./tools";
import { REVIEWER_PROMPT } from "./prompt";
import {
  isRecursionLimitExceeded,
  lastAssistantText,
  streamAgentValues,
} from "../shared/langchain";
import { appendAgentMessage } from "../shared/handoff";

export async function runReviewer(
  input: ReviewerInput,
): Promise<ReviewerOutput> {
  if (!hasllm()) {
    return {
      thread: input.thread,
      review: "",
    };
  }

  const { readFilesTool } = createReviewerTools(input.sandBoxId);

  const agent = createAgent({
    name: "reviewer",
    model: getChatModel(undefined, true),
    tools: [readFilesTool],
    systemPrompt: REVIEWER_PROMPT,
    version: "v1",
    signal: input.signal,
  });

  const fileListing = Object.keys(input.files).join(", ") || "[No files]";
  const contextTillNow = `User Request:\n${input.prompt}\n\nFiles:\n${fileListing}`;

  const agentInput = {
    messages: [
      {
        role: "user",
        content: contextTillNow,
      },
    ],
  };

  let lastMessages: unknown[] = [];

  try {
    const stream = await agent.stream(agentInput, {
      streamMode: "values",
      recursionLimit: 64,
    });

    const result = await streamAgentValues(
      stream,
      input.onProgress,
      ({ messages }) => {
        if (messages.length > 0) {
          lastMessages = messages;
        }
      },
    );

    lastMessages = result.messages;
  } catch (error) {
    if (!isRecursionLimitExceeded(error)) {
      throw error;
    }
    input.onProgress?.();
  }

  const review =
    lastAssistantText(lastMessages) ||
    "MUST FIX: none\n\nNICE TO HAVE:\n- None";

  await input.onTodos?.([], {
    agent: "reviewer",
    details: review,
  });

  const thread = appendAgentMessage(input.thread, "reviewer", review);

  return {
    review,
    thread,
  };
}
