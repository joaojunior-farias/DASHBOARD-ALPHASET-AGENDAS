export async function prepareSiteImage(file: File, frame?: "story" | "feed") {
  if (file.size > 20_000_000 || !["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw new Error("Escolha JPG, PNG ou WebP de até 20 MB.");
  if (frame && file.type !== "image/png")
    throw new Error("A moldura precisa ser um PNG com a área da foto transparente.");
  const source = await createImageBitmap(file);
  try {
    if (frame && (source.width !== 1080 || source.height !== (frame === "story" ? 1920 : 1350)))
      throw new Error(`Use PNG de 1080 × ${frame === "story" ? 1920 : 1350} pixels.`);
    const scale = frame ? 1 : Math.min(1, 1600 / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem.");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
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
