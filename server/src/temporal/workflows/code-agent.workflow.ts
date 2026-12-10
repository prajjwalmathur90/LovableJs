import { proxyActivities } from "@temporalio/workflow";
import type * as activities from "../activities";
import {
  createAgentBasePayload,
  emptyPipeineState,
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

  state = await runPlannerActivity(createAgentBasePayload(input, state));
  state = await runDesignerActivity(createAgentBasePayload(input, state));
  state = await runBuilderActivity({
    ...createAgentBasePayload(input, state),
    task: "Build the full React + tailwind app from the designer documents",
  });

  const SAMPLE_SUMMARY = "A custom React app tailored to create TODO list app";
  const title = await generateTitle(SAMPLE_SUMMARY);
  const response = await generateResponse(SAMPLE_SUMMARY);

  await saveResult({
    projectId: input.projectId,
    content: response,
    title,
    files: {
      "src/App.tsx": `export default function App() {\n  return <div>Hello from codeAgent</div>;\n}\n`,
    },
    sandboxUrl: `/api/preview/${input.projectId}`,
  });

  return {
    files: null,
  };
}
