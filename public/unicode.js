// Typst supplies the actual Unicode glyphs. Only layout needs flattening.
const scripts = {
  "^": ["0123456789+−=()abcdefghijklmnoprstuvwxyz", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ"],
  _: ["0123456789+−=()aehijklmnoprstuvxβγρφχ", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ"],
};
const fractions = {
  "1/2": "½",
  "1/3": "⅓",
  "2/3": "⅔",
  "1/4": "¼",
  "3/4": "¾",
  "1/5": "⅕",
  "1/8": "⅛",
};
function group(text) {
  return /^\d+$|^.\p{M}*$/u.test(text) ? text : "(" + text + ")";
}
function script(mark, node) {
  if (!node || !node.textContent) return "";
  const value = unicode(node);
  if (/^[′″‴⁗]+$/u.test(value)) return value;
  const [from, to] = scripts[mark];
  // Unicode has no italic superscript alphabet. Use compatibility
  // decomposition only to look up the corresponding script character.
  const chars = [...value]
    .map((c) => (/[\p{L}\p{Nd}]/u.test(c) ? c.normalize("NFKC") : c))
    .filter((c) => c.trim());
  if (!chars.length || chars.some((c) => c.length !== 1 || !from.includes(c)))
    return mark + group(value);
  return chars.map((c) => to[from.indexOf(c)]).join("");
}
function row(children) {
  let result = "",
    previous = "";
  for (const node of children) {
    const text = unicode(node);
    if (!text) continue;
    // MathML represents visual grouping, not source whitespace.
    const tight =
      !result ||
      /^[,;:!?)}\]]/u.test(text) ||
      /[({[]$/u.test(previous) ||
      (text.startsWith("(") && /^\p{L}+[′″‴⁗]*$/u.test(previous)) ||
      ((previous === "−" || previous === "+") &&
        (result === previous || node.previousElementSibling?.getAttribute("form") === "prefix")) ||
      node.getAttribute("form") === "postfix" ||
      (children.length === 3 && ["|", "‖", "⌊", "⌈", "⟨"].includes(children[0].textContent));
    if (!tight) result += " ";
    result += text;
    previous = text;
  }
  return result;
}
// A combining mark covers one grapheme, even when MathML decorates a whole row.
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
function decorate(text, mark) {
  return Array.from(graphemes.segment(text), ({ segment }) =>
    segment.trim() ? segment + mark : segment,
  ).join("");
}
const cancellation = new Map([
  ["cancel-up", "\u0338"],
  ["cancel-down", "\u20e5"],
  ["cancel-horizontal", "\u0336"],
  ["cancel-vertical", "\u20d2"],
  ["cancel-cross", "\u0338\u20e5"],
]);
function applyAugmentation(root) {
  for (const wrapper of root.querySelectorAll("mrow[data-augment]")) {
    const table = wrapper.querySelector("mtable");
    if (!table) continue;
    const { vline, hline } = JSON.parse(wrapper.getAttribute("data-augment"));
    const rows = [...table.children];
    for (const index of hline) {
      const row = rows.at(index);
      if (row) for (const cell of row.children) cell.classList.add("augment-top");
    }
    for (const row of rows) {
      const cells = [...row.children];
      for (const index of vline) cells.at(index)?.classList.add("augment-left");
    }
  }
}
// Stack standalone arrays. Keep nested arrays inline so a line break cannot
// separate a denominator, exponent or adjacent operator from its operand.
function standalone(node) {
  let body = node;
  while (body.localName === "mrow" && body.childElementCount === 1) body = body.firstElementChild;
  const table = body.querySelector("mtable");
  if (table && !table.classList.contains("multiline-equation")) {
    let frame = table;
    while (
      frame.parentElement !== body &&
      frame.parentElement?.localName === "mrow" &&
      frame.parentElement.childElementCount === 1
    )
      frame = frame.parentElement;
    if (body.localName === "mrow" && frame.parentElement === body) {
      const left = frame.previousElementSibling?.textContent ?? "";
      const right = frame.nextElementSibling?.textContent ?? "";
      const fences = {
        "()": ["⎛⎜⎝", "⎞⎟⎠"],
        "[]": ["⎡⎢⎣", "⎤⎥⎦"],
        "{}": ["⎧⎪⎩", "⎫⎪⎭"],
        "||": ["│││", "│││"],
      };
      const pair =
        fences[left + right] ??
        (table.classList.contains("cases") && ["{", "}"].includes(left + right)
          ? fences["{}"]
          : null);
      if (
        pair &&
        table.children.length > 1 &&
        body.childElementCount <= 3 &&
        !table.querySelector("mtable")
      )
        return stackedTable(table, pair);
    }
  }
  if (
    body.localName === "munder" &&
    body.firstElementChild?.localName === "munder" &&
    body.firstElementChild.lastElementChild.textContent === "⏟"
  ) {
    const expression = unicode(body.firstElementChild.firstElementChild);
    const label = unicode(body.lastElementChild);
    const width = Math.max(3, lengthOf(expression), lengthOf(label));
    const center = (text) => " ".repeat(Math.floor((width - lengthOf(text)) / 2)) + text;
    const start = Math.floor((width - 3) / 2);
    return [
      center(expression),
      "╰" + "─".repeat(start) + "┬" + "─".repeat(width - 3 - start) + "╯",
      center(label),
    ].join("\n");
  }
  return unicode(node);
}
function lengthOf(text) {
  return Array.from(graphemes.segment(text)).length;
}
function stackedTable(table, [left, right]) {
  const rows = [...table.children];
  const cells = rows.map((tr) => [...tr.children].map(unicode));
  const widths = [];
  for (const row of cells)
    row.forEach((value, j) => {
      widths[j] = Math.max(widths[j] ?? 0, lengthOf(value));
    });
  const lines = [];
  for (const [i, row] of cells.entries()) {
    const nodes = rows[i].children;
    const line = row
      .map((value, j) => {
        const gap = !j ? "" : nodes[j].classList.contains("augment-left") ? " │ " : "  ";
        return gap + value + " ".repeat(widths[j] - lengthOf(value));
      })
      .join("");
    if (nodes[0]?.classList.contains("augment-top")) lines.push("─".repeat(lengthOf(line)));
    lines.push(line);
  }
  if (left === "⎧⎪⎩" && lines.length % 2 === 0) {
    lines.splice(lines.length / 2, 0, " ".repeat(lengthOf(lines[0])));
  }
  return lines
    .map((line, i) => {
      if (left === "⎧⎪⎩" && i === Math.floor(lines.length / 2)) return "⎨ " + line + " ⎬";
      const k = i === 0 ? 0 : i === lines.length - 1 ? 2 : 1;
      return left[k] + " " + line + " " + right[k];
    })
    .join("\n");
}
export function unicode(node) {
  const children = [...node.children];
  const [base, first, second] = children;
  switch (node.localName) {
    case "mi":
    case "mn":
    case "mo":
    case "mtext":
    case "ms":
      return node.textContent;
    case "mspace":
    case "mphantom":
    case "none":
      return "";
    case "mmultiscripts": {
      const split = children.findIndex((el) => el.localName === "mprescripts");
      function pairs(nodes) {
        let result = "";
        for (let i = 0; i < nodes.length; i += 2)
          result += script("_", nodes[i]) + script("^", nodes[i + 1]);
        return result;
      }
      return (
        (split < 0 ? "" : pairs(children.slice(split + 1))) +
        unicode(base) +
        pairs(children.slice(1, split < 0 ? undefined : split))
      );
    }
    case "mrow": {
      if (
        node.classList.contains("skewed") &&
        base?.localName === "msup" &&
        second?.localName === "msub"
      ) {
        return (
          group(unicode(base.lastElementChild)) + "⁄" + group(unicode(second.lastElementChild))
        );
      }
      const mark = cancellation.get(node.getAttribute("class"));
      const value = row(children);
      return mark ? decorate(value, mark) : value;
    }
    case "math":
      return children.length === 1 ? standalone(base) : row(children);
    case "mstyle":
    case "mpadded":
    case "mtd":
      return row(children);
    case "mfrac": {
      const a = unicode(base),
        b = unicode(first);
      if (node.getAttribute("linethickness") === "0") return a + " choose " + b;
      const numerator = /^\p{L}+\([^()]+\)$/u.test(a) ? a : group(a);
      return fractions[a + "/" + b] ?? numerator + "⁄" + group(b);
    }
    case "msqrt":
      return "√" + group(row(children));
    case "mroot": {
      const index = unicode(first);
      const root =
        index === "2" ? "√" : index === "3" ? "∛" : index === "4" ? "∜" : script("^", first) + "√";
      return root + group(unicode(base));
    }
    case "mover":
    case "munder":
      if (node.localName === "munder" && base.textContent === "lim")
        return "lim(" + unicode(first) + ")";
      if (node.getAttribute("accent") === "true" || node.getAttribute("accentunder") === "true") {
        const mark = unicode(first);
        return mark === "\u0305" || mark === "\u0332"
          ? decorate(unicode(base), mark)
          : unicode(base) + mark;
      }
      return unicode(base) + script(node.localName === "mover" ? "^" : "_", first);
    case "msup":
      return unicode(base) + script("^", first);
    case "msub":
      return unicode(base) + script("_", first);
    case "munderover":
    case "msubsup":
      return unicode(base) + script("_", first) + script("^", second);
    case "mtable": {
      const multiline = node.classList.contains("multiline-equation");
      return children
        .map((tr, i) => {
          const separator = !i
            ? ""
            : multiline
              ? "\n"
              : tr.firstElementChild?.classList.contains("augment-top")
                ? " ─ "
                : "; ";
          return (
            separator +
            [...tr.children]
              .map((cell, j) => {
                const gap = !j
                  ? ""
                  : multiline
                    ? " "
                    : cell.classList.contains("augment-left")
                      ? " | "
                      : ", ";
                return gap + unicode(cell);
              })
              .join("")
          );
        })
        .join("");
    }
    default:
      throw Error("Unsupported MathML element " + node.localName);
  }
}

export function readEquations(document, html) {
  const template = document.createElement("template");
  template.innerHTML = html ?? "";
  const roots = [...template.content.querySelectorAll("math")];
  if (roots.length !== 2) return {};
  const [normal, upright] = roots;
  // Allow only the two math-shift declarations emitted by Typst for
  // scripted content and overbraces. Other inline styles still fall back to SVG.
  for (const el of normal.querySelectorAll("[style]")) {
    const shift = el.getAttribute("style").match(/^math-shift: (normal|compact)$/);
    if (shift) {
      el.removeAttribute("style");
      el.classList.add("shift-" + shift[1]);
    }
  }
  // Only presentation MathML may enter the live document.
  const safe = [normal, ...normal.querySelectorAll("*")].every(
    (el) =>
      el.namespaceURI === "http://www.w3.org/1998/Math/MathML" &&
      /^m[a-z]+$/.test(el.localName) &&
      el.getAttributeNames().every((attr) => !/^on|href|src|style/i.test(attr)),
  );
  const preview = safe && normal.childElementCount ? normal : null;
  try {
    applyAugmentation(normal);
    applyAugmentation(upright);
    return { preview, text: { italic: unicode(normal), plain: unicode(upright) } };
  } catch (error) {
    return { preview, warning: error.message };
  }
}
