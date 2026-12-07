import env from "../../config/env";
import { getChatModel, hasllm } from "../../lib/model";
import { defaultPlan, parsePlannerTodos } from "../../lib/plan";
import { appendAgentMessage } from "../shared/handoff";
import { lastAssistantText, streamAgentValues } from "../shared/langchain";
import { PlannerInput, PlannerResult } from "../types";
import { createAgent, todoListMiddleware } from "langchain";
import { PLANNER_PROMPT } from "./prompt";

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
    middleware: [todoListMiddleware()],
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

  const { todos: lastTodos, messages: lastMessages } = await streamAgentValues(
    stream,
    input.onProgress,
  );

  const parsedTodos = parsePlannerTodos(lastTodos);

  const notes =
    lastAssistantText(lastMessages) ||
    "[Hardcoded]: Plan created for the project";
  const thread = appendAgentMessage(input.thread, "planner", notes);

  await input.onTodos?.(parsedTodos, {
    agent: "planner",
    details: notes,
  });

  return {
    notes,
    thread,
    todos: parsedTodos,
  };
}
