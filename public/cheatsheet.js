function exampleButton(entry, use) {
  const button = document.createElement("button");
  const name = document.createElement("strong");
  const code = document.createElement("code");
  const result = document.createElement("span");
  name.textContent = entry.name;
  code.textContent = entry.source;
  // The build exports the same validated MathML as the live preview.
  if ("MathMLElement" in window && CSS.supports("display", "math")) result.innerHTML = entry.mathml;
  else result.textContent = entry.italic;
  button.append(name, code, result);
  button.onclick = () => use(entry.source);
  const keywords = [entry.name, entry.topic, entry.source, entry.italic, entry.plain]
    .join(" ")
    .toLowerCase();
  return { entry, button, keywords };
}

export async function initCheatSheet({ source, italic, load }) {
  const search = document.querySelector("#search");
  const topic = document.querySelector("#topic");
  const list = document.querySelector("#examples");
  const matches = document.querySelector("#matches");
  const restore = document.querySelector("#restore");
  let saved;
  function use(value) {
    saved ??= source.value;
    restore.hidden = false;
    load(value);
    source.scrollIntoView({ block: "center" });
  }
  restore.onclick = () => {
    load(saved);
    saved = undefined;
    restore.hidden = true;
  };
  const response = await fetch("examples.json");
  if (!response.ok) throw Error("Cannot load examples");
  const examples = await response.json();
  for (const name of new Set(examples.map((e) => e.topic))) topic.add(new Option(name, name));
  const rows = examples.map((entry) => exampleButton(entry, use));
  list.replaceChildren(...rows.map((row) => row.button));
  function filter() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const { entry, button, keywords } of rows) {
      button.hidden = Boolean(
        (topic.value && topic.value !== entry.topic) || !keywords.includes(query),
      );
      if (!button.hidden) count++;
    }
    matches.textContent =
      count === 0
        ? "No matches. Try another symbol or topic."
        : count + " of " + rows.length + " examples";
  }
  topic.onchange = filter;
  search.oninput = filter;
  function describeOutput() {
    for (const { entry, button } of rows)
      button.title = italic.checked ? entry.italic : entry.plain;
  }
  italic.addEventListener("change", describeOutput);
  describeOutput();
  filter();
}
