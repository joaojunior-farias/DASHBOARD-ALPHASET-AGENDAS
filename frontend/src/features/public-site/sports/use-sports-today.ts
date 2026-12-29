"use client";
import { useEffect, useState } from "react";
import { sportsToday } from "./sports-calendar-model";
export function useSportsToday(initial: string) {
  const [today, setToday] = useState(initial);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const now = new Date();
      setToday(sportsToday(now));
      // Belém usa UTC−3. Recalcula na virada do dia mesmo com a página aberta.
      const midnight = new Date(sportsToday(now) + "T00:00:00-03:00").getTime() + 86400000;
      timer = setTimeout(update, Math.max(1, midnight - now.getTime() + 50));
    };
    const resume = () => {
      clearTimeout(timer);
      update();
    };
    update();
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  return today;
}
