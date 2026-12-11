import { Fragment, useMemo, useState, type ReactNode } from "react";
import Prism from "prismjs";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-typescript";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-json";
import "prismjs/components/prism-css";
import "prismjs/components/prism-markup";
import "prismjs/components/prism-markdown";
import "prismjs/components/prism-yaml";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-bash";
import { Check, ChevronRight, Copy } from "lucide-react";
import { toast } from "sonner";
import { Hint } from "./hint";

const EXTENSION_LANGUAGE_MAP: Record<string, string> = {
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  tsx: "tsx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  json: "json",
  css: "css",
  html: "markup",
  htm: "markup",
  svg: "markup",
  xml: "markup",
  md: "markdown",
  mdx: "markdown",
  yml: "yaml",
  yaml: "yaml",
  sql: "sql",
  sh: "bash",
  bash: "bash",
};

function getLanguageForPath(filePath: string): string | null {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_LANGUAGE_MAP[ext] ?? null;
}

const TOKEN_STYLE_MAP: Record<string, string> = {
  comment: "text-[var(--tok-comment)] italic",
  prolog: "text-[var(--tok-comment)]",
  doctype: "text-[var(--tok-comment)]",
  cdata: "text-[var(--tok-comment)]",
  keyword: "text-[var(--tok-keyword)]",
  builtin: "text-[var(--tok-keyword)]",
  boolean: "text-[var(--tok-number)]",
  number: "text-[var(--tok-number)]",
  string: "text-[var(--tok-string)]",
  char: "text-[var(--tok-string)]",
  "template-string": "text-[var(--tok-string)]",
  function: "text-[var(--tok-function)]",
  "class-name": "text-[var(--tok-function)]",
  operator: "text-[var(--tok-operator)]",
  punctuation: "text-[var(--tok-punctuation)]",
  tag: "text-[var(--tok-tag)]",
  "attr-name": "text-[var(--tok-attr)]",
  "attr-value": "text-[var(--tok-string)]",
  property: "text-[var(--tok-attr)]",
};

function renderPrismTokens(
  tokens: (string | Prism.Token)[],
  keyPrefix = "t",
): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (typeof token === "string") {
      return <Fragment key={key}>{token}</Fragment>;
    }

    const colorClass = TOKEN_STYLE_MAP[token.type] ?? "";
    const content = Array.isArray(token.content)
      ? renderPrismTokens(token.content, key)
      : typeof token.content === "string"
        ? token.content
        : renderPrismTokens([token.content], key);

    return (
      <span key={key} className={colorClass}>
        {content}
      </span>
    );
  });
}

function FileBreadcrumb({ filePath }: { filePath: string }) {
  const segments = filePath.split("/").filter(Boolean);
  const collapsed =
    segments.length > 3
      ? [segments[0], "…", ...segments.slice(-2)]
      : segments;

  return (
    <nav
      aria-label="File path"
      className="flex min-w-0 items-center gap-1 text-xs text-[var(--text-muted)]"
    >
      {collapsed.map((segment, idx) => {
        const isLast = idx === collapsed.length - 1;
        return (
          <Fragment key={`${idx}-${segment}`}>
            {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />}
            <span
              className={
                isLast
                  ? "truncate font-mono font-medium text-[var(--text)]"
                  : "truncate font-mono"
              }
            >
              {segment}
            </span>
          </Fragment>
        );
      })}
    </nav>
  );
}

interface CodeViewProps {
  filePath: string;
  code: string;
}

export function CodeView({ filePath, code }: CodeViewProps) {
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(() => {
    const lang = getLanguageForPath(filePath);
    const grammar = lang ? Prism.languages[lang] : undefined;
    if (!grammar) {
      return code;
    }
    const tokens = Prism.tokenize(code, grammar);
    return renderPrismTokens(tokens);
  }, [code, filePath]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("File contents copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy code. Please check clipboard permissions.");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--code-bg)]">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3">
        <FileBreadcrumb filePath={filePath} />

        <Hint label="Copy file contents">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy file contents"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </Hint>
      </div>

      <div className="flex-1 min-h-0 overflow-auto p-4">
        <pre className="m-0 font-mono text-[12.5px] leading-[1.6] text-[var(--text)] whitespace-pre">
          <code>{highlighted}</code>
        </pre>
      </div>
    </div>
  );
}
