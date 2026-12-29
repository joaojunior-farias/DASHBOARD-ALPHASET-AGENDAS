import { callBackend, forwardSiteVideo } from "@/server/backend";
export const runtime = "nodejs";
export function GET(request: Request) {
  return callBackend(
    request.headers,
    "/api/site/video",
    undefined,
    new URL(request.url).searchParams,
  );
}
export function POST(request: Request) {
  return forwardSiteVideo(request);
}
