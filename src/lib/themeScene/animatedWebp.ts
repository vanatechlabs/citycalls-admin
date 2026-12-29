// Joins still WebP pictures (canvas.toBlob) into one looping, see-through
// animated WebP, which Android and Flutter play without any extra library.
// Format: https://developers.google.com/speed/webp/docs/riff_container

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const little = (value: number, bytes: number) => Uint8Array.from({ length: bytes }, (_, i) => (value >>> (8 * i)) & 255);

function join(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
/** A RIFF chunk: name, size, data, and a zero when the size is odd. */
const chunk = (name: string, data: Uint8Array) => join([ascii(name), little(data.length, 4), data, new Uint8Array(data.length % 2)]);

/** The picture data of a still WebP: its ALPH (see-through part) and VP8 / VP8L chunks. */
function pictureChunks(file: Uint8Array) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const name = (at: number) => String.fromCharCode(...file.subarray(at, at + 4));
  if (name(0) !== 'RIFF' || name(8) !== 'WEBP') throw new Error('Not a WebP picture');
  const found: Uint8Array[] = [];
  for (let at = 12; at + 8 <= file.length;) {
    const size = view.getUint32(at + 4, true);
    const end = at + 8 + size + (size % 2);
    if (['ALPH', 'VP8 ', 'VP8L'].includes(name(at))) found.push(file.subarray(at, end));
    at = end;
  }
  if (found.length === 0) throw new Error('Empty WebP picture');
  return join(found);
}

export function animatedWebp(frames: Uint8Array[], width: number, height: number, frameMs: number): Uint8Array<ArrayBuffer> {
  const size = join([little(width - 1, 3), little(height - 1, 3)]);
  const body = join([
    ascii('WEBP'),
    chunk('VP8X', join([Uint8Array.of(0x12, 0, 0, 0), size])), // animation + see-through
    chunk('ANIM', new Uint8Array(6)), // clear background, loops for ever
    // Each frame covers the whole picture and replaces the one before (0x02).
    ...frames.map((frame) => chunk('ANMF', join([new Uint8Array(6), size, little(frameMs, 3), Uint8Array.of(0x02), pictureChunks(frame)]))),
  ]);
  return join([ascii('RIFF'), little(body.length, 4), body]);
}
