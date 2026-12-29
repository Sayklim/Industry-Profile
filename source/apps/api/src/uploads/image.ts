// Decodes an upload and writes it out again, so only complete, reasonably sized images are stored and nothing
// else in the file (camera and location data, appended content) survives. Animations keep their first frame.
import sharp from "sharp";
import { ApiError } from "../common/errors.js";

/** 50 megapixels covers phone cameras; decoding needs about 4 bytes of memory per pixel. */
const MAX_SIDE = 10_000, MAX_PIXELS = 50_000_000;
sharp.cache(false); // keep memory low on small shared servers
sharp.concurrency(1);

export async function normalizeImage(input: Buffer, mime: string): Promise<Buffer> {
  try {
    const { width, height } = await sharp(input, { limitInputPixels: false }).metadata(); // reads the header only
    if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) throw new ApiError(413, "too_big");
    // "error" refuses truncated or corrupt data, but not the harmless warnings some cameras cause.
    const img = sharp(input, { failOn: "error", limitInputPixels: MAX_PIXELS }).autoOrient(); // rotate before the tag is removed
    const out = mime == "image/png" ? img.png() : mime == "image/jpeg" ? img.jpeg({ quality: 90 }) : img.webp({ quality: 90, lossless: input.includes("VP8L") });
    return await out.toBuffer();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(415, "bad_image");
  }
}
