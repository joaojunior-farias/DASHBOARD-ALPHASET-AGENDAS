"use client";

import { useEffect, useState } from "react";
import { today } from "@/features/agenda/agenda-model";

// Keep open pages in sync at midnight, even when no data is being changed.
export function useToday() {
  const [date, setDate] = useState(today);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const current = today();
      setDate(current);
      const midnight = new Date(`${current}T00:00:00-03:00`).getTime();
      timer = setTimeout(refresh, Math.max(25, midnight + 86_400_000 - Date.now() + 25));
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return date;
}
