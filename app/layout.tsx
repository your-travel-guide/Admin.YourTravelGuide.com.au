import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "YourTravelGuide Admin", template: "%s · YourTravelGuide Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>{children}</body>
    </html>
  );
}
