import { callBackend, forwardPost } from "@/server/backend";
export function GET(request: Request) {
  return callBackend(request.headers, "/api/site", undefined, new URL(request.url).searchParams);
}
export function POST(request: Request) {
  return forwardPost(request, "/api/site");
}
