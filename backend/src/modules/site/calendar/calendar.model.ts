import { publicHttpsUrl } from "../site.model.js";
const text = (value: unknown, max: number) =>
  typeof value === "string" &&
  value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
    ? value.trim()
    : null;
export function validSiteDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function calendarValues(input: Record<string, unknown>) {
  const title = text(input.title, 140),
    location = text(input.location, 180),
    city = text(input.city, 100),
    modality = text(input.modality, 80),
    distances = text(input.distances, 120);
  const startTime = text(input.startTime, 5),
    gatheringTime = text(input.gatheringTime, 5),
    whatsapp = text(input.whatsapp, 15);
  const organizer = text(input.organizer ?? "", 140),
    kitPriceCents = input.kitPriceCents === undefined ? null : input.kitPriceCents,
    registrationStatus = input.registrationStatus ?? "open";
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  const coverRemoteUrl = input.coverRemoteUrl === "" ? "" : publicHttpsUrl(input.coverRemoteUrl);
  const coverAssetId =
    input.coverAssetId === null
      ? null
      : typeof input.coverAssetId === "string" &&
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.coverAssetId)
        ? input.coverAssetId
        : undefined;
  if (
    !title ||
    !location ||
    city === null ||
    !modality ||
    !distances ||
    !startTime ||
    !time.test(startTime) ||
    gatheringTime === null ||
    (gatheringTime && !time.test(gatheringTime)) ||
    organizer === null ||
    (kitPriceCents !== null &&
      (typeof kitPriceCents !== "number" ||
        !Number.isSafeInteger(kitPriceCents) ||
        kitPriceCents < 0 ||
        kitPriceCents > 99999999)) ||
    (registrationStatus !== "open" &&
      registrationStatus !== "soon" &&
      registrationStatus !== "closed") ||
    whatsapp === null ||
    (whatsapp !== "" && !/^\d{10,15}$/.test(whatsapp)) ||
    (registrationStatus === "open" && !whatsapp) ||
    !validSiteDate(input.eventDate) ||
    typeof input.published !== "boolean" ||
    coverRemoteUrl === null ||
    coverAssetId === undefined
  )
    return null;
  return {
    title,
    location,
    city,
    modality,
    distances,
    startTime,
    gatheringTime,
    whatsapp,
    organizer,
    kitPriceCents: kitPriceCents as number | null,
    registrationStatus: registrationStatus as "open" | "soon" | "closed",
    eventDate: input.eventDate,
    published: input.published,
    coverRemoteUrl,
    coverAssetId,
  };
}
