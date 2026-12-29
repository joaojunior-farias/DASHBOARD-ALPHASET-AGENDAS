import { TestSportsPage } from "@/features/public-site/shared/test-sports-page";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return <TestSportsPage page="calendar" />;
}
