# Typst to Unicode

[Open the editor](https://typst2unicode.inflationova.workers.dev/)

Convert a Typst equation to Unicode text for chat, email, or code comments.
Your browser runs the Typst compiler locally. The editor does not send your equation to a server.

## Convert an equation

1. Enter a math expression in **Typst**. You can include the `$` delimiters.
2. Check the equation in **Live preview**.
3. To use upright variables, clear **Italic variables**.
4. Select **Copy** to copy the Unicode text.

| Typst input | Unicode text with italic variables |
| --- | --- |
| `alpha^2 + beta^2` | 𝛼² + 𝛽² |
| `sqrt(x^2 + y^2)` | √(𝑥² + 𝑦²) |
| `forall x in RR` | ∀ 𝑥 ∈ ℝ |
| `sum_(i=1)^n i` | ∑ᵢ₌₁ⁿ 𝑖 |

Use the **Typst math cheat sheet** to search by name, notation, or symbol.
Select a topic to limit the results.
Select an example to replace the current equation.
Select **Restore my equation** to return to your original input.

## Output limits

The preview uses MathML. If the browser cannot display MathML, the editor uses SVG.
Unicode text cannot reproduce every part of the layout.

- The editor uses separate lines for standalone matrices and column vectors.
- Use a monospaced font to align the columns. Matrices inside larger expressions use one line.
- If Unicode lacks a subscript or superscript, the editor keeps the `_` or `^` notation.
- The font in the destination application can change the appearance of marks and symbols.

## Run the editor locally

Install Node.js, pnpm, and Rust with rustup.
The project uses the Rust target `wasm32-unknown-unknown`.
The tests below use Node.js 26, pnpm 12, and Rust 1.100.

1. Install the Rust target.

   ```sh
   rustup target add wasm32-unknown-unknown
   ```

2. Install the dependencies from the project directory.

   ```sh
   pnpm install --frozen-lockfile
   ```

3. Start the local server.

   ```sh
   pnpm dev
   ```

4. Open the local URL that Wrangler displays.

Wrangler runs [build.js](build.js) before it starts the server.
The first build compiles Typst to WebAssembly.
The build also creates the browser worker and the cheat sheet.

## Check a change

| Command | Purpose |
| --- | --- |
| `pnpm build` | Build the site without a server. |
| `pnpm test` | Build the site and run the conversion tests. |
| `pnpm lint` | Check the JavaScript files with Oxlint. |
| `pnpm smoke` | Test the editor in Google Chrome. |

For the browser test, install Google Chrome.
Keep the local server active in a separate terminal.
The test uses `http://127.0.0.1:8787` by default.
If Wrangler uses a different address, run `pnpm smoke <URL>` with that address.

To add an example, edit [examples.js](examples.js).
Run `pnpm test`.
The build checks each example with both settings for italic variables.

## Deploy to Cloudflare

The deployment publishes the files in `public/` to your Cloudflare account.

1. Check the Worker name in [wrangler.jsonc](wrangler.jsonc).
2. Run `pnpm exec wrangler login` to authorize Wrangler.
3. Run `pnpm deploy` to build and publish the site.

## Font

The editor uses New Computer Modern Math from [Typst Assets](https://github.com/typst/typst-assets).
See the [font distribution notice](public/LICENSE-NewCM.txt) and the [GUST Font License](GUST-FONT-LICENSE.txt).
