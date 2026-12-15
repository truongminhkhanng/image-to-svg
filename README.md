# Image to SVG

**English** · [Tiếng Việt](README.vi.md)

Image to SVG is a Node.js tool that lets AI draw SVGs, edit objects by ID, preview drawings as PNGs, and compare them pixel by pixel with a reference image. It runs locally over MCP `stdio` without opening a network port. You can also verify drawings from the command line.

## Grassy hills example

![The grassy hills SVG open in a browser](examples/doi-co/svg-trong-trinh-duyet.png)

The screenshot shows the SVG open in a browser. Its landscape area differs from the reference PNG by 20 of 810,000 pixels. The tool's own SVG render matches all 810,000 pixels, as recorded below.

[Verified SVG](examples/doi-co/ban-chuan.svg) · [Reference PNG and matching render](examples/doi-co/ban-chuan.png) · [Difference heatmap](examples/doi-co/sai-khac.png)

### SVG file properties

![Properties window for ban-chuan.svg showing the SVG file type and size](examples/doi-co/svg-properties.jpg)

| Property | Value |
| --- | --- |
| File type | SVG (`.svg`) |
| File size | 14,400,497 bytes |
| Canvas | 1200 × 675 px |
| `viewBox` | `0 0 1200 675` |
| SVG `<path>` elements | 157,269 |

### Pixel verification results

These results were measured on Windows x64 with Node.js 24.13.1. A pixel counts as a mismatch if any of its four RGBA channels differs from the reference. The tool saves the verified SVG and report when a fresh render at the reference size has **zero mismatched pixels**.

| Metric | Grassy hills |
| --- | ---: |
| Dimensions | 1200 × 675 px |
| Total pixels | 810,000 |
| Mismatched pixels before → after | **809,979 → 0** |
| Matching pixels before → after | 21 → 810,000 (100%) |
| Maximum absolute channel error before → after | 214 → 0 |
| Mean absolute RGBA channel error before → after | 22.5245 → 0 |
| Full report | [JSON report](examples/doi-co/nghiem-thu.json) |

Channel errors are measured on a 0–255 scale. The heatmap shows differences **before** correction. The JSON report contains the full precision of the values rounded in the table.

## Install and try it

Install **Node.js 20 or later**. Extract the ZIP or clone the repository with `git clone`, then open a terminal in the folder containing `package.json`. These commands use Windows PowerShell. On macOS or Linux, replace `npm.cmd` with `npm`.

```powershell
npm.cmd ci
npm.cmd run demo
```

`npm ci` installs the locked dependency versions. `npm run demo` uses MCP to draw, preview, edit, save, reopen, and verify an SVG. Each demo run generates its own inputs and results in a new folder under `drawings/`. The resulting `nghiem-thu.json` should show `verified: true` and `after.mismatchedPixels: 0`.

Open the project folder in Codex to apply the drawing, pixel verification, and user-facing writing guidelines. [Project instructions for AI (Vietnamese)](AGENTS.md)

## Connect to Codex

After running `npm ci`, register the tool from the project folder. Use `codex.cmd` in Windows PowerShell.

```powershell
$tool = (Get-Location).Path
$node = (Get-Command node.exe).Source
codex.cmd mcp add image-to-svg -- "$node" "$tool\src\server.mjs"
codex.cmd mcp list
```

On macOS or Linux, use `codex`.

```sh
codex mcp add image-to-svg -- "$(command -v node)" "$PWD/src/server.mjs"
codex mcp list
```

Restart Codex and open a new session to load the tool list. [Codex MCP setup documentation](https://learn.chatgpt.com/docs/extend/mcp?surface=cli#configure-with-the-cli)

For other MCP clients, choose `stdio`, set the command to `node`, and pass the absolute path to `src/server.mjs` as its argument. The server starts when the client connects.

## Draw and edit SVGs

Try this prompt in a session connected to Image to SVG.

> Use Image to SVG to draw a dark green leaf icon on a cream background at 512 × 512 px. Give the leaf path the ID `leaf`. Preview the drawing, center the leaf, and save it as `leaf.svg`.

Use `save_svg` before ending the session or switching drawings. The default output folder is `drawings/`, next to `package.json`. To edit an existing SVG, copy it into this folder and use `open_svg`. To use a different folder, set `SVG_WORKSPACE` when registering the server.

```powershell
codex.cmd mcp add image-to-svg --env "SVG_WORKSPACE=C:\Projects\drawings" -- "$node" "$tool\src\server.mjs"
```

## Compare and verify pixels

1. Copy the reference PNG into the drawings folder. Use an opaque PNG with the same dimensions as the SVG render. The input limits are 8 bits per channel, 16 MiB, 4,096 px per side, and 2,097,152 pixels in total.
2. Open an SVG with `open_svg` or create a canvas at the reference dimensions. Use `save_svg` to keep an editable copy before verification.
3. Call `compare_reference_png` with the PNG filename in `reference`. The result includes the mismatched pixel count, maximum channel error, and a difference heatmap. Brighter areas show larger differences.
4. Call `match_reference_png` with the same reference and a new folder name in `outputDirectory`. The tool adds a layer of SVG paths at the mismatched pixels, renders the SVG again, and checks each RGBA channel. It saves the result when no pixels differ.

Try this prompt in Codex with `draft.svg` and `reference.png` already in the drawings folder.

> Open `draft.svg` with Image to SVG and compare it with `reference.png`. Show the difference heatmap. Correct the differences and render it again. When zero pixels differ, save the results to the `verified` folder.

Each successful verification produces four files.

| File | Contents |
| --- | --- |
| `ban-chuan.svg` | The original drawing with a layer of correction paths when pixels differ. The layer uses the ID `hieu-chinh-pixel`, with a numeric suffix if the ID is already taken. |
| `ban-chuan.png` | A render of the verified SVG at the reference dimensions. |
| `sai-khac.png` | A heatmap of differences between the initial drawing and the reference. |
| `nghiem-thu.json` | Dimensions, matching and mismatched pixel counts, maximum and mean absolute channel errors before and after correction, and the correction layer ID. |

The 100% match applies at the reference dimensions. The correction layer can increase the SVG file size. To continue editing individual objects, open the SVG saved in step 2.

## Verify from the command line

From the project folder, pass a reference PNG, an SVG draft, and a new output folder. On macOS or Linux, use `npm` in place of `npm.cmd`.

```powershell
npm.cmd run pixel-match -- "drawings/reference.png" "drawings/draft.svg" "drawings/verified"
```

The CLI and MCP use the same verification routine. Use absolute paths or paths relative to the project folder. The command exits with a nonzero status if verification fails or the output folder already exists.

## MCP tools

| Tool | What it does |
| --- | --- |
| `new_canvas` | Creates an SVG canvas with pixel dimensions. |
| `open_svg` | Opens a static SVG and assigns IDs to objects that lack them. |
| `add_elements` | Adds basic shapes, paths, text, groups, gradients, and clipping paths in drawing order. |
| `list_elements` | Lists IDs, attributes, text, and parent groups. Supports pagination and filtering by ID. |
| `edit_elements` | Updates attributes or text, or deletes objects. If any operation fails, the whole edit is discarded. |
| `render_preview` | Returns a PNG preview in MCP clients that display images. |
| `save_svg` | Exports an editable SVG. Use a fresh filename if one already exists. |
| `compare_reference_png` | Compares pixels against a PNG of the same size and returns a difference heatmap. |
| `match_reference_png` | Corrects mismatched pixels and exports an SVG, PNG, heatmap, and report once verification confirms an exact match. |

`open_svg` accepts static UTF-8 SVG files up to 1 MiB. Use presentation attributes such as `fill`, `stroke`, and `font-size`. The importer rejects CSS in `style`, embedded images, animation, scripts, and external references. PNG previews use system fonts.

## Explore the source with Graphify

Download the [interactive graph](graphify-out/graph.html) and open it in a browser, or read the [architecture report](graphify-out/GRAPH_REPORT.md). Graphify indexed the source locally using static analysis. The HTML viewer opens as a file and loads its display library from a CDN.

To query or update the graph on another machine, install Graphify with `uv tool install graphifyy`, then run these commands from the project root. Codex can also use the included `$graphify` skill when you open the project in a new session.

```powershell
graphify query "How does pixel verification work?"
graphify update .
```

## Publish the source on GitHub

Create an empty **Public** repository on GitHub. Extract the ZIP, open a terminal in the folder containing `README.md`, and replace the example URL with the URL of your repository. [GitHub import instructions](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

```sh
git init -b main
git add .
git commit -m "Add Image to SVG"
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

Keep both README files and the `examples/` folder at the repository root so GitHub can display the previews and resolve the SVG links.
