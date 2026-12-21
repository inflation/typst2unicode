import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createCompiler } from "./compiler.js";
import { readEquations } from "./public/unicode.js";
import { JSDOM } from "jsdom";
const { document } = new JSDOM().window;
const compile = await createCompiler(gunzipSync(readFileSync("public/equations.wasm.gz")));
function convert(source, autoItalic = false) {
  const { html, error } = compile(source);
  assert.ifError(error);
  const { text } = readEquations(document, html);
  return autoItalic ? text.italic : text.plain;
}
test("automatic variable italics", () => {
  assert.equal(
    convert('sin(x) + alpha Gamma partial nabla dif x "x" upright(y) bold(z) x_i^n', true),
    "sin(𝑥) + 𝛼 Γ 𝜕 ∇ d 𝑥 x y 𝒛 𝑥ᵢⁿ",
  );
});
for (const [source, expected] of [
  ["alpha^2 + beta_1", "α² + β₁"],
  ["forall x in RR", "∀ x ∈ ℝ"],
  ["sum_(i=1)^n", "∑ᵢ₌₁ⁿ"],
  ["sqrt(x^2 + y^2)", "√(x² + y²)"],
  ["integral_0^1 x dif x = 1/2", "∫₀¹ x d x = ½"],
  ["frac(1, sqrt(2))", "1⁄(√2)"],
  ['x_("foo")', "x_(foo)"],
  ['"alpha" -> #sym.beta', "alpha → β"],
  ["root(3,x) + a/b", "∛x + a⁄b"],
  ["mat(1,2;3,4)", "⎛ 1  2 ⎞\n⎝ 3  4 ⎠"],
  ["mat(1,2;3,4,augment:#1)", "⎛ 1 │ 2 ⎞\n⎝ 3 │ 4 ⎠"],
  ["mat(1,2;3,4,augment:#(hline:1,vline:-1))", "⎛ 1 │ 2 ⎞\n⎜ ───── ⎟\n⎝ 3 │ 4 ⎠"],
  ["mat(1,2;3,4,augment:#(hline:-1))", "⎛ 1  2 ⎞\n⎜ ──── ⎟\n⎝ 3  4 ⎠"],
  ["vec(a,b)", "⎛ a ⎞\n⎝ b ⎠"],
  ["cases(x & x >= 0, -x & x < 0)", "⎧ x   x ≥ 0 ⎫\n⎨           ⎬\n⎩ −x  x < 0 ⎭"],
  ["lim_(x -> 0) sin(x)/x", "lim(x → 0) sin(x)⁄x"],
  ["underbrace(x+y,n)", "x + y\n╰─┬─╯\n  n"],
  ["hat(x)", "x\u0302"],
  ["A = mat(1,2;3,4)", "A = (1, 2; 3, 4)"],
  ['frac(a+b,c,style:"skewed")', "(a + b)⁄c"],
  ['frac(a,frac(b,c),style:"skewed")', "a⁄(b⁄c)"],
  ["attach(x,tl:a)", "ᵃx"],
  ["overbrace(x+y,n)", "x + y⏞ⁿ"],
  ["cancel(a) cancel(b,inverted:#true)", "a\u0338 b\u20e5"],
  ["cancel(a,angle:#(-45deg)) cancel(b,angle:#135deg,inverted:#true)", "a\u20e5 b\u0338"],
  ["cancel(x,angle:#0deg) cancel(y,angle:#90deg)", "x\u20d2 y\u0336"],
  ["#(2+3) + abs(-x)", "5 + |−x|"],
  ["sin(x) + arrow(v)", "sin(x) + v⃗"],
  ["bb(R) cal(A) frak(g) bold(x) italic(h)", "ℝ 𝒜\ufe00 𝔤 𝐱 ℎ"],
  ["sans(A) mono(B) scr(C)", "𝖠 𝙱 𝒞\ufe01"],
  ["attach(x,tl:a,bl:b,br:c,tr:d)", "_bᵃx_cᵈ"],
  ["norm(x) + floor(y)", "‖x‖ + ⌊y⌋"],
  ["overline(x + y)", "x\u0305 +\u0305 y\u0305"],
  ["underline(x) + cancel(y)", "x\u0332 + y\u0338"],
  ["cancel(x,inverted:#true) cancel(y,cross:#true)", "x\u20e5 y\u0338\u20e5"],
  ["cancel(overline(bb(R)))", "ℝ\u0305\u0338"],
  ["cancel(frac(a,b))", "a\u0338⁄\u0338b\u0338"],
  ['bb("CHNPQRZ09")', "ℂℍℕℙℚℝℤ𝟘𝟡"],
  [
    'cal("BEFHILMRego") frak("CHIRZ")',
    [..."ℬℰℱℋℐℒℳℛℯℊℴ"].map((c) => c + "\ufe00").join("") + " ℭℌℑℜℨ",
  ],
  ["bold(italic(x)) italic(bold(alpha)) bold(cal(A)) bold(frak(B))", "𝒙 𝜶 𝓐\ufe00 𝕭"],
  ["bold(x^2 + y_1) italic(alpha + Omega)", "𝐱² + 𝐲₁ 𝛼 + 𝛺"],
  ["italic(x + upright(y)) bb(R) + bb(Z)", "𝑥 + y ℝ + ℤ"],
])
  test(source, () => assert.equal(convert(source), expected));
