import JSZip from 'jszip'
import type { ProjectFile } from './codegen.ts'

// ── Project Download ────────────────────────────────────────────────
// Bundles generated project files into a zip and triggers browser download.

export async function downloadProjectZip(
  files: ReadonlyArray<ProjectFile>,
  projectName: string,
): Promise<void> {
  const zip = new JSZip()
  const folder = zip.folder(projectName)
  if (!folder) return

  for (const file of files) {
    folder.file(file.path, file.content)
  }

  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${projectName}.zip`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function downloadSingleFile(
  content: string,
  filename: string,
  mimeType = 'text/plain',
): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
