import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { WalletButton, WalletProvider } from "@/components/Wallet";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ScoutProof", template: "%s · ScoutProof" },
  description: "Verified football talent credentials. Contact only with the player's consent.",
};
export const viewport: Viewport = { themeColor: "#14804a", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <header className="site-header">
            <div className="wrap">
              <Link href="/" className="brand"><i />ScoutProof</Link>
              <nav aria-label="Main">
                <Link href="/">Discover</Link>
                <Link href="/validators">Validators</Link>
                <Link href="/inbox">Inbox</Link>
                <Link href="/register">Register</Link>
              </nav>
              <WalletButton />
            </div>
          </header>
          <main><div className="wrap">{children}</div></main>
          <footer>
            <div className="wrap">
              No personal data is stored on-chain. Contact details are end-to-end encrypted and released only when the
              player, or their guardian, says yes.
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
