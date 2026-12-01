import { GuideShell } from "@/components/guides/GuideShell";

export default function FunktionerLayout({ children }: { children: React.ReactNode }) {
  return <GuideShell active="funktioner">{children}</GuideShell>;
}
