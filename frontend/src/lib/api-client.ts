/** Cliente das APIs do painel: mantém mensagens e status HTTP disponíveis para os formulários. */
export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(
  input?: Record<string, unknown>,
  endpoint:
    | "/api/monitoramento"
    | "/api/site"
    | `/api/clientes?busca=${string}`
    | "/api/clientes"
    | "/api/agenda"
    | "/api/sessao"
    | "/api/perfil"
    | "/api/usuarios"
    | "/api/fotografos"
    | "/api/calendario"
    | `/api/calendario?mes=${string}` = "/api/agenda",
) {
  const response = await fetch(
    endpoint,
    input
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      : { cache: "no-store" },
  );
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const data = result && typeof result === "object" ? (result as Record<string, unknown>) : {};
    const message =
      typeof data.error === "string" ? data.error : "O sistema está indisponível. Tente novamente.";
    throw new RequestError(message, response.status);
  }
  return result as T;
}
