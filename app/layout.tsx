export const metadata = {
  title: 'NEW BASEBALL LEAGUE',
  description: '新しい野球ペナントゲーム',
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
