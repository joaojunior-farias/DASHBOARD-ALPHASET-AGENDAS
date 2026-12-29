/** Ponte executada no servidor entre o Next.js e a API privada. Não importar este módulo em componentes de cliente. */
import { requestSite } from "./config";

type Endpoint =
  | "/api/monitoramento"
  | "/api/seguranca"
  | "/api/site"
  | "/api/site/cartaz"
  | "/api/site/imagem"
  | "/api/site/video"
  | "/api/clientes"
  | "/api/agenda"
  | "/api/calendario"
  | "/api/sessao"
  | "/api/usuarios"
  | "/api/fotografos"
  | "/api/perfil";
type HeadersReader = Pick<Headers, "get">;

function proxyError(message: string, status: number) {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

async function readBody(request: Request, limit: number) {
  const body = request.body;
  if (!body) return "";
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function callBackend(
  incoming: HeadersReader,
  endpoint: Endpoint,
  body?: string | ReadableStream<Uint8Array>,
  query?: URLSearchParams,
) {
  const site = requestSite(incoming);
  const publicEndpoint =
    endpoint === "/api/site" ||
    endpoint === "/api/site/imagem" ||
    endpoint === "/api/site/video" ||
    endpoint === "/api/site/cartaz";
  const allowed =
    site &&
    (publicEndpoint
      ? site.kind === "dashboard" || (site.kind === "site" && body === undefined)
      : endpoint === "/api/agenda"
        ? site.kind === "dashboard" || site.kind === "agenda"
        : site.kind === (endpoint === "/api/fotografos" ? "agenda" : "dashboard"));
  if (!site || !allowed) return proxyError("Página indisponível.", 404);

  const backend = process.env.BACKEND_URL;
  const publicRead = site.kind === "site";
  if (
    publicRead &&
    (process.env.API_SERVICE_TOKEN || process.env.DATABASE_URL || process.env.SESSION_SECRET)
  )
    return proxyError("Configuração do site público indisponível.", 503);
  const token = publicRead ? process.env.API_PUBLIC_TOKEN : process.env.API_SERVICE_TOKEN;
  if (!backend || !token || !/^[a-f0-9]{64}$/.test(token)) {
    console.error("Configure BACKEND_URL e a credencial do frontend.");
    return proxyError("Serviço temporariamente indisponível.", 503);
  }

  try {
    const url = new URL(backend);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      throw new Error("BACKEND_URL precisa ser uma origem HTTP ou HTTPS.");
    }
    const headers = new Headers({
      authorization: "Bearer " + token,
      "x-alpha-set-host": site.origin.host,
    });
    const forwardedIp = incoming.get("x-forwarded-for")?.split(",").at(-1)?.trim();
    if (forwardedIp && /^[0-9a-fA-F:.]{3,64}$/.test(forwardedIp))
      headers.set("x-alpha-client-ip", forwardedIp);
    for (const name of publicRead ? [] : ["cookie", "origin", "content-type", "sec-fetch-site"]) {
      const value = incoming.get(name);
      if (value !== null) headers.set(name, value);
    }
    if (endpoint === "/api/site/video" && incoming.get("range"))
      headers.set("Range", incoming.get("range")!);
    const target = new URL(endpoint, url);
    if (query) target.search = query.toString();
    const options: RequestInit & { duplex?: "half" } = {
      method: body === undefined ? "GET" : "POST",
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(
        endpoint === "/api/site/video"
          ? 300_000
          : endpoint === "/api/site" || endpoint === "/api/monitoramento"
            ? 40_000
            : 12_000,
      ),
      ...(body instanceof ReadableStream ? { duplex: "half" as const } : {}),
    };
    const upstream = await fetch(target, options);
    const responseHeaders = new Headers({ "Cache-Control": "private, no-store" });
    const contentType = upstream.headers.get("content-type");
    if (contentType) responseHeaders.set("Content-Type", contentType);
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    if (endpoint === "/api/site/cartaz") {
      const disposition = upstream.headers.get("content-disposition");
      if (disposition) responseHeaders.set("Content-Disposition", disposition);
    }
    if (endpoint === "/api/site/video")
      for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
        const value = upstream.headers.get(name);
        if (value !== null) responseHeaders.set(name, value);
      }
    for (const cookie of upstream.headers.getSetCookie())
      responseHeaders.append("Set-Cookie", cookie);
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch (cause) {
    console.error(
      "Falha ao conectar à API:",
      cause instanceof Error ? cause.message : "Erro desconhecido.",
    );
    return proxyError("Serviço temporariamente indisponível.", 503);
  }
}

export async function forwardPost(request: Request, endpoint: Endpoint) {
  const body = await readBody(
    request,
    endpoint === "/api/site"
      ? 3_000_000
      : endpoint === "/api/perfil"
        ? 50000
        : endpoint === "/api/agenda"
          ? 16384
          : 4096,
  );
  if (body === null) return proxyError("Solicitação muito grande.", 413);
  return callBackend(request.headers, endpoint, body);
}

/** Binary uploads bypass Next Proxy's 10 MB buffer. Authorization is enforced by the backend before it reads the stream. */
export async function forwardSiteVideo(request: Request) {
  const site = requestSite(request.headers),
    maxBytes = 100_000_000;
  if (site?.kind !== "dashboard") return proxyError("Página indisponível.", 404);
  if (
    request.headers.get("origin") !== site.origin.origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return proxyError("Solicitação inválida.", 403);
  if (
    !["video/mp4", "video/webm"].includes(
      request.headers.get("content-type")?.split(";")[0].trim() || "",
    )
  )
    return proxyError("Envie um vídeo MP4 ou WebM.", 415);
  if (Number(request.headers.get("content-length")) > maxBytes)
    return proxyError("O vídeo deve ter até 100 MB.", 413);
  if (!request.body) return proxyError("Escolha um vídeo para enviar.", 400);
  let bytes = 0,
    exceeded = false;
  const limited = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > maxBytes) {
          exceeded = true;
          controller.error(new Error("Vídeo acima de 100 MB."));
        } else controller.enqueue(chunk);
      },
    }),
  );
  const response = await callBackend(request.headers, "/api/site/video", limited);
  return exceeded ? proxyError("O vídeo deve ter até 100 MB.", 413) : response;
}
