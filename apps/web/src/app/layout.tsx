import "./globals.css";
export const metadata = {title: "CircaPlate · Food rescue", description: "Coordinate surplus collections and reconcile receipts."};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
