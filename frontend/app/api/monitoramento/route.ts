import { callBackend } from "@/server/backend";
export function GET(request: Request) {
  return callBackend(request.headers, "/api/monitoramento");
}
