import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createProjectMessage, MAX_PROMPT_LENGTH } from "../lib/api";

interface MessageFormProps {
  projectId: string;
  onMessageSent?: () => void;
}

export function MessageForm({ projectId, onMessageSent }: MessageFormProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (content: string) => createProjectMessage(projectId, content),
    onSuccess: () => {
      setValue("");
      queryClient.invalidateQueries({ queryKey: ["messages", projectId] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      onMessageSent?.();
    },
    onError: (error) => {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to send message. Please try again.";
      toast.error(message);
    },
  });

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 21;
    const minHeight = lineHeight * 2 + 8;
    const maxHeight = lineHeight * 8 + 8;
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value]);

  const trimmed = value.trim();
  const isTooLong = value.length > MAX_PROMPT_LENGTH;
  const canSubmit = trimmed.length > 0 && !isTooLong && !mutation.isPending;

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    if (mutation.isPending) return;

    if (!trimmed) {
      toast.error("Please enter a message.");
      return;
    }

    if (isTooLong) {
      toast.error(
        `Message exceeds maximum length of ${MAX_PROMPT_LENGTH} characters.`,
      );
      return;
    }

    mutation.mutate(trimmed);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="shrink-0 border-t border-[var(--border)] bg-[var(--bg)] p-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] transition-colors focus-within:border-[var(--border-strong)]"
      >
        <div className="px-3.5 pt-2.5 pb-1">
          <textarea
            ref={textareaRef}
            rows={2}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={mutation.isPending}
            maxLength={MAX_PROMPT_LENGTH + 100}
            placeholder="What would you like to build?"
            aria-label="Follow-up prompt"
            className="w-full resize-none border-0 bg-transparent text-[13px] leading-[21px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center justify-between px-3.5 pb-2.5 pt-1">
          <span className="text-[11px] text-[var(--text-muted)]">
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-0.5 font-mono text-[10px]">
              Cmd/Ctrl
            </kbd>{" "}
            +{" "}
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1 py-0.5 font-mono text-[10px]">
              Enter
            </kbd>
          </span>

          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Send message"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
          >
            {mutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
