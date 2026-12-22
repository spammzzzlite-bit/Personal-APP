/** A photo of a meal, made small. It is only used for the estimate and never saved. */
export interface Photo {
  url: string
  /** The same in base64, without what comes before the comma. */
  data: string
}
const SIDE = 1024

export function shrink(from: CanvasImageSource, width: number, height: number): Photo {
  const by = Math.min(1, SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * by)
  canvas.height = Math.round(height * by)
  canvas.getContext('2d')!.drawImage(from, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL('image/jpeg', 0.84)
  return { url, data: url.slice(url.indexOf(',') + 1) }
}

/** Reads a file you chose, dropped or pasted. Throws a sentence that can be shown as it is. */
export async function readPhoto(file: Blob): Promise<Photo> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test((file as File).name ?? '')
    throw new Error(heic ? 'This browser can’t open iPhone HEIC photos. Save it as a JPEG first.' : 'That isn’t a photo this browser can open.')
  }
  const photo = shrink(image, image.width, image.height)
  image.close()
  return photo
}
