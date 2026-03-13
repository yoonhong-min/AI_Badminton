'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';

const REASON_LABEL: Record<string, string> = {
  RECORD_SUBMISSION: '기록 제출',
  RECORD_AUTO_APPROVED: '기록 자동 승인',
  RECORD_APPROVED: '기록 승인',
  COMPETITION_REGISTERED: '대회 등록',
  COMPETITION_INFO_REPORTED: '대회 정보 제보',
  VIRTUAL_USER_LINKED: '가상 선수 연결',
  ADMIN_GRANT: '관리자 지급',
  PENALTY_FALSE_SUBMISSION: '허위 인증 패널티',
  PENALTY_REJECTION: '반려 패널티',
  ADMIN_DEDUCT: '관리자 차감',
};

export default function PointsPage() {
  const router = useRouter();
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    api.get<any[]>('/points/my').then(setHistory).finally(() => setLoading(false));
  }, []);

  const total = history.reduce((sum, h) => sum + (h.pointType === 'EARN' ? h.pointValue : -h.pointValue), 0);

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-2xl mx-auto p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">포인트 내역</h1>
          <div className="text-xl font-bold text-blue-600">{total}P</div>
        </div>
        {history.length === 0 ? (
          <div className="text-center py-12 text-gray-400">포인트 내역이 없습니다.</div>
        ) : (
          <div className="space-y-2">
            {history.map(h => (
              <div key={h.id} className="bg-white rounded p-4 shadow-sm border border-gray-100 flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">{REASON_LABEL[h.reasonCode] || h.reasonCode}</p>
                  <p className="text-xs text-gray-400">{new Date(h.createdAt).toLocaleDateString('ko-KR')}</p>
                </div>
                <span className={`font-bold ${h.pointType === 'EARN' ? 'text-blue-600' : 'text-red-500'}`}>
                  {h.pointType === 'EARN' ? '+' : '-'}{h.pointValue}P
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
