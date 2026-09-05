import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://mustefausman-occd.et"),
  title: "Mustefa Usman OCCD | Soft Drinks Distribution",
  description:
    "Mustefa Usman OCCD is an authorized regional soft drinks and beverage distribution enterprise operating centralized warehouse and vehicle sales routes across Bale Robe, Ginir, and the Bale Zone.",
  keywords: [
    "Mustefa Usman OCCD",
    "Soft Drinks Distribution",
    "Beverage Distribution Ethiopia",
    "Bale Robe soft drinks",
    "Ginir soft drinks",
    "Coca-Cola distribution",
    "Sprite",
    "Fanta",
    "Ambo Mineral Water",
    "Returnable glass bottles",
    "Direct Store Delivery",
  ],
  authors: [{ name: "Mustefa Usman OCCD" }],
  openGraph: {
    title: "Mustefa Usman OCCD | Soft Drinks Distribution",
    description:
      "Refreshing Every Route. Delivering Every Moment. Authorized beverage distribution across Bale Robe & Ginir hubs.",
    type: "website",
    locale: "en_US",
    siteName: "Mustefa Usman OCCD",
    images: [
      {
        url: "/logo/occd-logo.png",
        width: 800,
        height: 800,
        alt: "Mustefa Usman OCCD Official Logo",
      },
    ],
  },
  icons: {
    icon: "/logo/occd-logo.png",
    apple: "/logo/occd-logo.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#E5192D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased selection:bg-occd-red-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
