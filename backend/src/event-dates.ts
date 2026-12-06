const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" });

export function todayInBelem(now = new Date()) {
  return dateFormatter.format(now);
}
