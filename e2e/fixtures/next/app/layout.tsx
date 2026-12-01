import type { ReactNode } from "react";
import { SitecmsAnalytics } from "sitecms-next/analytics";
import { SitecmsPreview } from "sitecms-next/preview";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sv">
      <body>
        <nav>
          <a href="/">Start</a> · <a href="/om-oss">Om oss</a> · <a href="/tjanster">Tjänster</a> · <a href="/nyheter">Nyheter</a>
        </nav>
        {children}
        <SitecmsPreview />
        <SitecmsAnalytics />
      </body>
    </html>
  );
}
