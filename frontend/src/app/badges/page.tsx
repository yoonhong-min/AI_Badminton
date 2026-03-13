'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';

const TIER_LABEL: Record<string, string> = {
  Gold: '골드', Silver: '실버', Bronze: '브론즈',
  Mythic: '미식', Legendary: '레전더리', Epic: '에픽', Rare: '레어', Uncommon: '언커먼', Common: '커먼',
};
const TIER_ICON: Record<string, string> = { Gold: '🥇', Silver: '🥈', Bronze: '🥉' };
const TIER_BG: Record<string, string> = {
  Gold: 'bg-gradient-to-br from-yellow-50 to-amber-100 border-yellow-300',
  Silver: 'bg-gradient-to-br from-gray-50 to-slate-100 border-gray-300',
  Bronze: 'bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200',
};
const NEXT_THRESHOLD: Record<string, { label: string; count: number }> = {
  Bronze: { label: '실버', count: 3 },
  Silver: { label: '골드', count: 5 },
};

export default function BadgesPage() {
  const router = useRouter();
  const [badges, setBadges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    api.get<any[]>('/badges/my').then(setBadges).finally(() => setLoading(false));
  }, []);

  const promotionBadges = badges.filter(ub => ub.badge?.category === '승급');
  const rankBadges = badges.filter(ub => ub.badge?.category === '입상');
  const otherBadges = badges.filter(ub => !['승급', '입상'].includes(ub.badge?.category));

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-4xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">내 뱃지 ({badges.length}개)</h1>
        {badges.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p>아직 획득한 뱃지가 없습니다.</p>
            <p className="text-sm mt-2">기록을 제출하고 뱃지를 획득하세요!</p>
          </div>
        ) : (
          <div className="space-y-8">
            {promotionBadges.length > 0 && (
              <BadgeSection title="🏆 승급 뱃지" badges={promotionBadges} />
            )}
            {rankBadges.length > 0 && (
              <BadgeSection title="🎖️ 입상 뱃지" badges={rankBadges} />
            )}
            {otherBadges.length > 0 && (
              <section>
                <h2 className="text-base font-semibold text-gray-700 mb-3">🎗️ 일반 뱃지</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {otherBadges.map(ub => (
                    <div key={ub.id} className="bg-white rounded-lg p-4 shadow-sm border border-gray-100 text-center">
                      <div className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center text-white text-lg font-bold"
                        style={{ backgroundColor: ub.colorAtEarned || '#888' }}>
                        {ub.badge?.name?.[0] || '?'}
                      </div>
                      <p className="font-medium text-sm">{ub.badge?.name}</p>
                      <p className="text-xs mt-1" style={{ color: ub.colorAtEarned || '#888' }}>
                        {TIER_LABEL[ub.rarityTierAtEarned] || ub.rarityTierAtEarned}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function BadgeSection({ title, badges }: { title: string; badges: any[] }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-gray-700 mb-3">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {badges.map(ub => {
          const tier = ub.rarityTierAtEarned;
          const next = NEXT_THRESHOLD[tier];
          return (
            <div key={ub.id} className={`rounded-xl p-4 shadow-sm border text-center ${TIER_BG[tier] || 'bg-white border-gray-100'}`}>
              <div
                className="w-14 h-14 rounded-full mx-auto mb-2 flex items-center justify-center text-2xl shadow-sm"
                style={{ backgroundColor: ub.colorAtEarned || '#888', boxShadow: `0 0 0 3px ${ub.colorAtEarned}33` }}
              >
                {TIER_ICON[tier] || '🏅'}
              </div>
              <p className="font-semibold text-sm text-gray-800 leading-tight">{ub.badge?.name}</p>
              <p className="text-xs font-medium mt-1" style={{ color: ub.colorAtEarned || '#888' }}>
                {TIER_LABEL[tier] || tier}
              </p>
              {next ? (
                <p className="text-xs text-gray-400 mt-1">{next.count}회 달성 시 {next.label}</p>
              ) : (
                <p className="text-xs text-amber-500 mt-1 font-medium">최고 등급</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
