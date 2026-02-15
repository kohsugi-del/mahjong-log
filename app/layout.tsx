import Link from "next/link";
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>
        <header className="header">
          <div className="headerInner">
            <Link className="brand" href="/">
              麻雀ログ
            </Link>

            <nav className="nav">
              <Link href="/players">メンバー</Link>
              <Link href="/games/new">試合入力</Link>
              <Link href="/games">試合履歴</Link>
              <Link href="/matchups">同卓履歴</Link>
            </nav>
          </div>
        </header>

        <main className="container">{children}</main>
      </body>
    </html>
  );
}
