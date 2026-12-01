import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, RootDocument, rootMetadata } from "./_root/document";

/**
 * 404 för URL:er som inte matchar någon route. Med två rotlayouter (route
 * groups app/(sv) och app/(en)) finns ingen gemensam rotlayout, så Next
 * renderar den här sidan med egen html/body (`experimental.globalNotFound`
 * i next.config.ts). Samma innehåll som Nexts standard-404 inuti den svenska
 * rotlayouten, som det såg ut före route groups.
 */
export const metadata: Metadata = {
  ...rootMetadata,
  openGraph: { ...rootMetadata.openGraph, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
};

export default function GlobalNotFound() {
  return (
    <RootDocument lang="sv">
      <title>404: This page could not be found.</title>
      <div
        style={{
          fontFamily: 'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"',
          height: "100vh",
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div>
          <style
            dangerouslySetInnerHTML={{
              __html:
                "body{color:#000;background:#fff;margin:0}.next-error-h1{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.next-error-h1{border-right:1px solid rgba(255,255,255,.3)}}",
            }}
          />
          <h1
            className="next-error-h1"
            style={{ display: "inline-block", margin: "0 20px 0 0", padding: "0 23px 0 0", fontSize: 24, fontWeight: 500, verticalAlign: "top", lineHeight: "49px" }}
          >
            404
          </h1>
          <div style={{ display: "inline-block" }}>
            <h2 style={{ fontSize: 14, fontWeight: 400, lineHeight: "49px", margin: 0 }}>This page could not be found.</h2>
          </div>
        </div>
      </div>
    </RootDocument>
  );
}
