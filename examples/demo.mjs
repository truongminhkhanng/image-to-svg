import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { PNG } from 'pngjs'

const project = fileURLToPath(new URL('..', import.meta.url))
const defaultDirectory = path.join(project, 'drawings')
let directory
if (process.argv[2]) {
  directory = path.resolve(process.argv[2])
  await mkdir(directory, { recursive: true })
} else {
  await mkdir(defaultDirectory, { recursive: true })
  directory = await mkdtemp(path.join(defaultDirectory, 'demo-'))
}

const client = new Client({ name: 'image-to-svg-demo', version: '1.0.0' })
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.join(project, 'src', 'server.mjs')],
  env: { SVG_WORKSPACE: directory },
})

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args })
  assert.ok(!result.isError, result.content[0]?.text)
  return result.content
}

async function preview(maxDimension) {
  const blocks = await call('render_preview', { maxDimension })
  const image = blocks.find((block) => block.type === 'image')
  assert.equal(image?.mimeType, 'image/png')
  const png = Buffer.from(image.data, 'base64')
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
  return png
}

try {
  await client.connect(transport)
  const { tools } = await client.listTools()
  assert.ok(tools.some(({ name }) => name === 'compare_reference_png'))
  assert.ok(tools.some(({ name }) => name === 'match_reference_png'))
  await call('new_canvas', { width: 720, height: 480 })
  await call('add_elements', { elements: [
    { id: 'paper', tag: 'rect', attrs: { width: 720, height: 480, fill: '#f4e9d5' } },
    { id: 'frame', tag: 'rect', attrs: { x: 23, y: 23, width: 674, height: 434, rx: 20, fill: 'none', stroke: '#173c3a', 'stroke-width': 1.5 } },
    { id: 'label', tag: 'text', text: 'BƯU THIẾP • 01', attrs: { x: 52, y: 67, fill: '#173c3a', 'font-size': 14, 'letter-spacing': 3 } },
    { id: 'heading', tag: 'text', text: 'MỘT GÓC TRỜI', attrs: { x: 49, y: 128, fill: '#173c3a', 'font-size': 53, 'font-family': 'Georgia', 'font-weight': 700 } },
    { id: 'scene', tag: 'g' },
    { id: 'scene-frame', parentId: 'scene', tag: 'defs' },
    { id: 'scene-clip', parentId: 'scene-frame', tag: 'clipPath' },
    { id: 'scene-bound', parentId: 'scene-clip', tag: 'rect', attrs: { x: 49, y: 155, width: 622, height: 244, rx: 13 } },
    { id: 'landscape', parentId: 'scene', tag: 'g', attrs: { 'clip-path': 'url(#scene-clip)' } },
    { id: 'sky', parentId: 'landscape', tag: 'rect', attrs: { x: 49, y: 155, width: 622, height: 244, fill: '#d6e7d8' } },
    { id: 'sun', parentId: 'landscape', tag: 'circle', attrs: { cx: 385, cy: 249, r: 41, fill: '#e0ad55' } },
    { id: 'ridge', parentId: 'landscape', tag: 'path', attrs: { d: 'M 42 343 Q 116 320 182 258 Q 218 222 253 268 L 329 328 Q 356 348 385 322 L 428 290 Q 464 260 509 296 L 586 344 L 687 302 V 413 H 42 Z', fill: '#86a594' } },
    { id: 'hills', parentId: 'landscape', tag: 'path', attrs: { d: 'M 42 365 Q 173 298 292 344 T 516 341 Q 617 292 687 331 V 412 H 42 Z', fill: '#3d6c62' } },
    { id: 'foreground', parentId: 'landscape', tag: 'path', attrs: { d: 'M 42 386 Q 129 358 213 385 T 398 380 T 589 367 Q 640 364 687 382 V 412 H 42 Z', fill: '#173c3a' } },
    { id: 'birds', parentId: 'landscape', tag: 'path', attrs: { d: 'M 95 218 q 12 -9 23 0 q 12 -9 24 0 M 143 199 q 9 -7 17 0 q 8 -7 17 0', fill: 'none', stroke: '#3d6c62', 'stroke-width': 2, 'stroke-linecap': 'round' } },
    { id: 'caption', tag: 'text', text: 'NẮNG CHIỀU TRÊN TRIỀN ĐỒI', attrs: { x: 52, y: 433, fill: '#173c3a', 'font-size': 12, 'letter-spacing': 2 } },
    { id: 'dimensions', tag: 'text', text: '720 × 480', attrs: { x: 668, y: 433, fill: '#173c3a', 'font-size': 12, 'text-anchor': 'end' } },
  ] })

  const before = await preview(960)
  const [object] = await call('list_elements', { id: 'sun' })
  assert.equal(JSON.parse(object.text).elements[0].attrs.cx, '385')

  const failedEdit = await client.callTool({ name: 'edit_elements', arguments: { changes: [
    { op: 'update', id: 'sun', attrs: { cx: 123 } },
    { op: 'remove', id: 'missing' },
  ] } })
  assert.equal(failedEdit.isError, true)
  assert.deepEqual(await preview(960), before)

  await call('edit_elements', { changes: [
    { op: 'update', id: 'sun', attrs: { cx: 507, cy: 230, r: 47, fill: '#e88460' } },
  ] })
  const after = await preview(960)
  assert.notDeepEqual(before, after)
  const small = await preview(360)
  assert.equal(small.readUInt32BE(16), 360)
  assert.equal(small.readUInt32BE(20), 240)

  const filename = 'mot-goc-troi.svg'
  const svgFile = path.join(directory, filename)
  await call('save_svg', { filename })
  const svg = await readFile(svgFile, 'utf8')
  assert.match(svg, /<circle id="sun" cx="507" cy="230"/)
  const duplicate = await client.callTool({ name: 'save_svg', arguments: { filename } })
  assert.equal(duplicate.isError, true)
  assert.equal(await readFile(svgFile, 'utf8'), svg)

  await call('open_svg', { filename })
  assert.deepEqual(await preview(960), after)
  await writeFile(path.join(directory, 'truoc.png'), before, { flag: 'wx' })
  await writeFile(path.join(directory, 'sau.png'), after, { flag: 'wx' })

  await call('edit_elements', { changes: [
    { op: 'update', id: 'sun', attrs: { cx: 385, cy: 205, r: 41, fill: '#e0ad55' } },
  ] })
  const draft = await preview(960)
  const args = { reference: 'sau.png', outputDirectory: 'nghiem-thu' }
  const [comparison, heatmap] = await call('compare_reference_png', { reference: args.reference })
  const baseline = JSON.parse(comparison.text)
  assert.ok(baseline.mismatchedPixels > 0)
  assert.equal(heatmap.mimeType, 'image/png')

  const [matched] = await call('match_reference_png', args)
  const report = JSON.parse(matched.text)
  assert.equal(report.before.mismatchedPixels, baseline.mismatchedPixels)
  assert.equal(report.after.mismatchedPixels, 0)
  const correctedPng = await readFile(path.join(report.directory, report.files.png))
  assert.ok(PNG.sync.read(correctedPng).data.equals(PNG.sync.read(after).data), 'The exported PNG differs from the reference.')
  const correctedSvg = await readFile(path.join(report.directory, report.files.svg), 'utf8')
  assert.match(correctedSvg, /id="hieu-chinh-pixel"/)
  assert.doesNotMatch(correctedSvg, /<image\b/)
  assert.ok((await preview(960)).equals(draft), 'Pixel matching changed the active drawing.')
  const duplicateMatch = await client.callTool({ name: 'match_reference_png', arguments: args })
  assert.equal(duplicateMatch.isError, true)

  console.log(`MCP demo OK. Pixel verification: ${baseline.mismatchedPixels} → 0. Files saved in ${directory}`)
} finally {
  await client.close()
}
