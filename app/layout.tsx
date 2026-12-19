export const metadata = {
  title: 'オンライン野球ペナントシミュレーター',
  description: 'Webブラウザで遊べる野球ペナントゲーム',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
