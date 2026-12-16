import { cp, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await build({
  entryPoints: ["worker/index.js"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  loader: { ".html": "text", ".css": "text", ".svg": "text", ".txt": "text" },
});
await cp(".openai", "dist/.openai", { recursive: true });
await cp("drizzle", "dist/drizzle", { recursive: true });
