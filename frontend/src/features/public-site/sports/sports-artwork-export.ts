import type { ArtworkFormat } from "./sports-artwork-model";

export function artworkFilename(title: string, format: ArtworkFormat) {
  const name = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .slice(0, 70);
  return `alpha-set-eu-vou-${name}-${format}.png`;
}
export async function createArtworkFile(
  canvas: Pick<HTMLCanvasElement, "toBlob">,
  options: {
    hasPhoto: boolean;
    frameReady: boolean;
    filename: string;
  },
) {
  // A mesma verificação protege os dois destinos, mesmo fora do estado visual dos botões.
  if (!options.hasPhoto) throw new Error("Escolha sua foto antes de baixar ou enviar a arte.");
  if (!options.frameReady) throw new Error("Aguarde o carregamento da moldura.");
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => {
      if (!value?.size) reject(new Error("Não foi possível gerar a arte PNG. Tente novamente."));
      else resolve(value);
    }, "image/png"),
  );
  return new File([blob], options.filename, { type: "image/png" });
}
