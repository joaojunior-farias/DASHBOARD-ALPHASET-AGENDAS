import { callBackend, forwardPost } from "@/server/backend";
export function GET(request: Request) {
  return callBackend(
    request.headers,
    "/api/site/imagem",
    undefined,
    new URL(request.url).searchParams,
  );
}
