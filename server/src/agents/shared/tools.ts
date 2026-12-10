import { tool } from "langchain";
import { z } from "zod";
import { readSandboxFiles } from "../../lib/sandbox";

export function createReadFilesTool(sandboxId: string) {
  return tool(
    async ({ files: filePaths }) => {
      try {
        const entries = await readSandboxFiles(sandboxId, filePaths);
        return JSON.stringify(entries);
      } catch (error) {
        return `Error reading files: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
    {
      name: "readFiles",
      description: "Read the contents of one or more files in the sandbox",
      schema: z.object({
        files: z
          .array(z.string())
          .describe("Relative file paths to read from the sandbox"),
      }),
    },
  );
}
