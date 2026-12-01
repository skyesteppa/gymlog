// Foto's verkleinen naar max 1200 px breed (JPEG) voor ze bewaard worden.

export async function compressImage(file: Blob, maxW = 1200, quality = 0.8): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, maxW / img.naturalWidth)
    const width = Math.round(img.naturalWidth * scale)
    const height = Math.round(img.naturalHeight * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas niet beschikbaar')
    ctx.drawImage(img, 0, 0, width, height)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Comprimeren mislukt'))), 'image/jpeg', quality),
    )
    return { blob, width, height }
  } finally {
    URL.revokeObjectURL(url)
  }
}
