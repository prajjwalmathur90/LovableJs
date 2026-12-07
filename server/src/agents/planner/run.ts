import env from "../../config/env";
import { getChatModel, hasllm } from "../../lib/model";
import { defaultPlan } from "../../lib/plan";
import { appendAgentMessage } from "../shared/handoff";
import { lastAssistantText, streamAgentValues } from "../shared/langchain";
import { PlannerInput, PlannerResult } from "../types";
import { createAgent } from "langchain";

const PLANNER_PROMPT = `You are a planning lead. Do not write the code.
In 2-4 sentences, outline how would you approach building the user's app
(UX, risk, order or work). Do not use markdown headings.`;

export async function runPlanner(input: PlannerInput): Promise<PlannerResult> {
  const todos = input.todos.length ? input.todos : defaultPlan(input.prompt);

  if (!hasllm()) {
    return {
      thread: input.thread,
      todos,
      notes: "Created plan using default plan",
    };
  }

  const agent = createAgent({
    name: "planner",
    model: getChatModel(env.GEMINI_MODEL, true),
    tools: [],
    systemPrompt: PLANNER_PROMPT,
    version: "v1",
    signal: input.signal,
  });

  const history = input.thread;
  const agentInput = {
    messages: history.length
      ? history
      : [{ role: "user", content: input.prompt }],
  };

  const stream = agent.stream(agentInput, {
    streamMode: "values",
    recursionLimit: 12,
  });

  const lastMessages = await streamAgentValues(stream, input.onProgress);

  const notes =
    lastAssistantText(lastMessages) ||
    "[Hardcoded]: Plan created for the project";
  const thread = appendAgentMessage(input.thread, "planner", notes);

  await input.onTodos?.(todos, {
    agent: "planner",
    details: notes,
  });

  return {
    notes,
    thread,
    todos,
  };
}
