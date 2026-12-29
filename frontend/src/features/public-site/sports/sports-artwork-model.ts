export type ArtworkFormat = "story" | "feed";
export type PhotoAdjustment = { zoom: number; rotation: number; x: number; y: number };
export const initialAdjustment: PhotoAdjustment = { zoom: 1, rotation: 0, x: 0, y: 0 };
export function artworkSize(format: ArtworkFormat) {
  return { width: 1080, height: format === "story" ? 1920 : 1350 };
}
export function photoPlacement(
  image: { width: number; height: number },
  format: ArtworkFormat,
  adjustment: PhotoAdjustment,
) {
  const size = artworkSize(format),
    scale = Math.max(size.width / image.width, size.height / image.height) * adjustment.zoom;
  return {
    x: size.width / 2 + adjustment.x * size.width,
    y: size.height / 2 + adjustment.y * size.height,
    width: image.width * scale,
    height: image.height * scale,
    rotation: (adjustment.rotation * Math.PI) / 180,
  };
}
export function artworkFileError(file: { size: number; type: string }) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Escolha uma foto JPG, PNG ou WebP.";
  if (file.size > 15_000_000) return "Sua foto deve ter no máximo 15 MB.";
  if (!file.size) return "A foto está vazia. Escolha outro arquivo.";
  return "";
}
