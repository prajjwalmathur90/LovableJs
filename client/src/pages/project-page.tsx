import { useParams, Navigate } from "react-router-dom";
import { ProjectView } from "../components/project-view";

export function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();

  if (!projectId) {
    return <Navigate to="/" replace />;
  }

  return <ProjectView projectId={projectId} />;
}
