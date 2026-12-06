import { defaultPlan } from "../../lib/plan";
import { appendAgentMessage } from "../shared/handoff";
import { PlannerInput, PlannerResult } from "../types";

export async function runPlanner(input: PlannerInput): Promise<PlannerResult> {
  const todos = input.todos.length ? input.todos : defaultPlan(input.prompt);
  const notes = "Plan created for the project";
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
