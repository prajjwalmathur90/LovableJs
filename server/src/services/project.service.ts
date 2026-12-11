import { CreateProjectDto } from "../dtos/project.dto";
import {
  createProject,
  getAllProjects,
  getProjectById,
} from "../repositories/project.repository";
import { badRequest, notFound } from "../utils/api-error";
import { runPlainPrompt } from "../lib/llm";
import { hasllm } from "../lib/model";
import { FRAGMENT_TITLE_PROMPT } from "../lib/prompt";
import { compileSandbox } from "../lib/sandbox";
import { startCodeAgentWorkflow } from "../temporal/client";

export async function getAllProjectsService() {
  return await getAllProjects();
}

export async function getProjectByIdService(id: string) {
  const project = await getProjectById(id);
  if (!project) {
    throw notFound("Project not found");
  }
  return project;
}

const FILLER_PREFIX_RE =
  /^(?:please\s+)?(?:build|create|make|design|generate|develop|implement|write)\s+(?:me\s+)?(?:a|an|the)?\s*/i;
const ADJECTIVE_PREFIX_RE =
  /^(?:modern|responsive|sleek|simple|clean|minimal|interactive|new)\s+/i;

function deriveTitleFromPrompt(prompt: string): string {
  let cleaned = prompt.trim().replace(/\s+/g, " ");
  cleaned = cleaned.replace(FILLER_PREFIX_RE, "");
  while (ADJECTIVE_PREFIX_RE.test(cleaned)) {
    cleaned = cleaned.replace(ADJECTIVE_PREFIX_RE, "");
  }

  const head = cleaned.split(/\s+(?:with|featuring|that|using)\s+|[.,;!?]/i)[0];
  const words = head
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);

  if (words.length === 0) {
    return "Untitled App";
  }

  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
    .slice(0, 50);
}

async function resolveProjectTitle(
  prompt: string,
  explicitName?: string,
): Promise<string> {
  if (explicitName && explicitName.trim()) {
    return explicitName.trim();
  }

  if (hasllm()) {
    try {
      const generated = await runPlainPrompt(FRAGMENT_TITLE_PROMPT, prompt);
      const normalized = generated
        .replace(/["'`“”]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 50);
      if (normalized) {
        return normalized;
      }
    } catch {
      // Fall back to deterministic prompt title extraction
    }
  }

  return deriveTitleFromPrompt(prompt);
}

export async function createProjectService(data: CreateProjectDto) {
  const content = (data.content || data.message || "").trim();

  const name = await resolveProjectTitle(content, data.name);
  const project = await createProject(name, content);

  await startCodeAgentWorkflow({
    projectId: project.id,
    prompt: content,
  });

  return project;
}

export async function previewProjectService(
  projectId: string,
): Promise<string> {
  await getProjectByIdService(projectId);

  try {
    return await compileSandbox(projectId);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.startsWith("No entry file found")) {
      throw notFound(message);
    }
    throw badRequest("Failed to compile sandbox preview", message);
  }
}
