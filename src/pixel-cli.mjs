import path from 'node:path'
import { readBoundedFile } from './files.mjs'
import { maxReferenceBytes, referenceDescription, savePixelMatch } from './pixel-match.mjs'
import { maxSvgBytes, parseSvg } from './svg.mjs'

const args = process.argv.slice(2)
const usage = 'Usage: npm run pixel-match -- <reference.png> <draft.svg> <new-output-directory>'
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log(usage)
} else if (args.length !== 3) {
  console.error(usage)
  process.exitCode = 1
} else {
  const [referencePath, draftPath, outputPath] = args
  try {
    const [reference, draft] = await Promise.all([
      readBoundedFile(referencePath, maxReferenceBytes, referenceDescription),
      readBoundedFile(draftPath, maxSvgBytes, 'a static SVG file up to 1 MiB'),
    ])
    const document = parseSvg(new TextDecoder('utf-8', { fatal: true }).decode(draft))
    const directory = path.resolve(outputPath)
    const report = await savePixelMatch(document, reference, directory)
    console.log(JSON.stringify({ directory, ...report }, null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
