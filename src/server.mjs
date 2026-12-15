import { randomUUID } from 'node:crypto'
import { link, mkdir, open, realpath, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import * as z from 'zod/v4'
import { readBoundedFile } from './files.mjs'
import { compareReference, maxReferenceBytes, referenceDescription, savePixelMatch } from './pixel-match.mjs'
import { applyChanges, createSvg, elementTags, idPattern, listElements, maxSvgBytes, parseSvg, renderPreview, serializeSvg } from './svg.mjs'

const defaultWorkspace = fileURLToPath(new URL('../drawings', import.meta.url))
const workspace = path.resolve(process.env.SVG_WORKSPACE || defaultWorkspace)
const server = new McpServer({ name: 'image-to-svg', title: 'Image to SVG', version: '1.0.0' }, {
  instructions: [
    'Create or open a canvas, draw or edit objects by ID, then use render_preview to review the drawing before saving.',
    'Treat conversation details as a brief. Write short, clear, audience-appropriate copy for visible SVG text.',
    'Use example values as display content only when requested. Preserve exact text and data that the user marks for display.',
    'Ask for clarification only when the distinction would materially change the result.',
    'To match an opaque PNG, use its pixel dimensions, run compare_reference_png, then use match_reference_png to save the SVG and PNG after verifying zero differing pixels. Keep the active canvas for editing.',
  ].join(' '),
})

const id = z.string().regex(idPattern).describe('Unique SVG object ID, such as icon-body.')
const attribute = z.union([z.string().max(65_536), z.number()])
const attrs = z.record(z.string(), attribute).optional()
  .describe('SVG attributes keyed by name, for example {x:40,y:40,width:120,height:60,fill:"#245d4a"}.')
const text = z.string().max(8000).optional()
const reservedName = /^(?:con|prn|aux|nul|(?:com|lpt)[0-9¹²³])\s*(?:\.|$)/i
const filename = z.string().min(5).max(120)
  .regex(/^[\p{L}\p{N}_-][\p{L}\p{N}_ .-]*\.svg$/iu)
  .refine((name) => !reservedName.test(name), 'Reserved Windows filename.')
  .describe('Filename ending in .svg, inside the workspace. Example: icon.svg.')
const pngFilename = z.string().min(5).max(120)
  .regex(/^[\p{L}\p{N}_-][\p{L}\p{N}_ .-]*\.png$/iu)
  .refine((name) => !reservedName.test(name), 'Reserved Windows filename.')
  .describe('Opaque reference PNG filename inside the workspace. Example: mau.png.')
const folder = z.string().min(1).max(80)
  .regex(/^[\p{L}\p{N}_-](?:[\p{L}\p{N}_ .-]*[\p{L}\p{N}_-])?$/u)
  .refine((name) => !reservedName.test(name), 'Reserved Windows directory name.')
  .describe('Name of a new output directory inside the workspace.')

let document
let revision = 0
let pending = Promise.resolve()

function activeDocument() {
  if (!document) throw new Error('Start with new_canvas or open_svg.')
  return document
}

function setDocument(nextDocument) {
  document = nextDocument
  revision += 1
}

function textResult(data) {
  return { content: [{ type: 'text', text: JSON.stringify(data) }] }
}

async function readWorkspaceFile(name, extension, maxBytes, description) {
  const directory = await realpath(workspace)
  const input = await realpath(path.join(directory, name))
  if (path.dirname(path.relative(directory, input)) !== '.' || path.extname(input).toLowerCase() !== extension) {
    throw new Error(`The file must resolve to a ${extension} file in the workspace.`)
  }
  return readBoundedFile(input, maxBytes, description)
}

function register(name, description, inputSchema, handler, annotations = {}) {
  server.registerTool(name, { description, inputSchema, annotations: { openWorldHint: false, ...annotations } }, (input) => {
    // A file read or write can yield. Keep it in call order with canvas edits.
    const result = pending.then(async () => {
      try {
        return await handler(input)
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: error.message }] }
      }
    })
    pending = result.then(() => undefined)
    return result
  })
}

register('new_canvas', 'Start a blank SVG canvas. This replaces the active canvas. Save existing work first.', {
  width: z.int().min(1).max(8192),
  height: z.int().min(1).max(8192),
}, ({ width, height }) => {
  setDocument(createSvg(width, height))
  return textResult({ revision, width, height })
})

register('open_svg', 'Open a local static SVG in the workspace. This replaces the active canvas. Objects without IDs receive IDs for editing.', {
  filename,
}, async ({ filename }) => {
  const bytes = await readWorkspaceFile(filename, '.svg', maxSvgBytes, 'a static SVG file up to 1 MiB')
  const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  const nextDocument = parseSvg(source)
  const { width, height, viewBox, objectCount } = listElements(nextDocument, undefined, 0, 0)
  setDocument(nextDocument)
  return textResult({ revision, filename, width, height, viewBox, objectCount })
})

register('add_elements', 'Draw shapes, paths, text, or groups. Elements are appended in order. Put a parent group before its children in the batch. Use render_preview after drawing.', {
  elements: z.array(z.strictObject({
    id,
    tag: z.enum(elementTags),
    parentId: id.optional().describe('Parent object ID. Omit to append to the root of the canvas.'),
    attrs,
    text,
  })).min(1).max(100),
}, ({ elements }) => {
  setDocument(applyChanges(activeDocument(), elements.map((element) => ({ ...element, op: 'add' }))))
  return textResult({ revision, added: elements.map((element) => element.id) })
}, { destructiveHint: false })

register('list_elements', 'Read object IDs, SVG attributes, text, and parent IDs from the active canvas. The list follows drawing order.', {
  id: id.optional(),
  offset: z.int().min(0).max(999).default(0),
  limit: z.int().min(1).max(100).default(25),
}, ({ id, offset, limit }) => textResult({
  revision,
  ...listElements(activeDocument(), id, offset, limit),
}), { readOnlyHint: true })

register('edit_elements', 'Update or remove existing objects by ID. Use null to remove an attribute. Setting text replaces child text and spans. If any change fails, the whole batch is discarded.', {
  changes: z.array(z.discriminatedUnion('op', [
    z.strictObject({
      op: z.literal('update'),
      id,
      attrs: z.record(z.string(), attribute.nullable()).optional(),
      text,
    }),
    z.strictObject({ op: z.literal('remove'), id }),
  ])).min(1).max(100),
}, ({ changes }) => {
  setDocument(applyChanges(activeDocument(), changes))
  return textResult({ revision, changed: changes.map(({ id }) => id) })
})

register('render_preview', 'Render the active SVG and return a PNG image to inspect visually. The image preserves the aspect ratio.', {
  maxDimension: z.int().min(64).max(1600).default(960)
    .describe('Upper bound in pixels for the longer edge. Small SVGs keep their original size.'),
}, ({ maxDimension }) => {
  const image = renderPreview(activeDocument(), maxDimension)
  return { content: [
    { type: 'text', text: `Canvas revision ${revision}, ${image.width} × ${image.height} px.` },
    { type: 'image', data: Buffer.from(image.asPng()).toString('base64'), mimeType: 'image/png' },
  ] }
}, { readOnlyHint: true })

register('compare_reference_png', 'Compare the active SVG with an opaque PNG of the same size. Return RGBA mismatch counts and a heatmap where brighter pixels differ more.', {
  reference: pngFilename,
}, async ({ reference }) => {
  const active = activeDocument()
  const bytes = await readWorkspaceFile(reference, '.png', maxReferenceBytes, referenceDescription)
  const { width, height, stats, heatmap } = compareReference(active, bytes)
  return { content: [
    ...textResult({ revision, reference, width, height, ...stats }).content,
    { type: 'image', mimeType: 'image/png', data: heatmap.toString('base64') },
  ] }
}, { readOnlyHint: true })

register('match_reference_png', 'Export a new SVG with corrections only at mismatched pixels. Render it and require zero RGBA differences before saving the verified SVG, PNG, heatmap and JSON report. Continue editing on the active canvas.', {
  reference: pngFilename,
  outputDirectory: folder,
}, async ({ reference, outputDirectory }) => {
  const active = activeDocument()
  const bytes = await readWorkspaceFile(reference, '.png', maxReferenceBytes, referenceDescription)
  const directory = path.join(await realpath(workspace), outputDirectory)
  const report = await savePixelMatch(active, bytes, directory)
  return textResult({ revision, reference, directory, ...report })
}, { destructiveHint: false })

register('save_svg', 'Save the active editable SVG to a new file in the workspace. Choose a new filename if the file already exists.', {
  filename,
}, async ({ filename }) => {
  const svg = serializeSvg(activeDocument())
  await mkdir(workspace, { recursive: true })
  const directory = await realpath(workspace)
  const output = path.join(directory, filename)
  const temporary = path.join(directory, `.${randomUUID()}.tmp`)
  const file = await open(temporary, 'wx')
  try {
    try {
      await file.writeFile(svg)
    } finally {
      await file.close()
    }
    // Publish the completed file atomically without overwriting an existing drawing.
    await link(temporary, output).catch((error) => {
      if (error.code === 'EEXIST') throw new Error(`A file named ${filename} already exists.`)
      throw error
    })
  } finally {
    await unlink(temporary).catch((error) => console.error(`Temporary SVG cleanup failed: ${error.message}`))
  }
  return textResult({ revision, filename, path: output })
}, { destructiveHint: false })

await server.connect(new StdioServerTransport())
