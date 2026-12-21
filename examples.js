import { JSDOM } from "jsdom";
import { createCompiler } from "./compiler.js";
import { readEquations } from "./public/unicode.js";

const topics = {
  Basics: [
    ["Power", "x^2 + y^2"],
    ["Subscript", "a_(n+1)"],
    ["Grouped exponent", "x^(n+1)"],
    ["Square root", "sqrt(x^2 + y^2)"],
    ["Cube root", "root(3, x)"],
    ["Fraction", "frac(a+b, c)"],
    ["Slash fraction", "1/2 + 1/4"],
    ["Literal text", 'x "is positive"'],
  ],
  Symbols: [
    ["Greek letters", "alpha beta gamma pi"],
    ["Uppercase Greek", "Gamma Delta Omega"],
    ["Infinity", "x -> infinity"],
    ["Plus or minus", "a plus.minus b"],
    ["Multiplication", "a times b"],
    ["Comparisons", "a <= b != c"],
    ["Equivalence", "A <=> B"],
    ["Long arrow", "x arrow.r.long y"],
  ],
  "Sets and logic": [
    ["Number sets", "NN ZZ QQ RR CC"],
    ["Membership", "x in RR"],
    ["Subset", "A subset.eq B"],
    ["Union", "A union B"],
    ["Intersection", "A inter B"],
    ["For all", "forall x in RR"],
    ["Exists", "exists n in NN"],
  ],
  Calculus: [
    ["Sum", "sum_(i=1)^n i"],
    ["Product", "product_(k=1)^n k"],
    ["Integral", "integral_0^1 x dif x = 1/2"],
    ["Derivative", "f'(x)"],
    ["Partial derivative", "frac(partial f, partial x)"],
    ["Limit", "lim_(x -> 0) sin(x)/x"],
    ["Gradient", "nabla f"],
  ],
  Styles: [
    ["Double-struck", "bb(R)"],
    ["Calligraphic", "cal(A)"],
    ["Fraktur", "frak(g)"],
    ["Bold", "bold(x)"],
    ["Italic", "italic(h)"],
    ["Upright", "upright(x)"],
    ["Sans serif", "sans(A)"],
    ["Monospace", "mono(B)"],
  ],
  "Accents and marks": [
    ["Vector arrow", "arrow(v)"],
    ["Hat", "hat(x)"],
    ["Double dot", "dot.double(x)"],
    ["Overline", "overline(x)"],
    ["Underline", "underline(y)"],
    ["Cancel /", "cancel(a)"],
    ["Cancel \\", "cancel(b, inverted: #true)"],
    ["Cross out", "cancel(c, cross: #true)"],
    ["Underbrace", "underbrace(x+y, n)"],
  ],
  "Delimiters and arrays": [
    ["Absolute value", "abs(x)"],
    ["Norm", "norm(v)"],
    ["Floor", "floor(x)"],
    ["Ceiling", "ceil(x)"],
    ["Binomial coefficient", "binom(n, k)"],
    ["Column vector", "vec(a, b)"],
    ["Matrix", "mat(1,2;3,4)"],
    ["Augmented matrix", "mat(1,2;3,4,augment:#1)"],
    ["Cases", "{cases(x & x >= 0, -x & x < 0, delim: #none)}"],
  ],
};

// Compile examples during the build so opening the sheet never queues
// dozens of jobs behind the current edit.
export async function buildExamples(wasm) {
  const compile = await createCompiler(wasm);
  const { document } = new JSDOM().window;
  return Object.entries(topics).flatMap(([topic, entries]) =>
    entries.map(([name, source]) => {
      const { html, error } = compile(source);
      const { text, preview, warning } = readEquations(document, html);
      if (!preview || !text?.italic || !text.plain)
        throw new Error(source + " — " + (error ?? warning ?? "No output"));
      return { topic, name, source, ...text, mathml: preview.outerHTML };
    }),
  );
}
