import "@fontsource-variable/dm-sans/standard.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./globals.css";

export const metadata = {
  title: "SaveEveryBite · Food Rescue Operations",
  description: "Coordinate surplus food rescues, safety checks, partner dispatch, and verified receipts.",
};

export default function Layout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
