export const maxSiteVideoBytes = 100_000_000;
export function siteVideoId(url: string) {
  return (
    /^\/api\/site\/video\?id=([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.exec(
      url,
    )?.[1] ?? null
  );
}
export function validVideoFile(content: Buffer, mime: string) {
  if (content.length < 32 || content.length > maxSiteVideoBytes) return false;
  if (mime === "video/mp4")
    return (
      content.toString("ascii", 4, 8) === "ftyp" &&
      content.readUInt32BE(0) >= 16 &&
      content.readUInt32BE(0) <= content.length
    );
  return (
    mime === "video/webm" &&
    content.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) &&
    content.subarray(0, 4096).includes(Buffer.from("webm"))
  );
}
/** Single HTTP byte ranges, inclusive. null means an unsatisfiable/invalid range. */
export function videoByteRange(
  header: string | null,
  size: number,
): { start: number; end: number } | null {
  if (!header) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : null,
    last = match[2] ? Number(match[2]) : null;
  if (
    (first !== null && !Number.isSafeInteger(first)) ||
    (last !== null && !Number.isSafeInteger(last))
  )
    return null;
  if (first === null)
    return last && last > 0 ? { start: Math.max(0, size - last), end: size - 1 } : null;
  if (first >= size || (last !== null && last < first)) return null;
  return { start: first, end: Math.min(last ?? size - 1, size - 1) };
}
