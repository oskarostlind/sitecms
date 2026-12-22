import type { ReactNode } from "react";
import { SitecmsAnalytics } from "sitecms-next/analytics";
import { SitecmsPreview } from "sitecms-next/preview";
import "./globals.css";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sv">
      <body>
        {children}
        <SitecmsPreview />
        <SitecmsAnalytics />
      </body>
    </html>
  );
}
