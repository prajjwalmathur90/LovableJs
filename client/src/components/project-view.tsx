import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Code2,
  Eye,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useWorkflowStatus } from "../hooks/use-workflow-status";
import { ApiClientError, getProject, listMessages } from "../lib/api";
import { isPlanMessage } from "../lib/plan";
import { cn } from "../lib/utils";
import type { Fragment } from "../types";
import { FileExplorer } from "./file-explorer";
import { FragmentWeb } from "./fragment-web";
import { MessagesContainer } from "./messages-container";
import { ProjectHeader } from "./project-header";
import { Button } from "./ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "./ui/resizable";

type WorkspaceRightTab = "preview" | "code";
type MobileTab = "chat" | "demo" | "code";

export function ProjectView({ projectId }: { projectId: string }) {
  const [rightTab, setRightTab] = useState<WorkspaceRightTab>("preview");
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const [selectedFragmentId, setSelectedFragmentId] = useState<string | null>(
    null,
  );

  const projectQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => getProject(projectId),
    retry: (failureCount, err) => {
      if (err instanceof ApiClientError && err.status === 404) return false;
      return failureCount < 2;
    },
  });

  const messagesQuery = useQuery({
    queryKey: ["messages", projectId],
    queryFn: () => listMessages(projectId),
    enabled: !projectQuery.isError,
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      const msgs = query.state.data;
      if (!msgs || msgs.length === 0) return 1500;
      let lastUserIdx = -1;
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === "USER") {
          lastUserIdx = i;
          break;
        }
      }
      if (lastUserIdx === -1) return false;
      for (let i = lastUserIdx + 1; i < msgs.length; i++) {
        const msg = msgs[i];
        if (msg.role !== "ASSISTANT") continue;
        // Stop polling only when a non-plan terminal assistant message exists
        if (!isPlanMessage(msg.content)) {
          return false;
        }
      }
      return 1500;
    },
  });

  const { isProcessing, activity } = useWorkflowStatus(messagesQuery.data);

  const fragments = useMemo(() => {
    const list: Fragment[] = [];
    for (const msg of messagesQuery.data ?? []) {
      if (msg.fragment) {
        list.push(msg.fragment);
      }
    }
    return list;
  }, [messagesQuery.data]);

  const activeFragment = useMemo(() => {
    if (fragments.length === 0) return null;
    if (selectedFragmentId) {
      const found = fragments.find((f) => f.id === selectedFragmentId);
      if (found) return found;
    }
    return fragments[fragments.length - 1];
  }, [fragments, selectedFragmentId]);

  const handleSelectFragment = (fragment: Fragment) => {
    setSelectedFragmentId(fragment.id);
    setRightTab("preview");
    setMobileTab("demo");
  };

  if (
    projectQuery.isError &&
    projectQuery.error instanceof ApiClientError &&
    projectQuery.error.status === 404
  ) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
        <AlertCircle className="mb-3 h-6 w-6 text-[var(--text-muted)]" />
        <h1 className="text-lg font-semibold text-[var(--text)]">
          Project not found
        </h1>
        <p className="mt-1 max-w-sm text-sm text-[var(--text-muted)]">
          This project does not exist or may have been removed.
        </p>
        <Link to="/" className="mt-5">
          <Button variant="primary" size="md">
            Go to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  if (projectQuery.isError) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
        <AlertCircle className="mb-3 h-6 w-6 text-red-500" />
        <h1 className="text-lg font-semibold text-[var(--text)]">
          Could not load project
        </h1>
        <p className="mt-1 max-w-sm text-sm text-[var(--text-muted)]">
          {projectQuery.error instanceof Error
            ? projectQuery.error.message
            : "An unexpected error occurred."}
        </p>
        <div className="mt-5 flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={() => projectQuery.refetch()}
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
          <Link to="/">
            <Button variant="ghost" size="md">
              Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const emptyPreviewState = (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]">
        <Sparkles className="h-4 w-4" />
      </div>
      <p className="text-sm font-medium text-[var(--text)]">
        Nothing to preview yet
      </p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
        When the agent finishes, your live app and source files show up here.
      </p>
    </div>
  );

  const previewContent = activeFragment ? (
    <FragmentWeb fragment={activeFragment} />
  ) : (
    emptyPreviewState
  );

  const codeContent = activeFragment ? (
    <FileExplorer files={activeFragment.files} />
  ) : (
    emptyPreviewState
  );

  const chatPanel = (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bg)]">
      <ProjectHeader
        project={projectQuery.data}
        isLoading={projectQuery.isLoading}
      />
      <MessagesContainer
        projectId={projectId}
        messages={messagesQuery.data}
        isLoading={messagesQuery.isLoading}
        isError={messagesQuery.isError}
        error={messagesQuery.error}
        onRetry={() => messagesQuery.refetch()}
        isProcessing={isProcessing}
        activity={activity}
        activeFragment={activeFragment}
        onSelectFragment={handleSelectFragment}
      />
    </div>
  );

  return (
    <div className="h-dvh w-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop: Two resizable panels */}
      <div className="hidden h-full w-full md:flex">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel defaultSize="38%" minSize="24%" maxSize="60%">
            {chatPanel}
          </ResizablePanel>

          <ResizableHandle />

          <ResizablePanel
            defaultSize="62%"
            minSize="40%"
            className="flex flex-col bg-[var(--bg)]"
          >
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--bg)] px-3">
              <div
                role="tablist"
                aria-label="Workspace view"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === "preview"}
                  onClick={() => setRightTab("preview")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    rightTab === "preview"
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-2xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]",
                  )}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === "code"}
                  onClick={() => setRightTab("code")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    rightTab === "code"
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-2xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]",
                  )}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Code</span>
                </button>
              </div>

              {activeFragment && (
                <span className="truncate pl-3 text-xs text-[var(--text-muted)]">
                  {activeFragment.title}
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0">
              {rightTab === "preview" ? previewContent : codeContent}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* Mobile: Header + Chat / Demo / Code tabs */}
      <div className="flex h-full w-full flex-col md:hidden">
        <ProjectHeader
          project={projectQuery.data}
          isLoading={projectQuery.isLoading}
        />

        <div
          role="tablist"
          aria-label="Mobile workspace tabs"
          className="grid shrink-0 grid-cols-3 border-b border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 gap-1"
        >
          {(
            [
              { id: "chat", label: "Chat", Icon: MessageSquare },
              { id: "demo", label: "Demo", Icon: Eye },
              { id: "code", label: "Code", Icon: Code2 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileTab(id)}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--surface-muted)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0">
          {mobileTab === "chat" ? (
            <MessagesContainer
              projectId={projectId}
              messages={messagesQuery.data}
              isLoading={messagesQuery.isLoading}
              isError={messagesQuery.isError}
              error={messagesQuery.error}
              onRetry={() => messagesQuery.refetch()}
              isProcessing={isProcessing}
              activity={activity}
              activeFragment={activeFragment}
              onSelectFragment={handleSelectFragment}
            />
          ) : mobileTab === "demo" ? (
            previewContent
          ) : (
            codeContent
          )}
        </div>
      </div>
    </div>
  );
}
