/** A photo, made small. One of a meal is only used for the estimate and never saved. */
export interface Photo {
  url: string
  /** The same in base64, without what comes before the comma. */
  data: string
  /** How wide it is for its height. */
  shape: number
}
/** How big a photo may stay, and as what it is kept. */
interface Keep {
  side: number
  type: string
  quality: number
}
const MEAL: Keep = { side: 1024, type: 'image/jpeg', quality: 0.84 }
/** For the wall: sharp on a big screen, and see-through where the picture is. */
export const PRINT: Keep = { side: 1600, type: 'image/webp', quality: 0.86 }

export function shrink(from: CanvasImageSource, width: number, height: number, keep = MEAL): Photo {
  const by = Math.min(1, keep.side / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * by)
  canvas.height = Math.round(height * by)
  canvas.getContext('2d')!.drawImage(from, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL(keep.type, keep.quality)
  return { url, data: url.slice(url.indexOf(',') + 1), shape: canvas.width / canvas.height }
}

/** Reads a file you chose, dropped or pasted. Throws a sentence that can be shown as it is. */
export async function readPhoto(file: Blob, keep = MEAL): Promise<Photo> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test((file as File).name ?? '')
    throw new Error(heic ? 'This browser can’t open iPhone HEIC photos. Save it as a JPEG first.' : 'That isn’t a photo this browser can open.')
  }
  const photo = shrink(image, image.width, image.height, keep)
  image.close()
  return photo
}
