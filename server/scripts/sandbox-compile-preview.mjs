import fs from "node:fs/promises";
import path from "node:path";
import * as esbuild from "esbuild";

const ENTRY_CANDIDATES = [
  "src/App.tsx",
  "src/App.jsx",
  "src/App.ts",
  "src/App.js",
  "app/page.tsx",
  "app/page.jsx",
  "src/app/page.tsx",
  "src/app/page.jsx",
  "App.tsx",
  "App.jsx",
  "App.ts",
  "App.js",
];

function assertInsideRoot(root, targetPath, errorMessage) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(targetPath);
  const relative = path.relative(resolvedRoot, resolvedTarget);

  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(errorMessage);
  }
}

async function findSandboxEntry(sandboxDir) {
  for (const candidate of ENTRY_CANDIDATES) {
    const candidatePath = path.resolve(sandboxDir, candidate);
    assertInsideRoot(sandboxDir, candidatePath, `Unsafe entry path: ${candidate}`);

    try {
      await fs.access(candidatePath);
      return candidate.replace(/\\/g, "/");
    } catch {
      // Candidate does not exist; check next entry path.
    }
  }

  throw new Error(
    `No entry file found in sandbox. Expected one of: ${ENTRY_CANDIDATES.join(", ")}`,
  );
}

function createBootstrapSource(entryRelative) {
  return `
import React from "react";
import { createRoot } from "react-dom/client";
import * as AppModule from "./${entryRelative}";

type AppExports = {
  default?: React.ComponentType;
  App?: React.ComponentType;
  Page?: React.ComponentType;
};

const exportsObj = AppModule as AppExports;
const AppComponent = exportsObj.default ?? exportsObj.App ?? exportsObj.Page;

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root container #root not found");
}
if (!AppComponent) {
  throw new Error("No React component exported from ./${entryRelative}");
}

createRoot(rootEl).render(React.createElement(AppComponent));
`;
}

export async function compileSandboxPreview(sandboxDir) {
  const entryRelative = await findSandboxEntry(sandboxDir);
  const bootstrapSource = createBootstrapSource(entryRelative);

  const result = await esbuild.build({
    absWorkingDir: sandboxDir,
    stdin: {
      contents: bootstrapSource,
      resolveDir: sandboxDir,
      loader: "tsx",
    },
    bundle: true,
    write: false,
    outfile: "bundle.js",
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    jsx: "automatic",
    nodePaths: [path.resolve(sandboxDir, "node_modules")],
    loader: {
      ".ts": "ts",
      ".tsx": "tsx",
      ".js": "js",
      ".jsx": "jsx",
      ".css": "css",
    },
    define: {
      "process.env.NODE_ENV": '"production"',
    },
  });

  const jsOutput = result.outputFiles.find((file) => file.path.endsWith(".js"));
  const cssOutputs = result.outputFiles.filter((file) =>
    file.path.endsWith(".css"),
  );

  const bundledJs = (jsOutput?.text ?? "").replace(/<\/script/gi, "<\\/script");
  const bundledCss = cssOutputs
    .map((file) => file.text)
    .join("\n")
    .replace(/<\/style/gi, "<\\/style");

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Sandbox Preview</title>
    <script src="https://cdn.tailwindcss.com"></script>
    ${bundledCss ? `<style>${bundledCss}</style>` : ""}
  </head>
  <body>
    <div id="root"></div>
    <script>${bundledJs}</script>
  </body>
</html>`;
}

async function main() {
  const sandboxDir = process.argv[2]
    ? path.resolve(process.argv[2])
    : process.cwd();

  const html = await compileSandboxPreview(sandboxDir);
  process.stdout.write(html);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
