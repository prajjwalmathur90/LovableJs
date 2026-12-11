import type { FileCollection, Fragment, Message, Project } from "../types";

export const MAX_PROMPT_LENGTH = 4000;

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ||
  "";

export class ApiClientError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  details?: unknown;
}

interface BackendFragment {
  id: string;
  messageId: string;
  title: string;
  sandboxUrl: string;
  files: unknown;
  createdAt: string;
  updatedAt: string;
}

interface BackendMessage {
  id: string;
  content: string;
  role: "USER" | "ASSISTANT";
  type: "RESULT" | "ERROR";
  projectId: string;
  createdAt: string;
  updatedAt: string;
  fragments?: BackendFragment[];
  fragment?: BackendFragment | null;
}

function normalizeFiles(raw: unknown): FileCollection {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const normalized: FileCollection = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string") {
      normalized[key] = value;
    }
  }
  return normalized;
}

function normalizeFragment(raw: BackendFragment | null | undefined): Fragment | null {
  if (!raw) return null;
  return {
    id: raw.id,
    messageId: raw.messageId,
    title: raw.title || "Generated App",
    sandboxUrl: raw.sandboxUrl || "",
    files: normalizeFiles(raw.files),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function normalizeMessage(raw: BackendMessage): Message {
  const firstFragment =
    Array.isArray(raw.fragments) && raw.fragments.length > 0
      ? raw.fragments[0]
      : raw.fragment;

  return {
    id: raw.id,
    content: raw.content,
    role: raw.role,
    type: raw.type,
    projectId: raw.projectId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    fragment: normalizeFragment(firstFragment),
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
      ...init,
    });
  } catch {
    throw new ApiClientError(
      0,
      "Unable to reach the server. Please check that the backend is running.",
    );
  }

  let payload: ApiEnvelope<T> | null = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = (await response.json()) as ApiEnvelope<T>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload?.success) {
    const message =
      payload?.message ||
      `Request failed with status ${response.status}`;
    throw new ApiClientError(response.status, message, payload?.details);
  }

  return payload.data;
}

export async function listProjects(): Promise<Project[]> {
  const projects = await requestJson<Project[]>("/api/projects");
  return [...projects].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function getProject(projectId: string): Promise<Project> {
  return await requestJson<Project>(`/api/projects/${encodeURIComponent(projectId)}`);
}

export async function createProject(prompt: string): Promise<Project> {
  return await requestJson<Project>("/api/projects", {
    method: "POST",
    body: JSON.stringify({ content: prompt }),
  });
}

export async function listMessages(projectId: string): Promise<Message[]> {
  const raw = await requestJson<BackendMessage[]>(
    `/api/projects/${encodeURIComponent(projectId)}/messages`,
  );
  return raw
    .map(normalizeMessage)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
}

export async function createProjectMessage(
  projectId: string,
  content: string,
): Promise<Message> {
  const raw = await requestJson<BackendMessage>(
    `/api/projects/${encodeURIComponent(projectId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );
  return normalizeMessage(raw);
}

export function resolvePreviewUrl(sandboxUrl: string): string {
  if (!sandboxUrl) return "";
  if (/^https?:\/\//i.test(sandboxUrl)) {
    return sandboxUrl;
  }
  const path = sandboxUrl.startsWith("/") ? sandboxUrl : `/${sandboxUrl}`;
  return API_BASE ? `${API_BASE}${path}` : path;
}

export function resolveAbsolutePreviewUrl(sandboxUrl: string): string {
  const relativeOrFull = resolvePreviewUrl(sandboxUrl);
  if (!relativeOrFull) return "";
  if (/^https?:\/\//i.test(relativeOrFull)) {
    return relativeOrFull;
  }
  return `${window.location.origin}${relativeOrFull}`;
}
