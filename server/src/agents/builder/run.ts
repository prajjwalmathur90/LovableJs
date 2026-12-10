import { createAgent } from "langchain";
import { getChatModel, hasllm } from "../../lib/model";
import { BuilderInput, BuilderOutput } from "../types";
import { createBuilderTools } from "./tools";
import env from "../../config/env";
import { BUILDER_PROMPT } from "./prompt";
import { FileCollection } from "../../lib/sandbox";
import {
  isRecursionLimitExceeded,
  lastAssistantText,
  streamAgentValues,
} from "../shared/langchain";
import { appendAgentMessage } from "../shared/handoff";

export async function runBuilder(input: BuilderInput): Promise<BuilderOutput> {
  if (!hasllm()) {
    return {
      thread: input.thread,
      files: input.files,
      notes: "Created plan using the default plan",
    };
  }

  const files: FileCollection = { ...input.files };

  const { terminalTools, readFilesTool, createOrUpdateFilesTool } =
    createBuilderTools(input.sandBoxId, files, () =>
      input.onProgress?.(),
    );

  const agent = createAgent({
    name: "builder",
    model: getChatModel(env.GEMINI_MODEL, true),
    tools: [terminalTools, readFilesTool, createOrUpdateFilesTool],
    systemPrompt: BUILDER_PROMPT,
    version: "v1",
    signal: input.signal,
  });

  const fileListing = Object.keys(files).join(", ") || "[No files]";

  const contextTillNow = `
  Task:\n${input.task}\n\n
  Existing Files: ${fileListing}\n\n
  Design: \n${input.design}\n\n
  `;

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
      recursionLimit: 16,
    });

    const result = await streamAgentValues(stream, input.onProgress);

    lastMessages = result.messages;
  } catch (error) {
    if (!isRecursionLimitExceeded(error)) {
      throw error;
    }
    input.onProgress?.();
  }

  const notes =
    lastAssistantText(lastMessages) ||
    "[Hardcoded] Builder created the files for the project";
  await input.onTodos?.([], { agent: "builder", details: notes });
  const thread = appendAgentMessage(input.thread, "builder", notes);

  return {
    notes,
    thread,
    files,
  };
}
