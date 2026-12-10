import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { messageText } from "../agents/shared/langchain";
import { getChatModel } from "./model";

export async function runPlainPrompt(
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  const model = getChatModel();

  const response = await model.invoke([
    new SystemMessage(systemPrompt),
    new HumanMessage(userPrompt),
  ]);

  return messageText(response?.content).trim();
}
