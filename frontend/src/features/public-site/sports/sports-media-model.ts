import type { SiteData, SiteVisualItem } from "@/features/public-site/shared/company-model";
export const updatedWorkDescription =
  "Da preparação à linha de chegada, registramos a energia, a superação e as conquistas de quem vive o esporte.";
export function workDescription(value: string) {
  return !value ||
    value ===
      "Corridas, desafios e conquistas que já passaram pelas nossas lentes. Um pouco do que vivemos junto de quem faz o esporte acontecer."
    ? updatedWorkDescription
    : value;
}
export function isWorkVideo(url: string) {
  if (
    /^\/api\/site\/video\?id=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
      url,
    )
  )
    return true;
  try {
    const parsed = new URL(url, "https://alphasetstudio.com.br");
    return (
      parsed.protocol === "https:" &&
      !parsed.username &&
      !parsed.password &&
      /\.(mp4|webm)$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}
export function previewWorkItems(data: SiteData): SiteVisualItem[] {
  const images = [
    ...(data.instagram?.posts || []).map((post) => post.imageUrl),
    ...data.entries
      .filter((entry) => entry.published && entry.segment === "sports")
      .map((entry) => entry.coverUrl),
    "/capa-corrida.jpg",
  ].filter(Boolean);
  const unique = [...new Set(images)];
  return Array.from({ length: 15 }, (_, index) => ({
    title: [
      "A energia da largada",
      "O esporte de perto",
      "Cada conquista importa",
      "Histórias em movimento",
      "Nosso olhar no esporte",
    ][index % 5],
    description: "",
    imageUrl: unique[index % unique.length],
    url: "",
  }));
}
