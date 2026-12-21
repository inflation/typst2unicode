import { readEquations } from "./unicode.js";
const picture = document.querySelector("#equation");
let publish;
const status = document.querySelector("#status");
let worker,
  revision = 0,
  timer,
  deadline,
  url,
  ready = false,
  busy = false,
  math;
function fail() {
  worker?.terminate();
  worker = null;
  ready = false;
  busy = false;
  clearTimeout(deadline);
  status.textContent = math
    ? "Preview unavailable. Edit to retry."
    : "Enter an equation to preview it.";
  picture.hidden = true;
}
function render() {
  timer = undefined;
  if (!math || !ready || busy) return;
  busy = true;
  worker.postMessage({ id: revision, math });
  clearTimeout(deadline);
  deadline = setTimeout(fail, 5000);
}
function receive({ data }) {
  if (data.failed) return fail();
  if (data.ready) {
    ready = true;
    render();
    return;
  }
  clearTimeout(deadline);
  busy = false;
  if (data.id !== revision) {
    // The latest edit supersedes all intermediate edits while Typst is busy.
    if (!timer) render();
    return;
  }
  if (data.error) {
    status.textContent = data.error;
    picture.hidden = true;
    return;
  }
  // Keep the SVG in an image context, isolated from the editor DOM.
  if (url) URL.revokeObjectURL(url);
  const { preview, text, warning } = readEquations(document, data.html);
  let node = CSS.supports("display", "math") && "MathMLElement" in window ? preview : null;
  if (!node) {
    url = URL.createObjectURL(new Blob([data.svg], { type: "image/svg+xml" }));
    node = new Image();
    node.src = url;
    node.alt = math;
  }
  picture.replaceChildren(node);
  picture.dataset.source = math;
  picture.hidden = false;
  status.textContent = warning ?? (text ? "" : "Unicode unavailable for this equation.");
  publish(text);
}
export function preview(value, onResult) {
  publish = onResult;
  publish();
  revision++;
  clearTimeout(timer);
  timer = undefined;
  math = value
    .trim()
    .replace(/^\$([\s\S]*)\$$/, "$1")
    .trim();
  if (!math) {
    picture.hidden = true;
    status.textContent = "Enter an equation to preview it.";
    return;
  }
  status.textContent = ready ? "Updating…" : "Loading Typst…";
  if (!worker) {
    worker = new Worker("./preview-worker.js", { type: "module" });
    worker.onmessage = receive;
    worker.onerror = fail;
  } else if (ready) timer = setTimeout(render, 130);
}
