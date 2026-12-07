import { createAgent } from "langchain";
import env from "../../config/env";
import { getChatModel, hasllm } from "../../lib/model";
import { formatDesignStepsForDesigner } from "../../lib/plan";
import { DesignerInput, DesignerResult } from "../types";
import { DESIGNER_PROMPT } from "./prompt";
import { lastAssistantText, streamAgentValues } from "../shared/langchain";
import { appendAgentMessage } from "../shared/handoff";

export async function runDesigner(
  input: DesignerInput,
): Promise<DesignerResult> {
  if (!hasllm()) {
    return { thread: input.thread, design: "" };
  }

  const agent = createAgent({
    name: "designer",
    model: getChatModel(env.GEMINI_MODEL, true),
    tools: [],
    systemPrompt: DESIGNER_PROMPT,
    version: "v1",
    signal: input.signal,
  });

  const history = input.thread;
  const designSteps = formatDesignStepsForDesigner(input.todos);

  const parts: string[] = [
    history.length || designSteps
      ? `User Request:\n${input.prompt}`
      : input.prompt,
  ];

  if (designSteps) {
    parts.push(designSteps);
  }

  if (history.length > 0) {
    parts.push(
      `Thread so far:\n${history.map((msg) => `${msg.role}: ${msg.content}`).join("\n\n")}`,
    );
  }

  const contextTillNow = parts.join("\n\n");

  const agentInput = {
    messages: [
      {
        role: "user",
        content: contextTillNow,
      },
    ],
  };

  const stream = agent.stream(agentInput, {
    streamMode: "values",
    recursionLimit: 8,
  });

  const { messages: lastMessages } = await streamAgentValues(
    stream,
    input.onProgress,
  );

  const design =
    lastAssistantText(lastMessages) ||
    "[Hardcoded]: Design created by the agent for the project";

  await input.onTodos?.([], {
    agent: "designer",
    details: "Design created by the agent for the project",
  });

  const thread = appendAgentMessage(input.thread, "designer", design);

  return {
    design,
    thread,
  };
}
