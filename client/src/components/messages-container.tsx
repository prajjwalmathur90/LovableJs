import { ArrowDown, AlertCircle, RefreshCw } from "lucide-react";
import { useChatScroll } from "../hooks/use-scroll";
import type { Fragment, Message, PlanActivity } from "../types";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { MessageCard } from "./message-card";
import { MessageForm } from "./message-form";
import { MessageLoading } from "./message-loading";

interface MessagesContainerProps {
  projectId: string;
  messages: Message[] | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  isProcessing: boolean;
  activity: PlanActivity | null;
  activeFragment: Fragment | null;
  onSelectFragment: (fragment: Fragment) => void;
}

export function MessagesContainer({
  projectId,
  messages,
  isLoading,
  isError,
  error,
  onRetry,
  isProcessing,
  activity,
  activeFragment,
  onSelectFragment,
}: MessagesContainerProps) {
  const lastMsg = messages?.[messages.length - 1];
  const scrollDepKey = `${messages?.length ?? 0}-${lastMsg?.updatedAt ?? ""}-${isProcessing ? "1" : "0"}`;
  const { containerRef, hasUnread, handleScroll, scrollToBottom } =
    useChatScroll(scrollDepKey);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex-1 min-h-0">
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto px-4 py-4 space-y-5"
        >
          {isLoading ? (
            <div className="space-y-4">
              <div className="flex justify-end">
                <Skeleton className="h-12 w-3/4 rounded-2xl" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-24 w-full rounded-[10px]" />
              </div>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <AlertCircle className="mb-2 h-5 w-5 text-red-500" />
              <p className="text-sm font-medium text-[var(--text)]">
                Could not load conversation
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {error instanceof Error
                  ? error.message
                  : "Failed to fetch messages."}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={onRetry}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          ) : (
            <>
              {messages?.map((message) => (
                <MessageCard
                  key={message.id}
                  message={message}
                  isActiveFragment={
                    Boolean(
                      activeFragment &&
                        message.fragment &&
                        activeFragment.id === message.fragment.id,
                    )
                  }
                  onSelectFragment={onSelectFragment}
                />
              ))}

              {isProcessing && <MessageLoading activity={activity} />}
            </>
          )}
        </div>

        {hasUnread && (
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--text)] shadow-md transition-colors hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <ArrowDown className="h-3 w-3" />
            Scroll to latest
          </button>
        )}
      </div>

      <MessageForm
        projectId={projectId}
        onMessageSent={() => scrollToBottom("smooth")}
      />
    </div>
  );
}
