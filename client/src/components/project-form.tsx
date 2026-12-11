import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createProject, MAX_PROMPT_LENGTH } from "../lib/api";
import { cn } from "../lib/utils";

interface ProjectFormProps {
  value: string;
  onChange: (value: string) => void;
}

export function ProjectForm({ value, onChange }: ProjectFormProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const mutation = useMutation({
    mutationFn: (prompt: string) => createProject(prompt),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      navigate(`/projects/${project.id}`);
    },
    onError: (error) => {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create project. Please try again.";
      toast.error(message);
    },
  });

  // Auto-resize between 3 rows and ~8 rows
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 22;
    const minHeight = lineHeight * 3 + 8;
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
      toast.error("Please describe what you would like to build.");
      return;
    }

    if (isTooLong) {
      toast.error(
        `Prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters.`,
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
    <form
      onSubmit={handleSubmit}
      className={cn(
        "rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)] transition-colors duration-150 focus-within:border-[var(--border-strong)]",
      )}
    >
      <div className="px-4 pt-3.5 pb-2">
        <textarea
          ref={textareaRef}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={mutation.isPending}
          maxLength={MAX_PROMPT_LENGTH + 100}
          placeholder="What would you like to build?"
          aria-label="Application prompt"
          className="w-full resize-none border-0 bg-transparent text-[14px] leading-[22px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:opacity-60"
        />
      </div>

      <div className="flex items-center justify-between px-4 pb-3 pt-1">
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <span>
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              Cmd/Ctrl
            </kbd>{" "}
            +{" "}
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              Enter
            </kbd>{" "}
            to submit
          </span>
          {value.length > MAX_PROMPT_LENGTH - 300 && (
            <span
              className={cn(
                "tabular-nums",
                isTooLong ? "text-red-500 font-medium" : "text-[var(--text-muted)]",
              )}
            >
              {value.length}/{MAX_PROMPT_LENGTH}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          aria-label="Submit prompt"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
        >
          {mutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </button>
      </div>
    </form>
  );
}
