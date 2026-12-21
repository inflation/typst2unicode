import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { buildExamples } from "./examples.js";
const target = "wasm32-unknown-unknown";
const output = execFileSync(
  "cargo",
  [
    "build",
    "--locked",
    "--release",
    "--target",
    target,
    "--message-format=json-render-diagnostics",
  ],
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 16 * 1024 * 1024 },
);
const artifact = output
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line))
  .find((message) => message.reason === "compiler-artifact" && message.target.name === "equations");
const wasm = readFileSync(artifact.filenames.find((file) => file.endsWith(".wasm")));
const examples = await buildExamples(wasm);
writeFileSync("public/examples.json", JSON.stringify(examples));
writeFileSync("public/equations.wasm.gz", gzipSync(wasm));
await build({
  entryPoints: ["preview-worker.js"],
  bundle: true,
  format: "esm",
  outfile: "public/preview-worker.js",
  minify: true,
});
