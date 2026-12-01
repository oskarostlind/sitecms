import { GuideShell } from "@/components/guides/GuideShell";

export default function ForLayout({ children }: { children: React.ReactNode }) {
  return <GuideShell>{children}</GuideShell>;
}
