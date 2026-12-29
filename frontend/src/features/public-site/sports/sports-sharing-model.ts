type ShareNavigator = {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
};
export const shareCancelled = (error: unknown) =>
  Boolean(error && typeof error === "object" && "name" in error && error.name === "AbortError");

export async function shareArtworkFile(
  file: File | null,
  hasPhoto: boolean,
  browser: ShareNavigator,
) {
  if (!hasPhoto || !file || !file.size || file.type !== "image/png")
    throw new Error("Escolha sua foto antes de enviar a arte.");
  // Compartilha somente o PNG composto. Não usa URL da moldura nem link do site.
  const data = { files: [file] };
  if (!browser.share || !browser.canShare || !browser.canShare(data)) return "unavailable";
  try {
    await browser.share(data);
    return "shared";
  } catch (error) {
    if (shareCancelled(error)) return "cancelled";
    throw error;
  }
}

export async function shareEventLink(data: ShareData, browser: ShareNavigator) {
  if (!browser.share) return "copy";
  try {
    await browser.share(data);
    return "shared";
  } catch (error) {
    return shareCancelled(error) ? "cancelled" : "copy";
  }
}
