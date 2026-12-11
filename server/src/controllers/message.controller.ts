import { Request, Response } from "express";
import {
  createMessageService,
  getMessagesByProjectIdService,
} from "../services/message.service";
import { sendSuccess } from "../utils/api-response";

export async function getMessagesByProjectIdController(
  req: Request,
  res: Response,
) {
  const { projectId } = req.params as { projectId: string };
  const messages = await getMessagesByProjectIdService(projectId);
  return sendSuccess(res, messages);
}

export async function createMessageController(req: Request, res: Response) {
  const { projectId } = req.params as { projectId: string };
  const message = await createMessageService(projectId, req.body);
  return sendSuccess(res, message, 201, "Message created successfully");
}

