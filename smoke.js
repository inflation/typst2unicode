import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ permissions: ["clipboard-read", "clipboard-write"] });
  page.setDefaultTimeout(12000);
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(msg.text());
  });
  page.on("pageerror", console.error);
  await page.goto(process.argv[2] ?? "http://127.0.0.1:8787");
  const rendered = async (value) =>
    page.waitForFunction((expected) => {
      const img = document.querySelector("#equation");
      const node = img.firstElementChild;
      return (
        !img.hidden &&
        img.dataset.source === expected &&
        node &&
        (node.localName === "math"
          ? node.getBoundingClientRect().height > 0
          : node.complete && node.naturalWidth > 0)
      );
    }, value);
  await rendered(await page.inputValue("#source"));
  assert.ok(await page.isVisible("#equation math mfrac"));
  assert.ok(await page.isVisible("#equation math munderover"));
  const roots = "sqrt(x^2 + y^2) + root(3,x) + root(4,x)";
  await page.fill("#source", roots);
  await rendered(roots);
  await page.click("#copy");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "√(𝑥² + 𝑦²) + ∛𝑥 + ∜𝑥");
  const aligned = await page.locator("#output").evaluate(async (output) => {
    await document.fonts.ready;
    const context = document.createElement("canvas").getContext("2d");
    context.font = getComputedStyle(output).font;
    return [..."√∛∜"].every((sign) => {
      const box = context.measureText(sign);
      return box.actualBoundingBoxAscent > box.actualBoundingBoxDescent;
    });
  });
  assert.ok(aligned, "Radicals should sit mostly above the text baseline");
  const directions = "cancel(a) + cancel(b,inverted:#true)";
  await page.fill("#source", directions);
  await rendered(directions);
  assert.equal(await page.inputValue("#output"), "𝑎\u0338 + 𝑏\u20e5");
  for (const [kind, axis] of [
    ["up", "bottom right"],
    ["down", "top right"],
  ]) {
    const gradient = await page
      .locator("#equation .cancel-" + kind)
      .evaluate((el) => getComputedStyle(el).backgroundImage);
    assert.ok(
      axis.split(" ").every((word) => gradient.includes(word)),
      gradient,
    );
  }
  const extra = 'mat(1,2;3,4,augment:#1) + frac(a,b,style:"skewed") + overbrace(x+y,n)';
  await page.fill("#source", extra);
  await rendered(extra);
  assert.equal(await page.locator("#equation math .augment-left").count(), 2);
  assert.ok(await page.isVisible("#equation math .skewed msub"));
  assert.ok(await page.isVisible("#equation math mover mover"));
  const decorated = "overline(x + y) + cancel(z)";
  await page.fill("#source", decorated);
  await rendered(decorated);
  assert.ok(await page.isVisible("#equation math mover"));
  assert.ok(await page.isVisible("#equation math .cancel-up"));
  await page.click("#copy");
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "𝑥\u0305 +\u0305 𝑦\u0305 + 𝑧\u0338",
  );
  await page.fill("#source", "mat(1,2;3,4)");
  await rendered("mat(1,2;3,4)");
  assert.ok(await page.isVisible("#equation math mtable"));
  await page.fill("#source", "$ #(2+3) + a/b $");
  await rendered("#(2+3) + a/b");
  assert.equal(await page.inputValue("#output"), "5 + 𝑎⁄𝑏");
  await page.uncheck("#italic");
  assert.equal(await page.inputValue("#output"), "5 + a⁄b");
  await page.fill("#source", "sqrt(");
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("unclosed"),
  );
  assert.equal(await page.inputValue("#output"), "");
  assert.ok(await page.isDisabled("#copy"));
  await page.fill("#source", "alpha^2");
  await rendered("alpha^2");
  await page.click("#copy");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "α²");
  await page.check("#italic");
  await page.click("#copy");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "𝛼²");
  await page.click("#clear");
  assert.ok(await page.isHidden("#equation"));
  assert.equal(await page.inputValue("#output"), "");
  await page.setViewportSize({ width: 375, height: 750 });
  const rows = page.locator("#examples button:visible");
  await rows.first().waitFor();
  const total = await rows.count();
  assert.ok(total >= 50);
  for (const [name, selector] of [
    ["Limit", "munder"],
    ["Underbrace", "munder munder"],
    ["Hat", "mover"],
    ["Column vector", "mtable"],
    ["Matrix", "mtable"],
    ["Cases", "mtable"],
  ]) {
    const item = rows.filter({ has: page.getByText(name, { exact: true }) });
    assert.ok(await item.locator(selector).first().isVisible(), name);
  }
  await page.fill("#source", "A + B");
  await page.fill("#search", "±");
  assert.equal(await rows.count(), 1);
  await rows.first().click();
  await rendered("a plus.minus b");
  assert.equal(await page.inputValue("#output"), "𝑎 ± 𝑏");
  await page.fill("#search", "");
  await page.selectOption("#topic", "Styles");
  assert.ok((await rows.count()) < total);
  await page.getByRole("button", { name: /Double-struck/ }).click();
  await rendered("bb(R)");
  await page.click("#restore");
  await rendered("A + B");
  await page.fill("#search", "no-such-example");
  assert.equal(await rows.count(), 0);
  await page.selectOption("#topic", "");
  await page.fill("#search", "");
  assert.equal(await rows.count(), total);
  await page.fill("#source", "bold(italic(alpha)) + bb(R)");
  await rendered("bold(italic(alpha)) + bb(R)");
  await page.click("#copy");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "𝜶 + ℝ");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.addInitScript(() => {
    CSS.supports = () => false;
  });
  await page.reload();
  await rendered(await page.inputValue("#source"));
  assert.ok(await page.isVisible("#equation img"));
  await page.fill("#source", decorated);
  await rendered(decorated);
  assert.ok(await page.isVisible("#equation img"));
  assert.ok(await page.inputValue("#output"));
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
