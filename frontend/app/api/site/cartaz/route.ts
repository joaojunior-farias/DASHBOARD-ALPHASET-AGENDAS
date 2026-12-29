import { callBackend } from "@/server/backend";
export function GET(request: Request) {
  return callBackend(
    request.headers,
    "/api/site/cartaz",
    undefined,
    new URL(request.url).searchParams,
  );
}
