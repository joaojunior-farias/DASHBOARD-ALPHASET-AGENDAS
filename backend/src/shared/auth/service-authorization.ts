import { timingSafeEqual } from "node:crypto";
export function serviceAuthorization(internal: string | undefined, publicRead: string | undefined) {
  if (
    !internal ||
    !publicRead ||
    !/^[a-f0-9]{64}$/.test(internal) ||
    !/^[a-f0-9]{64}$/.test(publicRead) ||
    internal === publicRead
  )
    throw new Error(
      "Configure API_SERVICE_TOKEN e API_PUBLIC_TOKEN com tokens diferentes de 64 caracteres hexadecimais.",
    );
  const same = (a: string, b: string) => {
    const left = Buffer.from(a),
      right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
  };
  return (request: Request) => {
    const authorization = request.headers.get("authorization") || "";
    if (same(authorization, "Bearer " + internal)) return "internal";
    if (same(authorization, "Bearer " + publicRead)) {
      const path = new URL(request.url).pathname;
      if (
        request.method === "GET" &&
        ["/api/site", "/api/site/imagem", "/api/site/video", "/api/site/cartaz"].includes(path)
      )
        return "public";
    }
    return null;
  };
}
