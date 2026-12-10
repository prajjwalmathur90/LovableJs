import { proxyActivities } from "@temporalio/workflow";
import type * as activities from "../activities";
import {
  createAgentBasePayload,
  emptyPipeineState,
  extractMustFixSection,
  WorkflowAgentMessage,
  WorkflowPipelineState,
} from "../workflow-types";

const {
  createSandbox,
  saveResult,
  generateTitle,
  generateResponse,
  loadMessages,
  runPlannerActivity,
  runDesignerActivity,
  runBuilderActivity,
  runReviewerActivity,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: "10 minutes",
  retry: {
    maximumAttempts: 3,
  },
});

export type CodeAgentInput = {
  projectId: string;
  prompt: string;
};

export async function codeAgentWorkflow(input: CodeAgentInput) {
  const sandboxId = await createSandbox(input.projectId);
  const previousMessage = await loadMessages(input.projectId);

  const thread =
    previousMessage.length > 0
      ? [...previousMessage]
      : [{ role: "user", content: input.prompt }];

  let state: WorkflowPipelineState = emptyPipeineState(
    thread as WorkflowAgentMessage[],
  );

  state = await runPlannerActivity(
    createAgentBasePayload(input, state, sandboxId),
  );
  state = await runDesignerActivity(
    createAgentBasePayload(input, state, sandboxId),
  );
  state = await runBuilderActivity({
    ...createAgentBasePayload(input, state, sandboxId),
    task: "Build the full React + tailwind app from the designer documents",
  });

  const MAX_REVIEW_ROUNDS = 3;
  for (let round = 0; round < MAX_REVIEW_ROUNDS; round++) {
    state = await runReviewerActivity(
      createAgentBasePayload(input, state, sandboxId),
    );

    const mustFix = extractMustFixSection(state.review);
    if (!mustFix) {
      break;
    }

    state = await runBuilderActivity({
      ...createAgentBasePayload(input, state, sandboxId),
      task: `Fix only the following MUST FIX issues reported by the reviewer:\n\n${mustFix}`,
    });
  }

  const filePaths = Object.keys(state.files);
  const hasFiles = filePaths.length > 0;

  const buildSummary = [
    `User request: ${input.prompt}`,
    state.builderNotes ? `Builder summary: ${state.builderNotes}` : "",
    hasFiles
      ? `Files built: ${filePaths.join(", ")}`
      : "No files were generated.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const title = hasFiles
    ? (await generateTitle(buildSummary)) || "Generated App"
    : "Build Failed";
  const response = hasFiles
    ? (await generateResponse(buildSummary)) ||
      state.builderNotes ||
      `Built ${filePaths.length} file(s) for your application.`
    : state.builderNotes || "Failed to generate application files.";

  await saveResult({
    projectId: input.projectId,
    content: response,
    title,
    files: state.files,
    sandboxUrl: `/api/preview/${input.projectId}`,
    isError: !hasFiles,
  });

  return {
    files: hasFiles ? state.files : null,
  };
}
