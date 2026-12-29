import { siteImageLayout } from "./site-image-model";
export async function prepareSiteImage(file: File, frame?: "story" | "feed") {
  if (file.size > 20_000_000 || !["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw new Error("Escolha JPG, PNG ou WebP de até 20 MB.");
  if (frame && file.type !== "image/png")
    throw new Error("A moldura precisa ser um PNG com a área da foto transparente.");
  const source = await createImageBitmap(file);
  try {
    const layout = siteImageLayout(source, frame);
    const canvas = document.createElement("canvas");
    canvas.width = layout.width;
    canvas.height = layout.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem.");
    context.drawImage(source, layout.x, layout.y, layout.drawWidth, layout.drawHeight);
    const image = canvas.toDataURL(frame ? "image/png" : "image/webp", 0.86);
    if (image.length > 2_790_000)
      throw new Error(
        "A imagem deve ter até 2 MB após otimização. Reduza o arquivo e tente novamente.",
      );
    return image;
  } finally {
    source.close();
  }
}
