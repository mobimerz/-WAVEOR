import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: { default: "ØWAVEOR Clothing Co.", template: "%s | ØWAVEOR" },
  description: "ØWAVEOR clothing: shirts and shorts drawn from deep space.",
  openGraph: { siteName: "ØWAVEOR", type: "website", images: ["/seed/banner.webp"] },
};
export const viewport: Viewport = { themeColor: "#050506" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
