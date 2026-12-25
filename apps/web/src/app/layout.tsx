import "@fontsource-variable/dm-sans/standard.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./globals.css";
export const metadata = {title: "CircaPlate · Food rescue", description: "Coordinate surplus collections and reconcile receipts."};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><head><script dangerouslySetInnerHTML={{__html:`if(location.pathname==='/'){try{const q=new URLSearchParams(location.search);if(q.get('tour')==='1'||(!sessionStorage.dashboard&&!sessionStorage.operator&&!sessionStorage.practice&&!q.has('dashboard')&&!q.has('blank')))location.replace('/live'+location.search)}catch{}}`}}/></head><body>{children}</body></html>;
}
