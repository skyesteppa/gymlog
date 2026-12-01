// Back-up: alle gegevens (ook foto's) in één JSON-bestand, en terugzetten.
import { db, type BodyWeight, type Photo, type Session, type SettingRow, type Waist } from '../db'
import { todayISO } from './dates'

export interface BackupFile {
  app: 'gymlog'
  version: 1
  exportedAt: number
  sessions: Session[]
  bodyweight: BodyWeight[]
  waist: Waist[]
  settings: SettingRow[]
  photos: (Omit<Photo, 'blob'> & { data: string })[]
}

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export function dataURLToBlob(dataURL: string): Blob {
  const [head, b64] = dataURL.split(',')
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? 'application/octet-stream'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

export async function buildBackup(): Promise<BackupFile> {
  const [sessions, bodyweight, waist, settings, photos] = await Promise.all([
    db.sessions.toArray(),
    db.bodyweight.toArray(),
    db.waist.toArray(),
    db.settings.toArray(),
    db.photos.toArray(),
  ])
  const photoData = await Promise.all(
    photos.map(async ({ blob, ...rest }) => ({ ...rest, data: await blobToDataURL(blob) })),
  )
  return {
    app: 'gymlog',
    version: 1,
    exportedAt: Date.now(),
    sessions,
    bodyweight,
    waist,
    settings: settings.filter((s) => s.key !== 'lastBackup'),
    photos: photoData,
  }
}

/** Maak het back-upbestand klaar (stap 1). Delen gebeurt apart, met een tik (vereist door iOS). */
export async function prepareBackupFile(): Promise<File> {
  const data = await buildBackup()
  const json = JSON.stringify(data)
  return new File([json], `gymlog-backup-${todayISO()}.json`, { type: 'application/json' })
}

/** Deel of bewaar het bestand (stap 2). Geeft true als het gelukt is. */
export async function shareBackupFile(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Gymlog back-up' })
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // Delen mislukt: val terug op downloaden
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

export function parseBackup(text: string): BackupFile {
  let data: BackupFile
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Dit bestand is geen geldige back-up (geen JSON).')
  }
  if (data?.app !== 'gymlog' || data.version !== 1 || !Array.isArray(data.sessions)) {
    throw new Error('Dit bestand is geen Gymlog-back-up.')
  }
  return data
}

export function describeBackup(b: BackupFile): string {
  return `${b.sessions.length} trainingen, ${b.bodyweight.length} gewichtsmetingen, ${b.waist.length} taillemetingen, ${b.photos.length} foto's`
}

/** Zet een back-up terug. Vervangt ALLE huidige gegevens. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  const photos: Photo[] = b.photos.map(({ data, ...rest }) => ({ ...rest, blob: dataURLToBlob(data) }))
  await db.transaction('rw', [db.sessions, db.bodyweight, db.waist, db.settings, db.photos], async () => {
    await Promise.all([db.sessions.clear(), db.bodyweight.clear(), db.waist.clear(), db.settings.clear(), db.photos.clear()])
    await db.sessions.bulkAdd(b.sessions)
    await db.bodyweight.bulkAdd(b.bodyweight)
    await db.waist.bulkAdd(b.waist)
    await db.settings.bulkAdd(b.settings)
    await db.photos.bulkAdd(photos)
    await db.settings.put({ key: 'lastBackup', value: b.exportedAt })
  })
}
