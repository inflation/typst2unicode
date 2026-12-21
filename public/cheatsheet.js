function exampleButton(entry, use) {
  const button = document.createElement("button");
  const name = document.createElement("strong");
  const code = document.createElement("code");
  const result = document.createElement("span");
  name.textContent = entry.name;
  code.textContent = entry.source;
  button.append(name, code, result);
  button.onclick = () => use(entry.source);
  return { entry, button, result };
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
    for (const { entry, button, result } of rows) {
      result.textContent = italic.checked ? entry.italic : entry.plain;
      button.hidden = Boolean(
        (topic.value && topic.value !== entry.topic) ||
        !Object.values(entry).some((value) => value.toLowerCase().includes(query)),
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
  italic.addEventListener("change", filter);
  filter();
}
