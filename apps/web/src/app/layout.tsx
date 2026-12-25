import "@fontsource-variable/geist/index.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./globals.css";
import "./v3.css";
import "./experience.css";
import "./championship.css";
export const metadata = {title: "CircaPlate · Food rescue", description: "Coordinate surplus collections and reconcile receipts."};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
