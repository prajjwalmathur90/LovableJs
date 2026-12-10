import fs from "fs/promises";
import path from "path";
import { CommandExitError, FileType, Sandbox, type EntryInfo } from "e2b";
import { sandboxRoot } from "../config/constants";
import { env } from "../config/env";
import {
  getProjectById,
  updateProjectE2bSandboxId,
} from "../repositories/project.repository";
import { notFound } from "../utils/api-error";

export const SANDBOX_WORKDIR = "/home/user/app";
const COMPILE_SCRIPT_NAME = ".lovable-complie.mjs";
const COMPILE_SCRIPT_SOURCE_PATH = path.resolve(
  __dirname,
  "../../scripts/sandbox-compile-preview.mjs",
);

/*
|--------------------------------------------------------------------------
| TYPE DEFINITIONS
|--------------------------------------------------------------------------
*/

/**
 * Represents a collection of files.
 *
 * Key   -> Relative file path inside a sandbox.
 * Value -> Content of that file.
 *
 * Example:
 *
 * {
 *   "package.json": "{\"name\":\"demo\"}",
 *   "src/index.ts": "console.log('Hello World');",
 *   "README.md": "# My Project"
 * }
 *
 * This is an in-memory JavaScript object, not a directory itself.
 */
export type FileCollection = Record<string, string>;

/**
 * Represents a single file returned by readSandboxFiles().
 *
 * Example:
 *
 * {
 *   path: "src/index.ts",
 *   content: "console.log('Hello World');"
 * }
 */
export type FileEntry = {
  path: string;
  content: string;
};

/*
|--------------------------------------------------------------------------
| 1. GENERIC PATH VALIDATION
|--------------------------------------------------------------------------
*/

/**
 * Checks whether targetPath is strictly inside root.
 *
 * PURPOSE:
 * Prevent a filesystem operation from using a path that escapes
 * its intended parent directory.
 *
 * EXAMPLE:
 *
 * root:
 *   /app/sandboxes/demo
 *
 * targetPath:
 *   /app/sandboxes/demo/src/index.ts
 *
 * This target is inside root, so the check passes.
 *
 * But:
 *
 * targetPath:
 *   /app/private-data.txt
 *
 * This target is outside root, so the function throws an error.
 *
 * NOTE:
 * The current implementation rejects the root itself, too.
 */
function assertPathInsideRoot(
  root: string,
  targetPath: string,
  errorMessage = "Invalid path",
): void {
  // Convert both paths to absolute, normalized filesystem paths.
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(targetPath);

  // Calculate how to get from root to targetPath.
  //
  // Example:
  // root   = /app/sandboxes/demo
  // target = /app/sandboxes/demo/src/index.ts
  // result = src/index.ts
  //
  // If target is outside root, the relative path may begin with "../".
  const relative = path.relative(resolvedRoot, resolvedTarget);

  // Reject the path if:
  //
  // 1. relative is empty: targetPath equals root.
  // 2. relative starts with "..": the path may escape the root.
  // 3. relative is absolute: the paths could not be compared safely
  //    as an ordinary relative path.
  //
  // Important: startsWith("..") is overly broad. For example, a
  // legitimate child named "..notes" would also be rejected.
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(errorMessage);
  }
}

/**
 * Sandbox-specific wrapper around assertPathInsideRoot().
 *
 * Instead of repeatedly supplying sandboxRoot and an error message,
 * other functions can call this helper with just the sandbox path.
 *
 * Example:
 *
 * assertSandboxPathInsideRoot("/app/sandboxes/demo");
 */
function assertSandboxPathInsideRoot(sandboxPath: string): void {
  assertPathInsideRoot(sandboxRoot, sandboxPath, "Invalid sandbox ID");
}

/*
|--------------------------------------------------------------------------
| 2. RELATIVE FILE PATH SANITIZATION
|--------------------------------------------------------------------------
*/

/**
 * Cleans a file path supplied by a caller.
 *
 * PURPOSE:
 * Normalize path separators and remove "." and ".." segments
 * before the path is resolved against a sandbox directory.
 *
 * EXAMPLE:
 *
 * Input:
 *   src\components\Button.tsx
 *
 * The separators are normalized and the resulting relative path
 * is equivalent to:
 *   src/components/Button.tsx
 *
 * Another example:
 *
 * Input:
 *   ../../etc/passwd
 *
 * Output:
 *   etc/passwd
 *
 * Notice that this function removes traversal segments instead of
 * rejecting the entire input.
 *
 * IMPORTANT:
 * Sanitization alone is not a complete filesystem security boundary.
 * Callers must also validate the resolved destination.
 */
function sanitizeSandboxRelativePath(relativePath: string): string {
  // Reject values that are not strings.
  // Runtime checks are useful even when TypeScript declares a string
  // because external input can be malformed.
  if (typeof relativePath !== "string") {
    throw new Error("Invalid file path");
  }

  // Remove an initial Windows drive prefix, such as "C:\" or "D:".
  //
  // Example:
  // C:\Users\student\index.ts
  // becomes approximately:
  // Users\student\index.ts
  const withoutDrive = relativePath.replace(/^[a-zA-Z]:[/\\]*/, "");

  // Remove leading forward or backward slashes.
  //
  // Example:
  // /src/index.ts -> src/index.ts
  const withoutLeadingSlashes = withoutDrive.replace(/^[/\\]+/, "");

  // Normalize the path and split it into individual segments.
  const segments = withoutLeadingSlashes
    // Convert Windows backslashes to forward slashes.
    .replace(/\\/g, "/")

    // Split the path into individual segments.
    // "src/index.ts" -> ["src", "index.ts"]
    .split("/")

    // Remove empty segments produced by repeated separators.
    .filter((segment) => segment.length > 0);

  // Store the accepted path segments here.
  const safeSegments: string[] = [];

  // Examine every segment independently.
  for (const segment of segments) {
    // Skip the current-directory and parent-directory segments.
    if (segment === "." || segment === "..") {
      continue;
    }

    // Keep ordinary directory and file names.
    safeSegments.push(segment);
  }

  // Join the segments using the separator for the current OS.
  //
  // On Linux/macOS: /
  // On Windows:     \
  const cleaned = safeSegments.join(path.sep);

  // If every segment was removed, there is no usable path.
  if (!cleaned) {
    throw new Error("Invalid file path");
  }

  // Return the cleaned relative path.
  return cleaned;
}

/**
 * Converts a relative sandbox path into an absolute POSIX path inside SANDBOX_WORKDIR.
 */
export function toSandboxAbsolute(relativePath: string): string {
  const sanitized = sanitizeSandboxRelativePath(relativePath).replace(
    /\\/g,
    "/",
  );
  const absolutePath = path.posix.resolve(SANDBOX_WORKDIR, sanitized);
  const relative = path.posix.relative(SANDBOX_WORKDIR, absolutePath);

  if (
    !relative ||
    relative.startsWith("..") ||
    path.posix.isAbsolute(relative)
  ) {
    throw new Error(`Invalid sandbox path: ${relativePath}`);
  }

  return absolutePath;
}

function getE2bConnectOpts(): { apiKey: string } | undefined {
  return env.E2B_API_KEY ? { apiKey: env.E2B_API_KEY } : undefined;
}

async function createAndBindProjectSandbox(
  projectId: string,
): Promise<Sandbox> {
  if (!env.E2B_API_KEY) {
    throw new Error("E2B_API_KEY is not configured");
  }

  const sandbox = await Sandbox.create({ apiKey: env.E2B_API_KEY });

  try {
    const updated = await updateProjectE2bSandboxId(
      projectId,
      sandbox.sandboxId,
    );
    if (!updated) {
      throw new Error("Project not found!");
    }

    await bootstrapSandbox(sandbox);
    return sandbox;
  } catch (error) {
    await sandbox.kill().catch(() => {});
    throw error;
  }
}

async function findExistingE2bSandbox(
  sandboxId: string,
): Promise<Sandbox | null> {
  if (!sandboxId || typeof sandboxId !== "string" || !sandboxId.trim()) {
    throw new Error("Invalid sandbox ID");
  }

  const project = await getProjectById(sandboxId);

  if (project) {
    if (!project.e2bSandboxId) {
      return null;
    }
    return await Sandbox.connect(project.e2bSandboxId, getE2bConnectOpts());
  }

  return await Sandbox.connect(sandboxId, getE2bConnectOpts());
}

async function resolveE2bSandbox(
  sandboxId: string,
  createIfMissing: boolean,
): Promise<Sandbox> {
  const existing = await findExistingE2bSandbox(sandboxId);

  if (existing) {
    if (createIfMissing) {
      await ensureSandboxReady(existing);
    }
    return existing;
  }

  if (!createIfMissing) {
    throw new Error("Sandbox is not provisioned for this project");
  }

  return await createAndBindProjectSandbox(sandboxId);
}

/**
 * Ensures an E2B sandbox exists for the given project, creating and persisting one if missing.
 */
export async function provisionProjectSandbox(
  projectId: string,
): Promise<string> {
  const project = await getProjectById(projectId);
  if (!project) {
    throw notFound("Project not found");
  }

  if (project.e2bSandboxId) {
    const sandbox = await Sandbox.connect(
      project.e2bSandboxId,
      getE2bConnectOpts(),
    );
    await ensureSandboxReady(sandbox);
    return project.e2bSandboxId;
  }

  const sandbox = await createAndBindProjectSandbox(project.id);
  return sandbox.sandboxId;
}

async function ensureSandboxReady(sandbox: Sandbox): Promise<void> {
  try {
    await sandbox.files.read(
      path.posix.join(SANDBOX_WORKDIR, COMPILE_SCRIPT_NAME),
    );
  } catch {
    await bootstrapSandbox(sandbox);
  }
}

/**
 * Initializes the E2B sandbox working directory, uploads the preview compiler script,
 * and installs required React, esbuild, and Lucide dependencies.
 */
export async function bootstrapSandbox(sandbox: Sandbox): Promise<void> {
  const mkdirResult = await sandbox.commands.run(
    `mkdir -p "${SANDBOX_WORKDIR}"`,
  );
  if (mkdirResult.exitCode !== 0) {
    throw new Error(
      `Failed to create sandbox working directory: ${mkdirResult.stderr || mkdirResult.error || `exit code ${mkdirResult.exitCode}`}`,
    );
  }

  const compileScript = await fs.readFile(COMPILE_SCRIPT_SOURCE_PATH, "utf8");
  const targetScriptPath = path.posix.join(
    SANDBOX_WORKDIR,
    COMPILE_SCRIPT_NAME,
  );
  await sandbox.files.write(targetScriptPath, compileScript);

  const installResult = await sandbox.commands.run(
    "npm install --no-audit --no-fund react react-dom esbuild lucide-react",
    {
      cwd: SANDBOX_WORKDIR,
      timeoutMs: 120_000,
    },
  );
  if (installResult.exitCode !== 0) {
    throw new Error(
      `Failed to install sandbox packages: ${installResult.stderr || installResult.error || `exit code ${installResult.exitCode}`}`,
    );
  }
}

/*
|--------------------------------------------------------------------------
| 3. VALIDATE A SANDBOX ID
|--------------------------------------------------------------------------
*/

/**
 * Validates a sandbox ID and returns its absolute directory path.
 *
 * PURPOSE:
 * Make sure the supplied ID is acceptable before using it to
 * construct a filesystem path.
 *
 * EXAMPLE:
 *
 * If:
 *   sandboxRoot = "/app/sandboxes"
 *   sandboxId   = "demo"
 *
 * Returns:
 *   "/app/sandboxes/demo"
 *
 * IMPORTANT:
 * This function calculates and validates a path.
 * It does NOT create a directory.
 */
export function validateSandboxId(sandboxId: string): string {
  // Reject empty, malformed, or absolute IDs.
  if (
    !sandboxId ||
    typeof sandboxId !== "string" ||
    !sandboxId.trim() ||
    sandboxId === "." ||
    sandboxId.includes("..") ||
    path.isAbsolute(sandboxId)
  ) {
    throw new Error("Invalid sandbox ID");
  }

  // Construct the absolute sandbox directory path.
  const sandboxPath = path.resolve(sandboxRoot, sandboxId);

  // Verify that the calculated path is beneath sandboxRoot.
  assertSandboxPathInsideRoot(sandboxPath);

  // Return the path without creating anything on disk.
  return sandboxPath;
}

/*
|--------------------------------------------------------------------------
| 4. ENSURE THAT A SANDBOX DIRECTORY EXISTS
|--------------------------------------------------------------------------
*/

/**
 * Validates a sandbox ID and ensures that its directory exists.
 *
 * PURPOSE:
 * Create a sandbox directory if it doesn't already exist.
 *
 * EXAMPLE:
 *
 * const directory = await ensureSandbox("demo");
 *
 * The returned value might be:
 *   "/app/sandboxes/demo"
 *
 * If the directory doesn't exist, it is created.
 * If it already exists, mkdir() succeeds without creating a duplicate.
 */
export async function ensureSandbox(sandboxId: string): Promise<string> {
  // Validate the ID and calculate the absolute path.
  const sandboxPath = validateSandboxId(sandboxId);

  // Create the directory if needed.
  //
  // recursive: true also creates any missing parent directories
  // and allows the target directory to already exist.
  await fs.mkdir(sandboxPath, { recursive: true });

  // Return the absolute path to the sandbox directory.
  return sandboxPath;
}

/*
|--------------------------------------------------------------------------
| 5. WRITE MULTIPLE FILES INTO A SANDBOX
|--------------------------------------------------------------------------
*/

/**
 * Writes files from a FileCollection into a sandbox.
 *
 * PURPOSE:
 * Convert an in-memory collection of relative paths and file
 * contents into actual files and directories on disk.
 *
 * EXAMPLE:
 *
 * await writeSandboxFiles("demo", {
 *   "README.md": "# Demo Project",
 *   "src/index.ts": "console.log('Hello World');"
 * });
 *
 * This writes README.md and src/index.ts inside the demo sandbox.
 *
 * Existing files with the same paths are normally overwritten.
 *
 * RETURNS:
 * The absolute path to the sandbox directory.
 */
export async function writeSandboxFiles(
  sandboxId: string,
  fileCollection: FileCollection,
): Promise<string> {
  const sandbox = await resolveE2bSandbox(sandboxId, true);

  if (!fileCollection || typeof fileCollection !== "object") {
    return SANDBOX_WORKDIR;
  }

  const entries = Object.entries(fileCollection).map(
    ([relativePath, content]) => ({
      path: toSandboxAbsolute(relativePath),
      data: content,
    }),
  );

  if (entries.length > 0) {
    await sandbox.files.write(entries);
  }

  return SANDBOX_WORKDIR;
}

/*
|--------------------------------------------------------------------------
| 6. READ SPECIFIC FILES FROM A SANDBOX
|--------------------------------------------------------------------------
*/

/**
 * Reads only the files requested by the caller.
 *
 * PURPOSE:
 * Retrieve the contents of selected files without scanning
 * the entire project.
 *
 * EXAMPLE:
 *
 * const result = await readSandboxFiles("demo", [
 *   "README.md",
 *   "src/index.ts"
 * ]);
 *
 * Example result:
 *
 * [
 *   { path: "README.md", content: "# Demo Project" },
 *   { path: "src/index.ts", content: "console.log('Hello World');" }
 * ]
 *
 * If a requested file cannot be read, the error propagates to the caller.
 */
export async function readSandboxFiles(
  sandboxId: string,
  filePaths: string[],
): Promise<FileEntry[]> {
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    return [];
  }

  const sandbox = await resolveE2bSandbox(sandboxId, false);

  return await Promise.all(
    filePaths.map(async (rawPath) => {
      const absPath = toSandboxAbsolute(rawPath);
      const content = await sandbox.files.read(absPath);

      return {
        path: path.posix.relative(SANDBOX_WORKDIR, absPath),
        content,
      };
    }),
  );
}

/*
|--------------------------------------------------------------------------
| 7. DIRECTORY AND FILE FILTERS FOR PROJECT COLLECTION
|--------------------------------------------------------------------------
*/

// Directory names that readSandboxTree() must not explore.
const SKIP_DIRS = new Set([
  "node_modules", // Installed dependencies
  "dist", // Common build output
  "build", // Common build output
  "out", // Common generated output
  "target", // Common build output
  "tmp", // Temporary data
  "temp", // Temporary data
  "cache", // Cached data
  ".git", // Git repository metadata
]);

// File names that readSandboxTree() must not collect.
const SKIP_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  ".DS_Store",
  "Thumbs.db",
  COMPILE_SCRIPT_NAME,
]);

// Maximum size allowed for an individual file.
// 1024 * 1024 * 10 = 10,485,760 bytes = 10 MiB.
const MAX_TRACKED_BYTE_SIZE = 1024 * 1024 * 10;

/*
|--------------------------------------------------------------------------
| 8. READ THE ENTIRE SANDBOX TREE
|--------------------------------------------------------------------------
*/

/**
 * Recursively explores a sandbox and collects eligible files.
 *
 * PURPOSE:
 * Discover files automatically when the caller does not already
 * know their paths.
 *
 * Unlike readSandboxFiles(), this function scans directories.
 *
 * EXAMPLE:
 *
 * const allFiles = await readSandboxTree("demo");
 *
 * Possible result:
 *
 * {
 *   "package.json": "{\"name\":\"demo\"}",
 *   "README.md": "# Demo Project",
 *   "src/index.ts": "console.log('Hello World');"
 * }
 *
 * The function skips configured directories, configured filenames,
 * symbolic links, files larger than 10 MiB, and entries that cause
 * certain filesystem operations to fail.
 */
export async function readSandboxTree(
  sandboxId: string,
): Promise<FileCollection> {
  const sandbox = await findExistingE2bSandbox(sandboxId);
  if (!sandbox) {
    return {};
  }

  const files: FileCollection = {};

  const walk = async (current: string): Promise<void> => {
    let entries: EntryInfo[] = [];

    try {
      entries = await sandbox.files.list(current);
    } catch {
      return;
    }

    const dirsToVisit: string[] = [];
    const filesToRead: { relativePosix: string; fullPath: string }[] = [];

    for (const entry of entries) {
      if (entry.type === FileType.SYMLINK || entry.symlinkTarget) {
        continue;
      }

      if (entry.type === FileType.DIR) {
        if (!SKIP_DIRS.has(entry.name)) {
          dirsToVisit.push(entry.path);
        }
        continue;
      }

      if (entry.type !== FileType.FILE || SKIP_FILES.has(entry.name)) {
        continue;
      }

      if (entry.size > MAX_TRACKED_BYTE_SIZE) {
        continue;
      }

      const relativePosix = path.posix.relative(SANDBOX_WORKDIR, entry.path);
      if (
        !relativePosix ||
        relativePosix.startsWith("..") ||
        path.posix.isAbsolute(relativePosix)
      ) {
        continue;
      }

      filesToRead.push({ relativePosix, fullPath: entry.path });
    }

    await Promise.all([
      ...filesToRead.map(async ({ relativePosix, fullPath }) => {
        try {
          files[relativePosix] = await sandbox.files.read(fullPath);
        } catch {
          // Skip files that cannot be read.
        }
      }),
      ...dirsToVisit.map((dirPath) => walk(dirPath)),
    ]);
  };

  await walk(SANDBOX_WORKDIR);

  return files;
}

/*
|--------------------------------------------------------------------------
| 9. EXECUTE SHELL COMMANDS IN A SANDBOX
|--------------------------------------------------------------------------
*/

// Maximum execution time allowed for a command before terminating it.
// 60,000 milliseconds = 1 minute.
const SANDBOX_COMMAND_TIMEOUT_MS = 60_000;

/**
 * Formats standard output and standard error from a successful execution.
 *
 * PURPOSE:
 * Provide a clean, human-readable summary of command output.
 * If stdout has text, it is returned; otherwise stderr is used.
 * If both streams are empty, a default placeholder is returned.
 *
 * EXAMPLE:
 *
 * formatCommandSuccess("Build complete\n", "");
 * // Returns: "Build complete"
 */
function formatCommandSuccess(stdout: string, stderr: string): string {
  // Trim leading and trailing whitespace from both streams.
  const trimmedStdout = stdout.trim();
  const trimmedStderr = stderr.trim();

  // Return standard output if present.
  if (trimmedStdout) return trimmedStdout;

  // Otherwise, return standard error if present.
  if (trimmedStderr) return trimmedStderr;

  // Fallback when the command produced no output.
  return "no output";
}

/**
 * Formats an error message along with captured stdout and stderr streams.
 *
 * PURPOSE:
 * Ensure callers receive complete diagnostics when a command fails,
 * including the core error description and any partial output emitted
 * before termination.
 *
 * EXAMPLE:
 *
 * formatCommandFailure("Command failed", "Building...", "Syntax error");
 * // Returns:
 * // "Error: Command failed\n\nstdout:\nBuilding...\n\nstderr:\nSyntax error"
 */
function formatCommandFailure(
  message: string,
  stdout = "",
  stderr = "",
): string {
  // Start with the main error explanation.
  const parts = [`Error: ${message}`];

  // Trim whitespace from output streams.
  const trimmedStdout = stdout.trim();
  const trimmedStderr = stderr.trim();

  // Append stdout details if present.
  if (trimmedStdout) parts.push(`stdout:\n${trimmedStdout}`);

  // Append stderr details if present.
  if (trimmedStderr) parts.push(`stderr:\n${trimmedStderr}`);

  // Combine error and outputs separated by double newlines.
  return parts.join("\n\n");
}

export async function runSandboxCommand(
  sandboxId: string,
  command: string,
): Promise<string> {
  try {
    const sandbox = await resolveE2bSandbox(sandboxId, true);

    const result = await sandbox.commands.run(command, {
      cwd: SANDBOX_WORKDIR,
      timeoutMs: SANDBOX_COMMAND_TIMEOUT_MS,
    });

    if (result.exitCode !== 0) {
      return formatCommandFailure(
        result.error || `Command exited with code ${result.exitCode}`,
        result.stdout,
        result.stderr,
      );
    }

    return formatCommandSuccess(result.stdout, result.stderr);
  } catch (error) {
    if (error instanceof CommandExitError) {
      return formatCommandFailure(
        error.error || error.message,
        error.stdout,
        error.stderr,
      );
    }

    return formatCommandFailure(
      error instanceof Error ? error.message : String(error),
    );
  }
}

/*
|--------------------------------------------------------------------------
| 10. COMPILE SANDBOX ENTRYPOINT INTO PREVIEW HTML
|--------------------------------------------------------------------------
*/

/**
 * Bundles a sandbox React project inside E2B using the bootstrapped compile script
 * and returns self-contained HTML ready to be rendered in a browser preview.
 */
export async function compileSandbox(sandboxId: string): Promise<string> {
  const sandbox = await findExistingE2bSandbox(sandboxId);
  if (!sandbox) {
    throw new Error(
      "No entry file found in sandbox: project sandbox is not provisioned",
    );
  }

  await ensureSandboxReady(sandbox);

  try {
    const result = await sandbox.commands.run(`node "${COMPILE_SCRIPT_NAME}"`, {
      cwd: SANDBOX_WORKDIR,
      timeoutMs: SANDBOX_COMMAND_TIMEOUT_MS,
    });

    if (result.exitCode !== 0) {
      throw new Error(
        result.stderr.trim() ||
          result.stdout.trim() ||
          result.error ||
          `Preview compile failed with exit code ${result.exitCode}`,
      );
    }

    return result.stdout;
  } catch (error) {
    if (error instanceof CommandExitError) {
      throw new Error(
        error.stderr?.trim() ||
          error.stdout?.trim() ||
          error.error ||
          error.message,
      );
    }

    throw error;
  }
}
