import { Router } from "express";
import {
  createMessageController,
  getMessagesByProjectIdController,
} from "../controllers/message.controller";
import { createMessageSchema } from "../dtos/message.dto";
import {
  createProjectController,
  getAllProjectsController,
  getProjectByIdController,
  previewProjectController,
} from "../controllers/project.controller";
import { createProjectSchema } from "../dtos/project.dto";
import { validateBody, validateId } from "../middleware";

const projectRouter = Router();

projectRouter.get("/", getAllProjectsController);
projectRouter.get("/:id", validateId(), getProjectByIdController);
projectRouter.get(
  "/:projectId/messages",
  validateId("projectId"),
  getMessagesByProjectIdController,
);
projectRouter.post(
  "/:projectId/messages",
  validateId("projectId"),
  validateBody(createMessageSchema),
  createMessageController,
);
projectRouter.get(
  "/:projectId/preview",
  validateId("projectId"),
  previewProjectController,
);
projectRouter.post(
  "/",
  validateBody(createProjectSchema),
  createProjectController,
);

export default projectRouter;
