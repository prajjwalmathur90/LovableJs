import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { resolveAbsolutePreviewUrl, resolvePreviewUrl } from "../lib/api";
import type { Fragment } from "../types";
import { Hint } from "./hint";
import { Button } from "./ui/button";

interface FragmentWebProps {
  fragment: Fragment;
}

export function FragmentWeb({ fragment }: FragmentWebProps) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const previewSrc = resolvePreviewUrl(fragment.sandboxUrl);
  const absoluteUrl = resolveAbsolutePreviewUrl(fragment.sandboxUrl);

  useEffect(() => {
    setIsLoading(Boolean(previewSrc));
    setHasError(false);
  }, [fragment.id, previewSrc, refreshKey]);

  const handleRefresh = () => {
    setIsLoading(true);
    setHasError(false);
    setRefreshKey((k) => k + 1);
  };

  const handleCopyUrl = async () => {
    if (!absoluteUrl) return;
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setCopied(true);
      toast.success("Preview URL copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy URL. Please check clipboard permissions.");
    }
  };

  if (!previewSrc) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="mb-2 h-5 w-5 text-[var(--text-muted)]" />
        <p className="text-sm font-medium text-[var(--text)]">
          Preview URL unavailable
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          This fragment does not have a sandbox preview URL yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3">
        <Hint label="Click to refresh">
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh preview"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </Hint>

        <Hint label="Click to copy" className="min-w-0 flex-1">
          <button
            type="button"
            onClick={handleCopyUrl}
            aria-label="Copy preview URL"
            className="flex h-7 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-left text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
          >
            <span className="truncate font-mono text-[11px]">
              {absoluteUrl}
            </span>
            {copied ? (
              <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 shrink-0 opacity-70" />
            )}
          </button>
        </Hint>

        <Hint label="Open in a new tab">
          <a
            href={absoluteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open preview in new tab"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </Hint>
      </div>

      <div className="relative flex-1 min-h-0 bg-white">
        {isLoading && !hasError && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-white/80">
            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Loading preview…</span>
            </div>
          </div>
        )}

        {hasError ? (
          <div className="flex h-full flex-col items-center justify-center bg-[var(--bg)] p-6 text-center">
            <AlertCircle className="mb-2 h-5 w-5 text-red-500" />
            <p className="text-sm font-medium text-[var(--text)]">
              Preview failed to load
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              The sandbox preview could not be rendered right now.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={handleRefresh}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload preview
            </Button>
          </div>
        ) : (
          <iframe
            key={`${fragment.id}-${refreshKey}`}
            src={previewSrc}
            title={fragment.title || "Application preview"}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            className="h-full w-full border-0 bg-white"
          />
        )}
      </div>
    </div>
  );
}
