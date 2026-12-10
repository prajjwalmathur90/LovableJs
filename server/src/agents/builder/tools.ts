import { tool } from "langchain";
import { z } from "zod";
import {
  FileCollection,
  readSandboxFiles,
  runSandboxCommand,
  writeSandboxFiles,
} from "../../lib/sandbox";

export function createBuilderTools(
  sandBoxId: string,
  files: FileCollection,
  onWrite: () => void,
) {
  const terminalTools = tool(
    async ({ command }) => runSandboxCommand(sandBoxId, command),
    {
      name: "terminal",
      description:
        'Run a shell command in the sandbox. Use "npm install <package> --yes" for package installation',
      schema: z.object({
        command: z.string().describe("The command to run in the sandbox"),
      }),
    },
  );

  const readFilesTool = tool(
    async ({ files: filePaths }) => {
      try {
        const entries = await readSandboxFiles(sandBoxId, filePaths);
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

  const createOrUpdateFilesTool = tool(
    async ({ files: entries }) => {
      try {
        const updates: FileCollection = {};
        for (const entry of entries) {
          const normalizedPath = entry.path
            .replace(/^\/+/, "")
            .replace(/\\/g, "/");
          updates[normalizedPath] = entry.content;
        }

        await writeSandboxFiles(sandBoxId, updates);
        Object.assign(files, updates);
        onWrite();

        const writtenPaths = Object.keys(updates);
        return `Created/updated ${writtenPaths.length} file(s): ${writtenPaths.join(", ")}`;
      } catch (error) {
        return `Error writing files: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
    {
      name: "createOrUpdateFiles",
      description:
        "Create or update one or more files in the sandbox using relative file paths",
      schema: z.object({
        files: z
          .array(
            z.object({
              path: z
                .string()
                .describe(
                  'Relative file path in the sandbox (e.g. "src/App.tsx")',
                ),
              content: z.string().describe("Full file content to write"),
            }),
          )
          .min(1)
          .describe("List of files to create or update"),
      }),
    },
  );

  return { terminalTools, readFilesTool, createOrUpdateFilesTool };
}
