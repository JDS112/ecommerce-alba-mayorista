const TARGET_BYTES = 900 * 1024; // stays under 1 MB with headroom
const MAX_SIDE = 2000;
const KEEP = ["image/jpeg", "image/webp"];

export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Light JPEG/WEBP files go up as they are; anything heavier, and every PNG or other format (photos as PNG weigh several MB), is re-encoded. */
export const needsShrink = (f: { size: number; type: string }) => f.size > TARGET_BYTES || !KEEP.includes(f.type);

/** Quality and size steps tried in order until the JPEG fits under the target. */
const STEPS: [side: number, quality: number][] = [
  [MAX_SIDE, 0.85],
  [MAX_SIDE, 0.75],
  [1800, 0.68],
  [1600, 0.62],
  [1400, 0.56],
];

/** Browser-only: re-encodes as JPEG under 1 MB, long side at most 2000 px. Returns the original if it can't be decoded. */
export async function shrinkImage(file: File): Promise<File> {
  if (!needsShrink(file)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    let blob: Blob | null = null;
    for (const [side, quality] of STEPS) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, side);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // transparent PNGs become white instead of black
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
      if (blob && blob.size <= TARGET_BYTES) break;
    }
    bitmap.close();
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
