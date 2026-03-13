'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { api } from '@/lib/api';
import { getUser, isLoggedIn } from '@/lib/auth';

export default function DashboardPage() {
  const router = useRouter();
  const user = getUser();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    api.get('/users/me').then(setProfile).catch(() => router.push('/login'));
  }, []);

  if (!profile) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-4xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">안녕하세요, {profile.name}님!</h1>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard label="총 포인트" value={`${profile.totalPoints}P`} color="blue" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuickLink href="/records/submit" title="기록 제출" desc="대회 결과 이미지를 업로드하세요" />
          <QuickLink href="/records" title="내 기록" desc="제출한 기록을 확인하세요" />
          <QuickLink href="/badges" title="뱃지 보관함" desc="획득한 뱃지를 확인하세요" />
          <QuickLink href="/ranking" title="랭킹" desc="종목별 랭킹을 확인하세요" />
        </div>
      </main>
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className={`bg-white rounded-lg p-4 shadow-sm border border-gray-100`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-2xl font-bold text-${color}-600`}>{value}</p>
    </div>
  );
}

function QuickLink({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link href={href} className="bg-white rounded-lg p-5 shadow-sm border border-gray-100 hover:border-blue-300 hover:shadow-md transition-all">
      <h3 className="font-semibold text-lg mb-1">{title}</h3>
      <p className="text-sm text-gray-500">{desc}</p>
    </Link>
  );
}
