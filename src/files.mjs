import { mkdir, open, rmdir, unlink } from 'node:fs/promises'
import path from 'node:path'

export async function readBoundedFile(filename, maxBytes, description) {
  const file = await open(filename, 'r')
  try {
    const stats = await file.stat()
    if (!stats.isFile() || stats.size > maxBytes) throw new Error(`Expected ${description}.`)
    const bytes = await file.readFile()
    if (bytes.length > maxBytes) throw new Error(`Expected ${description}.`)
    return bytes
  } finally {
    await file.close()
  }
}

export async function writeNewDirectory(directory, files) {
  await mkdir(path.dirname(directory), { recursive: true })
  await mkdir(directory).catch((error) => {
    if (error.code === 'EEXIST') throw new Error(`Output already exists: ${directory}. Choose a new directory.`)
    throw error
  })

  const created = []
  try {
    for (const [filename, bytes] of Object.entries(files)) {
      const output = path.join(directory, filename)
      const file = await open(output, 'wx')
      created.push(output)
      try {
        await file.writeFile(bytes)
      } finally {
        await file.close()
      }
    }
  } catch (error) {
    await Promise.allSettled(created.map((filename) => unlink(filename)))
    await rmdir(directory).catch(() => {})
    throw error
  }
}
