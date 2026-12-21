import { createCompiler } from "./compiler.js";
async function start() {
  const response = await fetch("equations.wasm.gz");
  if (!response.ok) throw Error("Unable to load Typst");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const compile = await createCompiler(await new Response(stream).arrayBuffer());
  self.onmessage = ({ data: { id, math } }) => {
    postMessage({ id, ...compile(math) });
  };
  postMessage({ ready: true });
}
start().catch((e) => {
  console.error(e);
  postMessage({ failed: true });
});
