import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

const SRC_ROOT = path.resolve("src");
const STYLE_ENTRY_FILES = new Set(["index.css", "index.scss", "index.sass"]);

function collectIndexEntries(dir) {
  const entries = [];
  const stack = [dir];

  while (stack.length > 0) {
    const current = stack.pop();
    const items = fs.readdirSync(current, { withFileTypes: true });

    for (const item of items) {
      const absolutePath = path.join(current, item.name);

      if (item.isDirectory()) {
        stack.push(absolutePath);
        continue;
      }

      if (item.isFile() && (item.name === "index.js" || STYLE_ENTRY_FILES.has(item.name))) {
        entries.push(absolutePath);
      }
    }
  }

  return entries;
}

function entryBaseName(filePath) {
  const relativeDir = path.relative(SRC_ROOT, path.dirname(filePath));
  if (!relativeDir || relativeDir === ".") return "index";
  return relativeDir.split(path.sep).join("-");
}

export default defineConfig(() => {
  const files = fs.existsSync(SRC_ROOT) ? collectIndexEntries(SRC_ROOT) : [];

  if (files.length === 0) {
    throw new Error(
      "No entry files found. Add at least one `index.js`, `index.css`, `index.scss`, or `index.sass` inside `src/**`."
    );
  }

  const fileNameByEntry = new Map(files.map((file) => [path.resolve(file), entryBaseName(file)]));
  const input = Object.fromEntries(
    files.map((file) => {
      const ext = path.extname(file).slice(1);
      const key = `${entryBaseName(file)}__${ext}`;
      return [key, file];
    })
  );

  return {
    plugins: [
      {
        name: "remove-css-entry-js-stubs",
        generateBundle(_, bundle) {
          for (const fileName of Object.keys(bundle)) {
            const output = bundle[fileName];
            if (
              output.type === "chunk" &&
              output.facadeModuleId &&
              STYLE_ENTRY_FILES.has(path.basename(output.facadeModuleId))
            ) {
              delete bundle[fileName];
            }
          }
        }
      }
    ],
    build: {
      outDir: "assets",
      assetsDir: "",
      emptyOutDir: false,
      minify: "esbuild",
      rollupOptions: {
        input,
        output: {
          entryFileNames: (chunkInfo) => {
            const moduleId = chunkInfo.facadeModuleId ? path.resolve(chunkInfo.facadeModuleId) : "";
            const baseName = fileNameByEntry.get(moduleId);
            if (baseName && STYLE_ENTRY_FILES.has(path.basename(moduleId))) {
              return `${baseName}.__css_entry_stub.js`;
            }
            if (baseName) return `${baseName}.js`;
            return "[name].js";
          },
          assetFileNames: (assetInfo) => {
            const original = assetInfo.originalFileNames?.[0]
              ? path.resolve(assetInfo.originalFileNames[0])
              : "";
            const ext = path.extname(assetInfo.name ?? "");
            const baseName = fileNameByEntry.get(original);
            if (ext === ".css" && baseName) return `${baseName}.css`;
            return "[name][extname]";
          }
        }
      }
    }
  };
});
