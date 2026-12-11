const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 2400;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Pasted photos usually arrive as huge PNGs; anything over 5 MB or in another format gets re-encoded. */
export const needsShrink = (f: { size: number; type: string }) => f.size > MAX_BYTES || !ACCEPTED.includes(f.type);

/** Browser-only: re-encodes as JPEG with the long side at most 2400 px. Returns the original if it can't be decoded. */
export async function shrinkImage(file: File): Promise<File> {
  if (!needsShrink(file)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // transparent PNGs become white instead of black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.88));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
