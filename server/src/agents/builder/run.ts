import { createAgent } from "langchain";
import { getChatModel, hasllm } from "../../lib/model";
import { BuilderInput, BuilderOutput } from "../types";
import { createBuilderTools } from "./tools";
import { BUILDER_PROMPT } from "./prompt";
import { FileCollection, readSandboxTree } from "../../lib/sandbox";
import { formatBuildStepsForBuilder } from "../../lib/plan";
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
      notes: "Skipped build because no LLM provider key is configured.",
    };
  }

  const files: FileCollection = { ...input.files };

  const {
    terminalTools,
    readFilesTool,
    createOrUpdateFilesTool,
    compilePreviewTool,
  } = createBuilderTools(input.sandBoxId, files, () => input.onProgress?.());

  const agent = createAgent({
    name: "builder",
    model: getChatModel(undefined, true),
    tools: [
      terminalTools,
      readFilesTool,
      createOrUpdateFilesTool,
      compilePreviewTool,
    ],
    systemPrompt: BUILDER_PROMPT,
    version: "v1",
    signal: input.signal,
  });

  const fileListing = Object.keys(files).join(", ") || "[No files]";
  const buildSteps = formatBuildStepsForBuilder(input.todos);

  const contextParts = [
    `User Request:\n${input.prompt}`,
    `Task:\n${input.task}`,
    buildSteps,
    `Existing Files: ${fileListing}`,
    input.design ? `Design:\n${input.design}` : "",
  ].filter(Boolean);

  const contextTillNow = contextParts.join("\n\n");

  const agentInput = {
    messages: [
      {
        role: "user",
        content: contextTillNow,
      },
    ],
  };

  let lastMessages: unknown[] = [];
  let hitRecursionLimit = false;

  try {
    const stream = await agent.stream(agentInput, {
      streamMode: "values",
      recursionLimit: 48,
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
    hitRecursionLimit = true;
    input.onProgress?.();
  }

  const diskFiles = await readSandboxTree(input.sandBoxId);
  const finalFiles = Object.keys(diskFiles).length > 0 ? diskFiles : files;
  const writtenPaths = Object.keys(finalFiles);

  const assistantSummary = lastAssistantText(lastMessages);
  const notes =
    assistantSummary ||
    (writtenPaths.length > 0
      ? `${
          hitRecursionLimit
            ? "Reached builder step limit after creating/updating"
            : "Created/updated"
        } ${writtenPaths.length} file(s): ${writtenPaths.join(", ")}.`
      : "Builder finished without generating files.");

  await input.onTodos?.([], { agent: "builder", details: notes });
  const thread = appendAgentMessage(input.thread, "builder", notes);

  return {
    notes,
    thread,
    files: finalFiles,
  };
}
