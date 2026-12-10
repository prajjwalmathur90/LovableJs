import { cancellationSignal, heartbeat } from "@temporalio/activity";
import {
  AgentBasePayload,
  extractMustFixSection,
  WorkflowAgentMessage,
  WorkflowPipelineState,
} from "../workflow-types";
import { hasllm } from "../../lib/model";
import { runPlanner } from "../../agents/planner/run";
import { TodoItem, updateTodoStatusForAgent } from "../../lib/plan";
import {
  loadMessages as loadMessagesFromDb,
  savePlanMessage,
} from "../../repositories/message.repository";
import { runDesigner } from "../../agents/designer/run";
import { runBuilder } from "../../agents/builder/run";
import { runReviewer } from "../../agents/reviewer/run";

export async function loadMessages(
  projectId: string,
  limit = 5,
): Promise<WorkflowAgentMessage[]> {
  return await loadMessagesFromDb(projectId, limit);
}

const HEARTBEAT_INTERVAL_MS = 5_000;

type Beat = () => void;

export async function withHeartbeat<T>(
  run: (beat: Beat) => Promise<T>,
): Promise<T> {
  const beat: Beat = () => {
    try {
      heartbeat();
    } catch (error) {
      console.warn("Activity heartbeat failed:", error);
    }
  };

  const ticker = setInterval(beat, HEARTBEAT_INTERVAL_MS);

  try {
    return await run(beat);
  } finally {
    clearInterval(ticker);
  }
}

async function syncPlan(
  projectId: string,
  state: WorkflowPipelineState,
  todos: TodoItem[],
  activity?: { agent: string; details: string } | null,
) {
  const saved = await savePlanMessage({
    projectId,
    messageId: state.planMessageId || "",
    todos,
    activity,
  });

  state.planMessageId = saved.id;
}

export async function runPlannerActivity(
  input: AgentBasePayload,
): Promise<WorkflowPipelineState> {
  if (!hasllm()) {
    return { ...input.state };
  }

  return withHeartbeat(async (beat) => {
    const started = Date.now();
    const state = { ...input.state };

    const result = await runPlanner({
      prompt: input.prompt,
      thread: state.thread,
      todos: state.todos,
      signal: cancellationSignal(),
      onProgress: beat,
      onTodos: async (todos, activity) => {
        state.todos = todos;
        await syncPlan(input.projectId, state, state.todos, activity);
        beat();
      },
    });

    state.thread = result.thread;
    state.todos = result.todos;
    state.todos = updateTodoStatusForAgent(state.todos, "designer", "start");

    await syncPlan(input.projectId, state, state.todos, {
      agent: "planner",
      details: "HandOff to designer",
    });

    return state;
  });
}

export async function runDesignerActivity(
  input: AgentBasePayload,
): Promise<WorkflowPipelineState> {
  if (!hasllm()) {
    return { ...input.state };
  }

  return withHeartbeat(async (beat) => {
    const state = { ...input.state };

    await syncPlan(input.projectId, state, state.todos, {
      agent: "designer",
      details: "designing the ui",
    });

    const result = await runDesigner({
      prompt: input.prompt,
      todos: state.todos,
      thread: state.thread,
      signal: cancellationSignal(),
      onProgress: beat,
      onTodos: async (todos, activity) => {
        if (activity) {
          await syncPlan(input.projectId, state, state.todos, activity);
        }
        beat();
      },
    });

    state.thread = result.thread;
    state.design = result.design;

    state.todos = updateTodoStatusForAgent(state.todos, "designer", "complete");
    state.todos = updateTodoStatusForAgent(state.todos, "builder", "start");

    await syncPlan(input.projectId, state, state.todos, {
      agent: "designer",
      details: "design completed, Handing off to builder",
    });

    return state;
  });
}

export async function runBuilderActivity(
  input: AgentBasePayload & { task: string },
): Promise<WorkflowPipelineState> {
  if (!hasllm()) {
    return { ...input.state };
  }

  return withHeartbeat(async (beat) => {
    const state = { ...input.state };

    await syncPlan(input.projectId, state, state.todos, {
      agent: "builder",
      details: "building the app",
    });

    const result = await runBuilder({
      prompt: input.prompt,
      todos: state.todos,
      thread: state.thread,
      sandBoxId: input.sandboxId,
      files: state.files,
      design: state.design,
      task: input.task,
      signal: cancellationSignal(),
      onProgress: beat,
      onTodos: async (_todos, activity) => {
        if (activity) {
          await syncPlan(input.projectId, state, state.todos, activity);
        }
        beat();
      },
    });

    state.thread = result.thread;
    state.files = result.files;
    state.builderNotes = result.notes;

    state.todos = updateTodoStatusForAgent(state.todos, "builder", "complete");
    state.todos = updateTodoStatusForAgent(state.todos, "reviewer", "start");

    await syncPlan(input.projectId, state, state.todos, {
      agent: "builder",
      details: "build completed, Handing off to reviewer",
    });

    return state;
  });
}

export async function runReviewerActivity(
  input: AgentBasePayload,
): Promise<WorkflowPipelineState> {
  if (!hasllm()) {
    return { ...input.state };
  }

  return withHeartbeat(async (beat) => {
    const state = { ...input.state };

    await syncPlan(input.projectId, state, state.todos, {
      agent: "reviewer",
      details: "reviewing the app",
    });

    const result = await runReviewer({
      prompt: input.prompt,
      todos: state.todos,
      thread: state.thread,
      sandBoxId: input.sandboxId,
      files: state.files,
      signal: cancellationSignal(),
      onProgress: beat,
      onTodos: async (_todos, activity) => {
        if (activity) {
          await syncPlan(input.projectId, state, state.todos, activity);
        }
        beat();
      },
    });

    state.thread = result.thread;
    state.review = result.review;

    const mustFix = extractMustFixSection(result.review);
    if (mustFix) {
      state.todos = updateTodoStatusForAgent(state.todos, "builder", "start");
      await syncPlan(input.projectId, state, state.todos, {
        agent: "reviewer",
        details: "must-fix items found, handing back to builder",
      });
    } else {
      state.todos = updateTodoStatusForAgent(
        state.todos,
        "reviewer",
        "complete",
      );
      await syncPlan(input.projectId, state, state.todos, {
        agent: "reviewer",
        details: "review completed",
      });
    }

    return state;
  });
}
