import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
} from "lucide-react";
import { cn } from "../lib/utils";
import type { FileCollection } from "../types";

export interface TreeNode {
  name: string;
  path: string;
  type: "folder" | "file";
  children: TreeNode[];
}

export function buildFileTree(files: FileCollection): TreeNode[] {
  const root: TreeNode[] = [];

  for (const rawPath of Object.keys(files)) {
    const cleanPath = rawPath.replace(/^\/+/, "").replace(/\\/g, "/");
    if (!cleanPath) continue;
    const segments = cleanPath.split("/").filter(Boolean);

    let currentLevel = root;
    let currentPath = "";

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isFile = i === segments.length - 1;

      let existing = currentLevel.find(
        (node) => node.name === segment && node.type === (isFile ? "file" : "folder"),
      );

      if (!existing) {
        existing = {
          name: segment,
          path: currentPath,
          type: isFile ? "file" : "folder",
          children: [],
        };
        currentLevel.push(existing);
      }

      currentLevel = existing.children;
    }
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    return nodes
      .map((node) => ({
        ...node,
        children: sortNodes(node.children),
      }))
      .sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === "folder" ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
  };

  return sortNodes(root);
}

export function getSortedFilePaths(files: FileCollection): string[] {
  const paths: string[] = [];
  const collect = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.type === "file") {
        paths.push(node.path);
      } else {
        collect(node.children);
      }
    }
  };
  collect(buildFileTree(files));
  return paths;
}

function FileIcon({ name }: { name: string }) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "json") {
    return <FileJson className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />;
  }
  if (["ts", "tsx", "js", "jsx", "css", "html"].includes(ext)) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />;
  }
  return <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />;
}

interface TreeViewProps {
  nodes: TreeNode[];
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
}

export function TreeView({
  nodes,
  selectedPath,
  onSelectFile,
}: TreeViewProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    for (const node of nodes) {
      if (node.type === "folder") initial.add(node.path);
    }
    return initial;
  });

  // Ensure ancestors of selectedPath stay expanded when selectedPath changes
  useEffect(() => {
    if (!selectedPath) return;
    const parts = selectedPath.split("/");
    if (parts.length <= 1) return;

    setExpanded((prev) => {
      const next = new Set(prev);
      let acc = "";
      let changed = false;
      for (let i = 0; i < parts.length - 1; i++) {
        acc = acc ? `${acc}/${parts[i]}` : parts[i];
        if (!next.has(acc)) {
          next.add(acc);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [selectedPath]);

  const toggleFolder = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  return (
    <div role="tree" className="py-1.5 select-none">
      {nodes.map((node) => (
        <TreeNodeRow
          key={node.path}
          node={node}
          depth={0}
          expanded={expanded}
          selectedPath={selectedPath}
          onToggleFolder={toggleFolder}
          onSelectFile={onSelectFile}
        />
      ))}
    </div>
  );
}

interface TreeNodeRowProps {
  node: TreeNode;
  depth: number;
  expanded: Set<string>;
  selectedPath: string | null;
  onToggleFolder: (path: string) => void;
  onSelectFile: (path: string) => void;
}

function TreeNodeRow({
  node,
  depth,
  expanded,
  selectedPath,
  onToggleFolder,
  onSelectFile,
}: TreeNodeRowProps) {
  const isFolder = node.type === "folder";
  const isOpen = isFolder && expanded.has(node.path);
  const isSelected = !isFolder && selectedPath === node.path;

  return (
    <div>
      <button
        type="button"
        role="treeitem"
        aria-expanded={isFolder ? isOpen : undefined}
        aria-selected={isSelected}
        onClick={() =>
          isFolder ? onToggleFolder(node.path) : onSelectFile(node.path)
        }
        style={{ paddingLeft: `${depth * 14 + 10}px` }}
        className={cn(
          "flex w-full items-center gap-1.5 py-1 pr-2.5 text-left text-[12.5px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--border-strong)]",
          isSelected
            ? "bg-[var(--surface-hover)] font-medium text-[var(--text)]"
            : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]",
        )}
      >
        {isFolder ? (
          <>
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
            )}
            {isOpen ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 opacity-80" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 opacity-80" />
            )}
          </>
        ) : (
          <>
            <span className="w-3.5 shrink-0" />
            <FileIcon name={node.name} />
          </>
        )}
        <span className="truncate">{node.name}</span>
      </button>

      {isFolder && isOpen && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.path}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              selectedPath={selectedPath}
              onToggleFolder={onToggleFolder}
              onSelectFile={onSelectFile}
            />
          ))}
        </div>
      )}
    </div>
  );
}
