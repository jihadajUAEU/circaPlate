import "@fontsource-variable/dm-sans/standard.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./globals.css";

const description =
  "Coordinate surplus food rescues, safety checks, partner dispatch, and verified receipts. Every bite counts.";

export const metadata = {
  metadataBase: new URL("https://app.saveeverybite.com"),
  title: {
    default: "SaveEveryBite · Food Rescue Operations",
    template: "%s · SaveEveryBite",
  },
  description,
  applicationName: "SaveEveryBite",
  openGraph: {
    type: "website",
    siteName: "SaveEveryBite",
    title: "SaveEveryBite · Food Rescue Operations",
    description,
    url: "https://app.saveeverybite.com/",
    images: [{ url: "https://saveeverybite.com/og-cover.png", width: 1200, height: 630, alt: "SaveEveryBite — Every bite counts" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SaveEveryBite · Food Rescue Operations",
    description,
    images: ["https://saveeverybite.com/og-cover.png"],
  },
};

export const viewport = {
  themeColor: "#171717",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
