import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Inbox, RefreshCw } from "lucide-react";
import { listProjects } from "../lib/api";
import { formatRelativeTime } from "../lib/utils";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

export function ProjectsList() {
  const {
    data: projects,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["projects"],
    queryFn: listProjects,
  });

  return (
    <section aria-labelledby="recent-projects-heading" className="w-full">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2
            id="recent-projects-heading"
            className="text-[15px] font-semibold tracking-tight text-[var(--text)]"
          >
            Recent projects
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            Continue a build or start fresh above.
          </p>
        </div>

        {!isLoading && !isError && projects && (
          <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-muted)]">
            {projects.length} {projects.length === 1 ? "project" : "projects"}
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
        {isLoading ? (
          <div className="divide-y divide-[var(--border)]">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="flex items-center justify-between px-4 py-3.5"
              >
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-4 w-4 rounded-sm" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <AlertCircle className="mb-2.5 h-5 w-5 text-red-500" />
            <p className="text-sm font-medium text-[var(--text)]">
              Could not load projects
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)]">
              {error instanceof Error
                ? error.message
                : "There was a problem connecting to the server."}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              Retry
            </Button>
          </div>
        ) : !projects || projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <Inbox className="mb-2.5 h-5 w-5 text-[var(--text-muted)]" />
            <p className="text-sm font-medium text-[var(--text)]">
              No projects yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Describe an app above to create your first project.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  to={`/projects/${project.id}`}
                  className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors duration-150 hover:bg-[var(--surface-muted)] focus-visible:bg-[var(--surface-muted)] focus-visible:outline-none"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[var(--text)]">
                      {project.name}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                      Updated {formatRelativeTime(project.updatedAt)}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text)]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
