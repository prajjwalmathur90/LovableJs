import {
  Group,
  Panel,
  Separator,
  type GroupProps,
  type PanelProps,
  type SeparatorProps,
} from "react-resizable-panels";
import { cn } from "../../lib/utils";

export function ResizablePanelGroup({ className, ...props }: GroupProps) {
  return (
    <Group
      className={cn("flex h-full w-full min-h-0", className)}
      {...props}
    />
  );
}

export function ResizablePanel({ className, ...props }: PanelProps) {
  return <Panel className={cn("min-h-0 min-w-0", className)} {...props} />;
}

export function ResizableHandle({ className, ...props }: SeparatorProps) {
  return (
    <Separator
      className={cn(
        "relative flex w-px shrink-0 items-center justify-center bg-[var(--border)] transition-colors duration-150 hover:bg-[var(--border-strong)] data-[separator='active']:bg-[var(--primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]",
        "after:absolute after:inset-y-0 after:-left-1 after:-right-1 after:content-['']",
        className,
      )}
      {...props}
    />
  );
}
