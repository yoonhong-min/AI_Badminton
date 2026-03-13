import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '배드민턴 기록 인증',
  description: '배드민턴 대회 기록 인증 및 랭킹 서비스',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-gray-50 text-gray-900">{children}</body>
    </html>
  );
}
