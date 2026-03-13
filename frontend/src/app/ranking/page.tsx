'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';

const EVENT_CODES = [
  { value: 'MS', label: '남자단식' },
  { value: 'WS', label: '여자단식' },
  { value: 'MD', label: '남자복식' },
  { value: 'WD', label: '여자복식' },
  { value: 'XD', label: '혼합복식' },
];

export default function RankingPage() {
  const router = useRouter();
  const [eventCode, setEventCode] = useState('MD');
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
  }, []);

  useEffect(() => {
    setLoading(true);
    api.get<any[]>(`/ranks/event/${eventCode}`).then(setRankings).finally(() => setLoading(false));
  }, [eventCode]);

  return (
    <div>
      <Navbar />
      <main className="max-w-3xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">종목별 랭킹</h1>
        <div className="flex gap-2 mb-6 flex-wrap">
          {EVENT_CODES.map(e => (
            <button key={e.value} onClick={() => setEventCode(e.value)}
              className={`px-4 py-2 rounded-full text-sm font-medium ${eventCode === e.value ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 text-gray-600 hover:border-blue-400'}`}>
              {e.label}
            </button>
          ))}
        </div>
        {loading ? (
          <div className="text-center py-8 text-gray-400">로딩 중...</div>
        ) : rankings.length === 0 ? (
          <div className="text-center py-12 text-gray-400">아직 랭킹 데이터가 없습니다.</div>
        ) : (
          <div className="space-y-2">
            {rankings.map((r, i) => (
              <div key={r.id} className="bg-white rounded p-4 shadow-sm border border-gray-100 flex items-center gap-4">
                <span className={`text-lg font-bold w-8 text-center ${i < 3 ? 'text-yellow-500' : 'text-gray-400'}`}>{i + 1}</span>
                <div className="flex-1">
                  <p className="font-medium">User #{r.userId}</p>
                </div>
                <span className="font-bold text-blue-600">{Math.round(r.rankScore)}점</span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
