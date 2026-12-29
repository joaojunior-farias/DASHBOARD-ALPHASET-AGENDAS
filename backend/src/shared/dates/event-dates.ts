/** Datas operacionais usam America/Belem, independentemente do fuso horário configurado no servidor. */
const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Belem" });

export function todayInBelem(now = new Date()) {
  return dateFormatter.format(now);
}
