import {
  createMessage,
  getMessagesByProjectId,
} from "../repositories/message.repository";
import { getProjectByIdService } from "./project.service";
import { CreateMessageDto } from "../dtos/message.dto";
import { startCodeAgentWorkflow } from "../temporal/client";

export async function getMessagesByProjectIdService(projectId: string) {
  await getProjectByIdService(projectId);
  return await getMessagesByProjectId(projectId);
}

export async function createMessageService(
  projectId: string,
  data: CreateMessageDto,
) {
  const project = await getProjectByIdService(projectId);
  const content = (data.content || data.message || "").trim();

  const message = await createMessage({
    projectId: project.id,
    content,
  });

  await startCodeAgentWorkflow({
    projectId: project.id,
    prompt: content,
  });

  return message;
}
