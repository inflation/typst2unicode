// Let Typst style both copies of the same content. Only the default
// equation goes to the paged backend for the SVG fallback.
function equationSource(math) {
  return `#set page(width:auto,height:auto,margin:5pt,fill:none)
#set text(size:26pt,fill:rgb("184d3c"))
// Keep the original elements for paged output. A MathML row keeps
// cancellation contents in math mode, including fractions and scripts.
#show math.overline: it => context if target() == "html" {
  html.elem("mrow", attrs: (class: "overline"), math.accent(it.body, "‾"))
} else { it }
#show math.underline: it => context if target() == "html" {
  math.accent(it.body, "̲")
} else { it }
#show math.cancel: it => context if target() == "html" {
  // Typst measures angles clockwise from vertical.
  let degrees = if type(it.angle) == angle { it.angle.deg() } else { 45 }
  let tilt = calc.rem(calc.rem(degrees, 180) + 180, 180)
  let kind = if tilt == 0 { "cancel-vertical" }
    else if tilt == 90 { "cancel-horizontal" }
    else if it.cross { "cancel-cross" }
    else if (tilt > 90) != it.inverted { "cancel-down" }
    else { "cancel-up" }
  html.elem("mrow", attrs: (class: kind), it.body)
} else { it }
#show math.frac: it => context if target() == "html" and it.style == "skewed" {
  // MathML Core browsers ignore the legacy mfrac bevelled attribute.
  html.elem("mrow", attrs: (class: "skewed"),
    math.attach([], tr: it.num) + sym.slash + math.attach([], br: it.denom))
} else { it }
#show math.mat: it => context if target() == "html" and it.augment != none {
  let a = it.augment
  let lines = if type(a) == int { (vline: (a,), hline: ()) }
    else { (vline: a.vline, hline: a.hline) }
  html.elem("mrow", attrs: ("data-augment": json.encode(lines)), it)
} else { it }
#let eq = $ ${math} $
#eq
#context if target() == "html" { math.upright(eq) }`;
}
export async function createCompiler(bytes) {
  const {
    instance: { exports: wasm },
  } = await WebAssembly.instantiate(bytes);
  const encoder = new TextEncoder(),
    decoder = new TextDecoder();
  return (math) => {
    const source = encoder.encode(equationSource(math));
    const start = wasm.input(source.length);
    new Uint8Array(wasm.memory.buffer, start, source.length).set(source);
    const output = wasm.render();
    return JSON.parse(
      decoder.decode(new Uint8Array(wasm.memory.buffer, output, wasm.output_len())),
    );
  };
}
