import { initCheatSheet } from "./cheatsheet.js";
import { preview } from "./preview.js";
const source = document.querySelector("#source"),
  output = document.querySelector("#output"),
  copy = document.querySelector("#copy");
const italic = document.querySelector("#italic");
let timer, outputs;
function refresh() {
  output.value = (italic.checked ? outputs?.italic : outputs?.plain) ?? "";
  output.classList.toggle("stacked", output.value.includes("\n"));
  output.classList.toggle("circumflex", output.value.includes("\u0302"));
  copy.disabled = !output.value;
  copy.textContent = "Copy";
}
italic.onchange = refresh;
function update() {
  preview(source.value, (result) => {
    outputs = result;
    refresh();
  });
}
source.oninput = update;
function load(value) {
  source.value = value;
  update();
  source.focus();
}
document.querySelector("#clear").onclick = () => load("");
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    copy.textContent = "Copied!";
  } catch {
    output.select();
    copy.textContent = "Press Ctrl+C";
  }
  clearTimeout(timer);
  timer = setTimeout(() => (copy.textContent = "Copy"), 1800);
};
update();
initCheatSheet({ source, italic, load }).catch(() => {
  document.querySelector("#matches").textContent =
    "Could not load examples. Reload the page to retry.";
});
