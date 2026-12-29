import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { publicAddress } from "../../../integrations/album-platforms/link-preview.service.js";
import { publicHttpsUrl } from "../site.model.js";
const maximumBytes = 20_000_000;
export function posterMime(content: Buffer) {
  if (content.length < 24) return null;
  if (content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return "image/png";
  if (content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) return "image/jpeg";
  if (content.toString("ascii", 0, 4) === "RIFF" && content.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}
export function posterFilename(title: string, mime: string) {
  const name =
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90) || "evento";
  return `cartaz-${name}.${mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg"}`;
}
export async function posterTarget(input: string, resolve = lookup) {
  const normalized = publicHttpsUrl(input);
  if (!normalized) throw new Error("Endereço de cartaz inválido.");
  const url = new URL(normalized);
  const addresses = await resolve(url.hostname, { all: true, family: 4 });
  if (!addresses.length || addresses.some(({ address }) => !publicAddress(address)))
    throw new Error("Cartaz indisponível.");
  return { url, address: addresses[0].address };
}
/** Fixa o IP verificado na conexão TLS e revalida cada redirecionamento; nunca encaminha cookies. */
export async function fetchRemotePoster(
  input: string,
  signal = AbortSignal.timeout(8000),
  redirects = 0,
): Promise<Buffer> {
  const target = await Promise.race([
    posterTarget(input),
    new Promise<never>((_, reject) => {
      if (signal.aborted) reject(new Error("Tempo de download excedido."));
      else
        signal.addEventListener("abort", () => reject(new Error("Tempo de download excedido.")), {
          once: true,
        });
    }),
  ]);
  return new Promise((resolve, reject) => {
    const request = get(
      target.url,
      {
        signal,
        family: 4,
        agent: false,
        lookup: (_hostname, _options, callback) => callback(null, target.address, 4),
        headers: { Accept: "image/jpeg,image/png,image/webp" },
      },
      (response) => {
        if ([301, 302, 303, 307, 308].includes(response.statusCode ?? 0)) {
          response.resume();
          if (!response.headers.location || redirects >= 3)
            return reject(new Error("Redirecionamento de cartaz inválido."));
          try {
            resolve(
              fetchRemotePoster(
                new URL(response.headers.location, target.url).href,
                signal,
                redirects + 1,
              ),
            );
          } catch (error) {
            reject(error);
          }
          return;
        }
        if (
          response.statusCode !== 200 ||
          Number(response.headers["content-length"]) > maximumBytes
        ) {
          response.destroy();
          reject(new Error("Cartaz indisponível ou muito grande."));
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on("error", reject);
        response.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > maximumBytes) {
            response.destroy();
            reject(new Error("Cartaz muito grande."));
          } else chunks.push(chunk);
        });
        response.on("end", () => {
          const content = Buffer.concat(chunks);
          if (!posterMime(content)) reject(new Error("O cartaz precisa ser JPG, PNG ou WebP."));
          else resolve(content);
        });
      },
    );
    request.on("error", reject);
  });
}
