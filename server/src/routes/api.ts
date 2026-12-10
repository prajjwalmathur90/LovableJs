import { Router } from "express";
import { getHealth } from "../controllers/health.controller";
import { previewProjectController } from "../controllers/project.controller";
import { validateId } from "../middleware";
import messageRouter from "./message.router";
import projectRouter from "./project.router";

const apiRouter = Router();

apiRouter.get("/health", getHealth);
apiRouter.get(
  "/preview/:projectId",
  validateId("projectId"),
  previewProjectController,
);
apiRouter.use("/projects", projectRouter);
apiRouter.use("/messages", messageRouter);

export default apiRouter;

