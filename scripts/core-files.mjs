import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// Git may check out text with CRLF. Only canonicalize known UTF-8 sources.
function digest(file) {
  const bytes = fs.readFileSync(file)
  const content = /(?:^|[\\/])LICENSE$|\.(?:css|js|json|lock|md|svg|txt)$/.test(file)
    ? bytes.toString('utf8').replaceAll('\r\n', '\n') : bytes
  return createHash('sha256').update(content).digest('hex')
}

export function coreFiles(root) {
  const files = {}
  function visit(directory, prefix = '') {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      const name = path.posix.join(prefix, entry.name)
      if (name === 'snapshot.json') continue
      const file = path.join(directory, entry.name)
      if (entry.isDirectory()) visit(file, name)
      else if (entry.isFile()) files[name] = digest(file)
      else throw new Error(`Unexpected core entry: ${name}`)
    }
  }
  visit(root)
  return files
}
