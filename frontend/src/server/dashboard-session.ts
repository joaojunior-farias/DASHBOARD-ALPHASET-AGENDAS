import { callBackend } from "./backend";
export type DashboardSession = {
  signedIn: boolean;
  role: "master" | "operator";
  permissions: string[];
};
export async function dashboardSession(
  headers: Pick<Headers, "get">,
): Promise<DashboardSession | null> {
  const response = await callBackend(headers, "/api/sessao");
  if (!response.ok) return null;
  const session = await response.json().catch(() => null);
  return session?.signedIn && ["master", "operator"].includes(session.role) ? session : null;
}
export async function dashboardRole(headers: Pick<Headers, "get">) {
  return (await dashboardSession(headers))?.role ?? null;
}
