import { useEffect, useMemo, useState } from "react";
import { ChevronDown, FileCode2, FolderTree } from "lucide-react";
import type { FileCollection } from "../types";
import { CodeView } from "./code-view";
import { buildFileTree, getSortedFilePaths, TreeView } from "./tree-view";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "./ui/resizable";

interface FileExplorerProps {
  files: FileCollection;
}

function pickInitialFile(sortedPaths: string[]): string | null {
  if (sortedPaths.length === 0) return null;
  if (sortedPaths.includes("src/App.tsx")) return "src/App.tsx";
  return sortedPaths[0];
}

export function FileExplorer({ files }: FileExplorerProps) {
  const tree = useMemo(() => buildFileTree(files), [files]);
  const sortedPaths = useMemo(() => getSortedFilePaths(files), [files]);

  const [selectedPath, setSelectedPath] = useState<string | null>(() =>
    pickInitialFile(sortedPaths),
  );
  const [mobileFilesOpen, setMobileFilesOpen] = useState(false);

  // Synchronize selectedPath when switching fragments or receiving updated files
  useEffect(() => {
    if (sortedPaths.length === 0) {
      setSelectedPath(null);
      return;
    }
    if (selectedPath && Object.prototype.hasOwnProperty.call(files, selectedPath)) {
      return;
    }
    setSelectedPath(pickInitialFile(sortedPaths));
  }, [files, sortedPaths, selectedPath]);

  if (sortedPaths.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <FileCode2 className="mb-2 h-5 w-5 text-[var(--text-muted)]" />
        <p className="text-sm font-medium text-[var(--text)]">
          No source files yet
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Generated files will appear here once the build finishes.
        </p>
      </div>
    );
  }

  const activePath =
    selectedPath && Object.prototype.hasOwnProperty.call(files, selectedPath)
      ? selectedPath
      : pickInitialFile(sortedPaths)!;
  const activeCode = files[activePath] ?? "";

  return (
    <div className="h-full min-h-0">
      {/* Desktop: Resizable 30% / 70% split */}
      <div className="hidden h-full min-h-0 md:block">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel
            defaultSize="30%"
            minSize="18%"
            maxSize="50%"
            className="flex flex-col bg-[var(--surface)]"
          >
            <div className="flex h-10 shrink-0 items-center border-b border-[var(--border)] px-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Files
              </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <TreeView
                nodes={tree}
                selectedPath={activePath}
                onSelectFile={setSelectedPath}
              />
            </div>
          </ResizablePanel>

          <ResizableHandle />

          <ResizablePanel defaultSize="70%" minSize="45%">
            <CodeView filePath={activePath} code={activeCode} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* Mobile: Collapsible file drawer above code viewer */}
      <div className="flex h-full min-h-0 flex-col md:hidden">
        <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => setMobileFilesOpen((prev) => !prev)}
            className="flex h-10 w-full items-center justify-between px-3 text-xs font-medium text-[var(--text)] cursor-pointer"
          >
            <span className="flex min-w-0 items-center gap-2">
              <FolderTree className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <span className="truncate font-mono">{activePath}</span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
                mobileFilesOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {mobileFilesOpen && (
            <div className="max-h-56 overflow-y-auto border-t border-[var(--border)] bg-[var(--bg)]">
              <TreeView
                nodes={tree}
                selectedPath={activePath}
                onSelectFile={(path) => {
                  setSelectedPath(path);
                  setMobileFilesOpen(false);
                }}
              />
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0">
          <CodeView filePath={activePath} code={activeCode} />
        </div>
      </div>
    </div>
  );
}
