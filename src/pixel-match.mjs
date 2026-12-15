import { PNG } from 'pngjs'
import { writeNewDirectory } from './files.mjs'
import { createRenderer, serializeSvg } from './svg.mjs'

export const maxReferenceBytes = 16 * 1024 * 1024
export const referenceDescription = 'an opaque PNG file up to 16 MiB'
const maxPixels = 2_097_152
const maxSide = 4096
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')

function readReference(bytes) {
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(pngSignature) ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('Expected a PNG reference file.')
  }
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  if (!width || !height || width > maxSide || height > maxSide || width * height > maxPixels) {
    throw new Error('Reference PNG must have at most 2,097,152 pixels and 4096 pixels on either side.')
  }
  if (bytes[24] > 8) throw new Error('Export the reference as an 8-bit-per-channel PNG before comparing.')

  const reference = PNG.sync.read(bytes)
  for (let offset = 3; offset < reference.data.length; offset += 4) {
    if (reference.data[offset] !== 255) {
      throw new Error('Reference PNG must be fully opaque. Flatten it onto your intended background first.')
    }
  }
  return reference
}

function renderAtReferenceSize(svg, { width, height }) {
  const renderer = createRenderer(svg)
  if (renderer.width !== width || renderer.height !== height) {
    throw new Error(`SVG renders at ${renderer.width} × ${renderer.height}, but the reference is ${width} × ${height}. Use a canvas with the reference dimensions.`)
  }
  return renderer.render().asPng()
}

function comparePixels(reference, png) {
  const { width, height, data: expected } = reference
  const actual = PNG.sync.read(png)
  if (actual.width !== width || actual.height !== height) throw new Error('Rendered PNG dimensions changed.')
  const errors = new Uint8Array(width * height)
  let mismatchedPixels = 0
  let maxChannelError = 0
  let absoluteError = 0
  for (let index = 0; index < errors.length; index += 1) {
    const offset = index * 4
    const red = Math.abs(expected[offset] - actual.data[offset])
    const green = Math.abs(expected[offset + 1] - actual.data[offset + 1])
    const blue = Math.abs(expected[offset + 2] - actual.data[offset + 2])
    const alpha = 255 - actual.data[offset + 3]
    const error = Math.max(red, green, blue, alpha)
    errors[index] = error
    mismatchedPixels += Number(error !== 0)
    absoluteError += red + green + blue + alpha
    maxChannelError = Math.max(maxChannelError, error)
  }
  return {
    errors,
    stats: {
      totalPixels: errors.length,
      matchingPixels: errors.length - mismatchedPixels,
      mismatchedPixels,
      maxChannelError,
      meanAbsoluteRgbaError: absoluteError / expected.length,
    },
  }
}

function errorMap(width, height, errors) {
  const map = Buffer.alloc(errors.length * 4)
  for (let index = 0; index < errors.length; index += 1) {
    const error = errors[index]
    const offset = index * 4
    map[offset] = error
    map[offset + 1] = Math.round(error * 0.63)
    map[offset + 2] = Math.round(error * 0.24)
    map[offset + 3] = 255
  }
  return PNG.sync.write({ width, height, data: map }, { colorType: 2 })
}

function pixelLayer({ width, height, data }, errors, id) {
  const colors = new Map()
  for (let y = 0; y < height; y += 1) {
    const row = y * width
    let x = 0
    while (x < width) {
      if (errors[row + x] === 0) {
        x += 1
        continue
      }
      const color = data.readUInt32BE((row + x) * 4)
      let end = x + 1
      while (end < width && errors[row + end] !== 0 && data.readUInt32BE((row + end) * 4) === color) {
        end += 1
      }

      if (!colors.has(color)) colors.set(color, [])
      // A butt-capped stroke on a half pixel covers one row at native resolution.
      colors.get(color).push(`M${x} ${y}.5h${end - x}`)
      x = end
    }
  }

  const lines = [`<g id="${id}" aria-label="Pixel correction" fill="none" stroke-width="1" stroke-linecap="butt" shape-rendering="crispEdges">\n`]
  for (const [color, segments] of colors) {
    const rgb = (color >>> 8).toString(16).padStart(6, '0')
    lines.push(`<path stroke="#${rgb}" d="${segments.join('')}"/>\n`)
  }
  lines.push('</g>')
  return lines.join('')
}

function inspectDraft(document, referenceBytes) {
  const reference = readReference(referenceBytes)
  const svg = serializeSvg(document)
  const png = renderAtReferenceSize(svg, reference)
  const { errors, stats } = comparePixels(reference, png)
  return {
    reference, svg, png, errors, stats,
    heatmap: errorMap(reference.width, reference.height, errors),
  }
}

export function compareReference(document, referenceBytes) {
  const { reference: { width, height }, stats, heatmap } = inspectDraft(document, referenceBytes)
  return { width, height, stats, heatmap }
}

export async function savePixelMatch(document, referenceBytes, directory) {
  const draft = inspectDraft(document, referenceBytes)
  const { width, height } = draft.reference
  let svg = draft.svg
  let png = draft.png
  let after = draft.stats
  let correctionLayerId = null
  if (draft.stats.mismatchedPixels > 0) {
    const ids = new Set(Array.from(document.getElementsByTagName('*'), (element) => element.getAttribute('id')))
    correctionLayerId = 'hieu-chinh-pixel'
    for (let n = 2; ids.has(correctionLayerId); n += 1) correctionLayerId = `hieu-chinh-pixel-${n}`
    const layer = pixelLayer(draft.reference, draft.errors, correctionLayerId)
    // Preserve the original SVG viewport while putting corrections in output-pixel coordinates.
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n${draft.svg}\n${layer}\n</svg>\n`
    png = renderAtReferenceSize(svg, draft.reference)
    after = comparePixels(draft.reference, png).stats
    if (after.mismatchedPixels !== 0) {
      throw new Error(`Verification failed: ${after.mismatchedPixels} pixels still differ. No output was saved.`)
    }
  }

  const files = { svg: 'ban-chuan.svg', png: 'ban-chuan.png', heatmap: 'sai-khac.png', report: 'nghiem-thu.json' }
  const report = {
    width, height, verified: true, before: draft.stats, after, correctionLayerId, files,
  }
  await writeNewDirectory(directory, {
    [files.svg]: svg,
    [files.png]: png,
    [files.heatmap]: draft.heatmap,
    [files.report]: `${JSON.stringify(report, null, 2)}\n`,
  })
  return report
}
