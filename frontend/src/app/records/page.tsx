'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ImageLightbox from '@/components/ImageLightbox';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';
import { calcPromotion } from '@/lib/promotion';
import { gradeLabel, GRADE_OPTIONS } from '@/lib/grade';

const STATUS_LABEL: Record<string, string> = {
  PENDING: '관리자 검토 중',
  AUTO_APPROVED: '자동 승인',
  APPROVED: '승인',
  REJECTED: '반려',
  UNDER_REVIEW: '관리자 검토 중',
};
const STATUS_COLOR: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  AUTO_APPROVED: 'bg-green-100 text-green-700',
  APPROVED: 'bg-blue-100 text-blue-700',
  REJECTED: 'bg-red-100 text-red-600',
  UNDER_REVIEW: 'bg-yellow-100 text-yellow-700',
};
const EVENT_LABEL: Record<string, string> = {
  MS: '남자단식', WS: '여자단식', MD: '남자복식', WD: '여자복식', XD: '혼합복식',
};

const FILTER_TABS = [
  { value: 'all', label: '전체' },
  { value: 'approved', label: '승인' },
  { value: 'review', label: '검토중' },
  { value: 'REJECTED', label: '반려' },
];

const CORRECTION_FIELDS: { key: string; label: string; type: 'text' | 'select' | 'number'; options?: { value: string; label: string }[] }[] = [
  { key: 'teamCount', label: '팀 수', type: 'number' },
  { key: 'rankNo', label: '순위', type: 'number' },
  { key: 'gradeCode', label: '급수', type: 'select', options: GRADE_OPTIONS },
  { key: 'eventCode', label: '종목', type: 'select', options: [
    { value: 'MS', label: '남자단식' }, { value: 'WS', label: '여자단식' },
    { value: 'MD', label: '남자복식' }, { value: 'WD', label: '여자복식' }, { value: 'XD', label: '혼합복식' },
  ]},
  { key: 'ageGroup', label: '연령대', type: 'number' },
  { key: 'competitionName', label: '대회명', type: 'text' },
  { key: 'competitionScope', label: '대회구분', type: 'select', options: [
    { value: 'national', label: '전국대회' }, { value: 'local', label: '지역대회' },
  ]},
  { key: 'region', label: '지역', type: 'text' },
  { key: 'competitionDate', label: '대회날짜', type: 'text' },
  { key: 'playerName', label: '선수명', type: 'text' },
  { key: 'partnerName', label: '파트너', type: 'text' },
];

export default function RecordsPage() {
  const router = useRouter();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filter, setFilter] = useState('all');
  const [correctionFormId, setCorrectionFormId] = useState<number | null>(null);
  const [correctionValues, setCorrectionValues] = useState<Record<string, string>>({});
  const [correctionInitial, setCorrectionInitial] = useState<Record<string, string>>({});
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [partnerConfirmations, setPartnerConfirmations] = useState<any[]>([]);
  const [partnerRecords, setPartnerRecords] = useState<any[]>([]);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    Promise.all([
      api.get<any[]>('/submissions'),
      api.get<any[]>('/partner-confirmations/my'),
      api.get<any[]>('/partner-confirmations/confirmed-records'),
    ]).then(([subs, confirmations, pRecords]) => {
      setSubmissions(subs);
      setPartnerConfirmations(confirmations);
      setPartnerRecords(pRecords);
    }).finally(() => setLoading(false));
  }, []);

  const respondToConfirmation = async (id: number, action: 'CONFIRM' | 'DENY') => {
    try {
      await api.put(`/partner-confirmations/${id}/respond`, { action });
      setPartnerConfirmations(prev => prev.filter(c => c.id !== id));
      if (action === 'CONFIRM') {
        const updated = await api.get<any[]>('/partner-confirmations/confirmed-records');
        setPartnerRecords(updated);
      }
    } catch (err: any) { alert(err.message); }
  };

  const filtered = submissions.filter(s => {
    if (filter === 'all') return true;
    if (filter === 'approved') return s.approvalStatus === 'APPROVED' || s.approvalStatus === 'AUTO_APPROVED';
    if (filter === 'review') return s.approvalStatus === 'UNDER_REVIEW' || s.approvalStatus === 'PENDING';
    return s.approvalStatus === filter;
  });

  const openCorrectionForm = (s: any) => {
    const parsed = s.parsedResult || {};
    const initial: Record<string, string> = {};
    for (const f of CORRECTION_FIELDS) {
      initial[f.key] = parsed[f.key] != null ? String(parsed[f.key]) : '';
    }
    setCorrectionValues(initial);
    setCorrectionInitial(initial);
    setCorrectionFormId(s.id);
  };

  const submitCorrection = async (submissionId: number) => {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(correctionValues)) {
      if (v === correctionInitial[k]) continue; // 변경되지 않은 필드 제외
      if (v === '' || v === null) continue;
      const field = CORRECTION_FIELDS.find(f => f.key === k);
      cleaned[k] = field?.type === 'number' ? Number(v) : v;
    }
    if (Object.keys(cleaned).length === 0) { alert('수정할 내용이 없습니다.'); return; }
    setCorrectionSubmitting(true);
    try {
      await api.put(`/submissions/${submissionId}/correction`, { corrections: cleaned });
      setCorrectionFormId(null);
      const updated = await api.get<any[]>('/submissions');
      setSubmissions(updated);
    } catch (err: any) { alert(err.message); }
    finally { setCorrectionSubmitting(false); }
  };

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-4xl mx-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">제출 기록</h1>
          <button onClick={() => router.push('/records/submit')} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            기록 제출
          </button>
        </div>

        {/* 파트너 확인 요청 */}
        {partnerConfirmations.length > 0 && (
          <div className="mb-5 space-y-3">
            <p className="text-sm font-semibold text-gray-700">파트너 확인 요청 ({partnerConfirmations.length})</p>
            {partnerConfirmations.map(c => {
              const info = c.submissionInfo || {};
              return (
                <div key={c.id} className="bg-blue-50 border border-blue-200 rounded-lg overflow-hidden">
                  <div className="px-4 pt-3 pb-2">
                    <p className="text-xs font-semibold text-blue-700 mb-2">본인이 파트너로 등록된 기록이 있습니다. 확인해주세요.</p>
                    <div className="flex gap-3">
                      {/* 이미지 */}
                      {info.imageUrl && (
                        <img
                          src={`http://localhost:4000${info.imageUrl}`}
                          alt="제출 이미지"
                          className="w-24 h-24 object-cover rounded border border-blue-200 shrink-0 bg-white cursor-zoom-in"
                          onClick={() => setLightboxSrc(`http://localhost:4000${info.imageUrl}`)}
                        />
                      )}
                      {/* 기록 정보 */}
                      <div className="flex-1 text-xs space-y-1">
                        <p className="font-medium text-blue-900 text-sm">{info.competitionName || '대회명 미확인'}</p>
                        <p className="text-blue-600">
                          {EVENT_LABEL[info.eventCode] || info.eventCode} · {info.gradeCode ? gradeLabel(info.gradeCode) : '-'} · {info.ageGroup ? `${info.ageGroup}대` : '-'}
                        </p>
                        <p className="text-blue-600">
                          순위: {info.rankNo != null ? (info.rankNo === 0 ? '미입상' : `${info.rankNo}위`) : '-'}
                          {info.competitionDate ? ` · ${info.competitionDate}` : ''}
                        </p>
                        <p className="text-blue-400">
                          제출자: <span className="font-medium text-blue-600">{info.submitterName || '-'}</span>
                          {info.playerName ? ` (${info.playerName})` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex border-t border-blue-200">
                    <button
                      onClick={() => respondToConfirmation(c.id, 'CONFIRM')}
                      className="flex-1 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 transition-colors"
                    >
                      맞아요
                    </button>
                    <div className="w-px bg-blue-200" />
                    <button
                      onClick={() => respondToConfirmation(c.id, 'DENY')}
                      className="flex-1 py-2 text-xs font-medium text-gray-500 hover:bg-gray-100 transition-colors"
                    >
                      아니에요
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 상태 필터 */}
        <div className="flex gap-1.5 mb-5 flex-wrap">
          {FILTER_TABS.map(tab => {
            const count = tab.value === 'all'
              ? submissions.length
              : tab.value === 'approved'
              ? submissions.filter(s => s.approvalStatus === 'APPROVED' || s.approvalStatus === 'AUTO_APPROVED').length
              : tab.value === 'review'
              ? submissions.filter(s => s.approvalStatus === 'UNDER_REVIEW' || s.approvalStatus === 'PENDING').length
              : submissions.filter(s => s.approvalStatus === tab.value).length;
            return (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  filter === tab.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {tab.label} {count > 0 && <span className="ml-0.5 opacity-75">({count})</span>}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            {submissions.length === 0 ? '제출한 기록이 없습니다.' : '해당 상태의 기록이 없습니다.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(s => {
              const parsed = s.parsedResult || {};
              const isExpanded = expandedId === s.id;
              const isApproved = s.approvalStatus === 'APPROVED' || s.approvalStatus === 'AUTO_APPROVED';
              const promoted = isApproved && calcPromotion(parsed.rankNo, parsed.teamCount, s.promotionCutoff);
              return (
                <div key={s.id} className={`rounded-lg shadow-sm border overflow-hidden ${promoted ? 'bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-400' : 'bg-white border-gray-100'}`}>
                  <div className="p-4">
                    {promoted && (
                      <div className="flex items-center gap-1.5 mb-2">
                        <span className="text-sm font-bold text-amber-600">🏅 입상</span>
                      </div>
                    )}
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className={`font-medium ${promoted ? 'text-amber-900' : ''}`}>{parsed.competitionName || '대회명 미확인'}</p>
                          {(s.approvalStatus === 'APPROVED' || s.approvalStatus === 'AUTO_APPROVED') && parsed.competitionScope && (
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${parsed.competitionScope === 'national' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                              {parsed.competitionScope === 'national' ? '전국' : '지역'}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          {EVENT_LABEL[parsed.eventCode] || parsed.eventCode} · {gradeLabel(parsed.gradeCode)} · {parsed.ageGroup}대 · {parsed.rankNo != null ? (parsed.rankNo === 0 ? '미입상' : `${parsed.rankNo}위`) : '미입상'}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full shrink-0 ml-3 ${STATUS_COLOR[s.approvalStatus]}`}>
                        {STATUS_LABEL[s.approvalStatus]}
                      </span>
                    </div>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : s.id)}
                      className="text-xs text-blue-500 hover:text-blue-700"
                    >
                      {isExpanded ? '상세 접기' : '이미지 및 상세 보기'}
                    </button>

                    {/* 수정 요청 상태 표시 */}
                    {s.correctionStatus === 'PENDING' && (
                      <div className="mt-2 text-xs bg-yellow-50 border border-yellow-200 rounded px-3 py-2 text-yellow-700">
                        수정 요청 검토 중
                      </div>
                    )}
                    {s.correctionStatus === 'APPROVED' && (
                      <div className="mt-2 text-xs bg-green-50 border border-green-200 rounded px-3 py-2 text-green-700">
                        수정 요청 승인됨
                      </div>
                    )}
                    {s.correctionStatus === 'REJECTED' && (
                      <div className="mt-2 text-xs bg-red-50 border border-red-200 rounded px-3 py-2 text-red-600">
                        수정 요청 반려됨
                      </div>
                    )}

                    {/* 수정 요청 폼 */}
                    {correctionFormId === s.id ? (
                      <div className="mt-3 border border-blue-200 rounded-lg p-4 bg-blue-50">
                        <p className="text-xs font-medium text-blue-700 mb-3">수정 요청 — 변경할 항목을 수정하세요</p>
                        <div className="grid grid-cols-2 gap-2 mb-3">
                          {CORRECTION_FIELDS.map(field => (
                            <div key={field.key}>
                              <label className="block text-xs text-gray-500 mb-0.5">{field.label}</label>
                              {field.type === 'select' ? (
                                <select
                                  value={correctionValues[field.key] || ''}
                                  onChange={e => setCorrectionValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                                  className="w-full text-xs border border-blue-200 rounded px-2 py-1 bg-white focus:outline-none"
                                >
                                  <option value="">미확인</option>
                                  {field.options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                </select>
                              ) : (
                                <input
                                  type={field.type === 'number' ? 'number' : 'text'}
                                  value={correctionValues[field.key] || ''}
                                  onChange={e => setCorrectionValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                                  className="w-full text-xs border border-blue-200 rounded px-2 py-1 bg-white focus:outline-none"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => submitCorrection(s.id)}
                            disabled={correctionSubmitting}
                            className="bg-blue-600 text-white px-4 py-1.5 rounded text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                          >
                            {correctionSubmitting ? '제출 중...' : '수정 요청 제출'}
                          </button>
                          <button
                            onClick={() => setCorrectionFormId(null)}
                            className="bg-gray-100 text-gray-600 px-4 py-1.5 rounded text-xs font-medium hover:bg-gray-200"
                          >
                            취소
                          </button>
                        </div>
                      </div>
                    ) : s.correctionStatus !== 'PENDING' && (
                      <button
                        onClick={() => openCorrectionForm(s)}
                        className="mt-2 text-xs text-gray-400 hover:text-blue-500"
                      >
                        수정 요청
                      </button>
                    )}

                    {isExpanded && (
                      <div className="mt-4 space-y-4">
                        {s.imageUrl && (
                          <div>
                            <p className="text-xs font-medium text-gray-500 mb-2">제출 이미지</p>
                            <img
                              src={`http://localhost:4000${s.imageUrl}`}
                              alt="제출 이미지"
                              className="max-h-96 rounded border border-gray-200 object-contain w-full bg-gray-50 cursor-zoom-in"
                              onClick={() => setLightboxSrc(`http://localhost:4000${s.imageUrl}`)}
                            />
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-medium text-gray-500 mb-2">파싱 결과</p>
                          <div className="grid grid-cols-2 gap-2 text-sm bg-gray-50 rounded p-3">
                            <InfoRow label="플랫폼" value={parsed.platform} />
                            <InfoRow label="대회명" value={parsed.competitionName} />
                            <InfoRow label="종목" value={EVENT_LABEL[parsed.eventCode] || parsed.eventCode} />
                            <InfoRow label="급수" value={parsed.gradeCode ? gradeLabel(parsed.gradeCode) : null} />
                            <InfoRow label="연령대" value={parsed.ageGroup ? `${parsed.ageGroup}대` : null} />
                            <InfoRow label="순위" value={parsed.rankNo ? `${parsed.rankNo}위` : null} />
                            <InfoRow label="내 이름" value={parsed.playerName} />
                            <InfoRow label="파트너" value={parsed.partnerName} />
                            <InfoRow label="팀 수" value={parsed.teamCount ? `${parsed.teamCount}팀` : null} />
                            <InfoRow label="대회 날짜" value={parsed.competitionDate} />
                            <InfoRow label="지역" value={parsed.region} />
                            <InfoRow label="대회구분" value={parsed.competitionScope === 'national' ? '전국대회' : parsed.competitionScope === 'local' ? '지역대회' : null} />
                          </div>
                        </div>
                        {s.adminNote && (
                          <p className="text-xs text-gray-500 bg-yellow-50 rounded p-2">관리자 메모: {s.adminNote}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 파트너로 참여한 기록 */}
        {partnerRecords.length > 0 && (
          <div className="mt-8">
            <h2 className="text-lg font-semibold mb-3 text-gray-700">파트너로 참여한 기록</h2>
            <div className="space-y-3">
              {partnerRecords.map((s: any) => {
                const parsed = s.parsedResult || {};
                return (
                  <div key={s.id} className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-purple-900">{parsed.competitionName || '대회명 미확인'}</p>
                        <p className="text-sm text-purple-600 mt-1">
                          {EVENT_LABEL[parsed.eventCode] || parsed.eventCode} · {gradeLabel(parsed.gradeCode)} · {parsed.ageGroup}대 · {parsed.rankNo != null ? (parsed.rankNo === 0 ? '미입상' : `${parsed.rankNo}위`) : '-'}
                        </p>
                        <p className="text-xs text-purple-400 mt-1">파트너: {parsed.playerName || '-'}</p>
                      </div>
                      <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full shrink-0 ml-3">파트너 확인됨</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
      {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex gap-2">
      <span className="text-gray-400 shrink-0 w-16">{label}</span>
      <span className="font-medium text-gray-700">{value ?? <span className="text-gray-300">미확인</span>}</span>
    </div>
  );
}
