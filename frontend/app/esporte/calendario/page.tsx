import { SportsPublicPage } from "@/features/public-site/shared/sports-public-page";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return <SportsPublicPage page="calendar" />;
}
