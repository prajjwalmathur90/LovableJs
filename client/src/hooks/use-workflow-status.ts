import { useMemo } from "react";
import { parsePlanMessage } from "../lib/plan";
import type { Message, PlanActivity } from "../types";

export interface WorkflowStatus {
  isProcessing: boolean;
  activity: PlanActivity | null;
}

export function useWorkflowStatus(messages: Message[] | undefined): WorkflowStatus {
  return useMemo(() => {
    if (!messages || messages.length === 0) {
      return { isProcessing: false, activity: null };
    }

    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "USER") {
        lastUserIndex = i;
        break;
      }
    }

    if (lastUserIndex === -1) {
      return { isProcessing: false, activity: null };
    }

    let latestActivity: PlanActivity | null = null;

    for (let i = lastUserIndex + 1; i < messages.length; i++) {
      const msg = messages[i];
      if (msg.role !== "ASSISTANT") continue;

      const plan = parsePlanMessage(msg.content);
      if (plan) {
        if (plan.activity) {
          latestActivity = plan.activity;
        }
        continue;
      }

      // Non-plan assistant message (RESULT or ERROR) marks terminal completion
      return { isProcessing: false, activity: null };
    }

    return {
      isProcessing: true,
      activity: latestActivity,
    };
  }, [messages]);
}
