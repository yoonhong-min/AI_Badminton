'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ImageOrUrlInput from '@/components/ImageOrUrlInput';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';

const TYPE_LABEL: Record<string, string> = {
  NATIONAL: '전국',
  REGIONAL: '지역',
};
const TYPE_COLOR: Record<string, string> = {
  NATIONAL: 'bg-blue-100 text-blue-700',
  REGIONAL: 'bg-green-100 text-green-700',
};

const PLATFORMS = ['위꾹', '스포넷', '배프', '페이스콕'];

const PLATFORM_COLOR: Record<string, string> = {
  위꾹: 'bg-red-100 text-red-700',
  배프: 'bg-blue-100 text-blue-700',
  페이스콕: 'bg-green-100 text-green-700',
  스포넷: 'bg-purple-100 text-purple-700',
};

export default function CompetitionsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [competitions, setCompetitions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    platform: '',
    competitionType: 'NATIONAL',
    region: '',
    venueName: '',
    startDate: '',
    endDate: '',
    posterUrl: '',
    noticeUrl: '',
    description: '',
  });
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [noticeFile, setNoticeFile] = useState<File | null>(null);

  // 필터/정렬 — URL 쿼리 파라미터에서 초기값 읽기
  const filterYear = searchParams.get('year') ?? '';
  const filterMonth = searchParams.get('month') ?? '';
  const filterType = searchParams.get('type') ?? '';
  const filterPlatform = searchParams.get('platform') ?? '';
  const sortOrder = (searchParams.get('sort') ?? 'desc') as 'asc' | 'desc';

  const setFilter = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.replace(`/competitions?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    loadCompetitions();
  }, []);

  const loadCompetitions = () => {
    setLoading(true);
    api.get<any[]>('/competitions').then(setCompetitions).finally(() => setLoading(false));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { alert('대회명을 입력해주세요.'); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v.trim()) fd.append(k, v); });
      if (posterFile) fd.append('posterImage', posterFile);
      if (noticeFile) fd.append('noticeImage', noticeFile);
      await api.postForm('/competitions', fd);
      setShowModal(false);
      setForm({ name: '', platform: '', competitionType: 'NATIONAL', region: '', venueName: '', startDate: '', endDate: '', posterUrl: '', noticeUrl: '', description: '' });
      setPosterFile(null);
      setNoticeFile(null);
      loadCompetitions();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // 연도/월 선택지 — startDate 기준으로 실제 데이터에서 추출
  const years = Array.from(new Set(
    competitions.map(c => c.startDate?.slice(0, 4)).filter(Boolean)
  )).sort((a, b) => b.localeCompare(a));

  const months = filterYear
    ? Array.from(new Set(
        competitions
          .filter(c => c.startDate?.startsWith(filterYear))
          .map(c => c.startDate?.slice(5, 7))
          .filter(Boolean)
      )).sort()
    : [];

  const filtered = competitions
    .filter(c => {
      if (filterPlatform && c.platform !== filterPlatform) return false;
      if (filterType && c.competitionType !== filterType) return false;
      if (filterYear && !c.startDate?.startsWith(filterYear)) return false;
      if (filterMonth && c.startDate?.slice(5, 7) !== filterMonth) return false;
      return true;
    })
    .sort((a, b) => {
      const da = a.startDate ?? '';
      const db = b.startDate ?? '';
      if (!da && !db) return 0;
      if (!da) return 1;   // 날짜 없는 항목은 뒤로
      if (!db) return -1;
      return sortOrder === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
    });

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-4xl mx-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">대회 목록</h1>
          <button
            onClick={() => setShowModal(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-sm"
          >
            대회 등록
          </button>
        </div>

        {/* 필터 */}
        <div className="flex flex-wrap gap-2 mb-5">
          <select value={filterYear}
            onChange={e => setFilter({ year: e.target.value, month: '' })}
            className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-blue-500">
            <option value="">전체 연도</option>
            {years.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          {filterYear && (
            <select value={filterMonth}
              onChange={e => setFilter({ month: e.target.value })}
              className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-blue-500">
              <option value="">전체 월</option>
              {months.map(m => <option key={m} value={m}>{parseInt(m)}월</option>)}
            </select>
          )}
          <select value={filterType}
            onChange={e => setFilter({ type: e.target.value })}
            className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-blue-500">
            <option value="">전체 (전국/지역)</option>
            <option value="NATIONAL">전국</option>
            <option value="REGIONAL">지역</option>
          </select>
          <select value={filterPlatform}
            onChange={e => setFilter({ platform: e.target.value })}
            className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-blue-500">
            <option value="">전체 플랫폼</option>
            {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          {(filterYear || filterMonth || filterType || filterPlatform) && (
            <button
              onClick={() => setFilter({ year: '', month: '', type: '', platform: '' })}
              className="text-sm text-gray-500 hover:text-gray-700 px-2"
            >
              초기화
            </button>
          )}
          <button
            onClick={() => setFilter({ sort: sortOrder === 'desc' ? 'asc' : 'desc' })}
            className="ml-auto flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 border border-gray-300 rounded px-3 py-1.5"
          >
            날짜
            <span className="text-xs">{sortOrder === 'desc' ? '▼ 최신순' : '▲ 오래된순'}</span>
          </button>
          <span className="text-sm text-gray-400 self-center">{filtered.length}개</span>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            {competitions.length === 0 ? '등록된 대회가 없습니다.' : '필터 조건에 맞는 대회가 없습니다.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(c => (
              <div
                key={c.id}
                onClick={() => router.push(`/competitions/${c.id}`)}
                className="bg-white rounded-lg p-4 shadow-sm border border-gray-100 cursor-pointer hover:border-blue-300 hover:shadow-md transition-all"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {c.competitionType && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLOR[c.competitionType] || 'bg-gray-100 text-gray-600'}`}>
                          {TYPE_LABEL[c.competitionType] || c.competitionType}
                        </span>
                      )}
                      {c.platform && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PLATFORM_COLOR[c.platform] || 'bg-gray-100 text-gray-600'}`}>
                          {c.platform}
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-gray-800">{c.name}</p>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {c.region && <span>{c.region} · </span>}
                      {c.venueName && <span>{c.venueName} · </span>}
                      {c.startDate && <span>{c.startDate}</span>}
                      {c.startDate && c.endDate && <span> ~ {c.endDate}</span>}
                    </p>
                  </div>
                  <span className="text-gray-400 text-sm ml-4">상세 &rarr;</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* 대회 등록 모달 */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-bold">대회 등록</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">대회명 *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                  placeholder="예: 2026 전국배드민턴선수권대회"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">플랫폼</label>
                  <select name="platform" value={form.platform} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
                    <option value="">선택</option>
                    {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">대회 구분 (전국/지역)</label>
                  <select name="competitionType" value={form.competitionType} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
                    <option value="NATIONAL">전국</option>
                    <option value="REGIONAL">지역</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">지역</label>
                  <input name="region" value={form.region} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    placeholder="예: 서울, 경기" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">체육관</label>
                  <input name="venueName" value={form.venueName} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    placeholder="예: 올림픽공원체육관" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">시작일</label>
                  <input type="date" name="startDate" value={form.startDate} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">종료일</label>
                  <input type="date" name="endDate" value={form.endDate} onChange={handleChange}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">포스터</label>
                <ImageOrUrlInput
                  file={posterFile} onFileChange={setPosterFile}
                  url={form.posterUrl} onUrlChange={v => setForm(prev => ({ ...prev, posterUrl: v }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">공고</label>
                <ImageOrUrlInput
                  file={noticeFile} onFileChange={setNoticeFile}
                  url={form.noticeUrl} onUrlChange={v => setForm(prev => ({ ...prev, noticeUrl: v }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">설명</label>
                <textarea name="description" value={form.description} onChange={handleChange}
                  rows={3}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500 resize-none"
                  placeholder="대회에 대한 간단한 설명" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" disabled={submitting}
                  className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 text-sm font-medium disabled:opacity-50">
                  {submitting ? '등록 중...' : '등록'}
                </button>
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 bg-gray-100 text-gray-700 py-2 rounded hover:bg-gray-200 text-sm font-medium">
                  취소
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
