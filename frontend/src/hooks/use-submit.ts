"use client";

import { type FormEvent, useRef, useState } from "react";
import { RequestError } from "@/lib/api-client";

/** Bloqueia envios simultâneos enquanto a operação do formulário está pendente. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function submit(
    event: FormEvent<HTMLFormElement>,
    action: (values: FormData) => Promise<void>,
  ) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action(new FormData(event.currentTarget));
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Falha ao salvar. Tente novamente.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { busy, error, submit };
}
