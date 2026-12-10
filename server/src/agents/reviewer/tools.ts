import { createReadFilesTool } from "../shared/tools";

export function createReviewerTools(sandboxId: string) {
  const readFilesTool = createReadFilesTool(sandboxId);

  return { readFilesTool };
}
