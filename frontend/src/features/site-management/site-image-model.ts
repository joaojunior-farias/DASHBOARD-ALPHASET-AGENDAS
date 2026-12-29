export type FrameFormat = "story" | "feed";
/** Molduras exigem as medidas exatas; somente capas comuns são reduzidas. */
export function siteImageLayout(source: { width: number; height: number }, frame?: FrameFormat) {
  if (
    !Number.isSafeInteger(source.width) ||
    !Number.isSafeInteger(source.height) ||
    source.width <= 0 ||
    source.height <= 0 ||
    source.width * source.height > 50_000_000
  )
    throw new Error("Escolha uma imagem válida de até 50 megapixels.");
  const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
  const width = frame ? 1080 : Math.round(source.width * scale),
    height = frame ? (frame === "story" ? 1920 : 1350) : Math.round(source.height * scale);
  if (frame && (source.width !== width || source.height !== height))
    throw new Error(
      `A imagem não está nas medidas adequadas para ${frame === "story" ? "Stories" : "Feed"}. Envie um PNG de ${width} × ${height} pixels (${frame === "story" ? "9:16" : "4:5"}). O arquivo enviado tem ${source.width} × ${source.height} pixels.`,
    );
  const fit = Math.min(width / source.width, height / source.height);
  const drawWidth = source.width * fit,
    drawHeight = source.height * fit;
  return {
    width,
    height,
    drawWidth,
    drawHeight,
    x: (width - drawWidth) / 2,
    y: (height - drawHeight) / 2,
  };
}
