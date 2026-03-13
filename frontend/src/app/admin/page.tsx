'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ImageLightbox from '@/components/ImageLightbox';
import ImageOrUrlInput from '@/components/ImageOrUrlInput';
import { api } from '@/lib/api';
import { calcPromotion } from '@/lib/promotion';
import { isLoggedIn, isAdmin } from '@/lib/auth';
import { gradeLabel, GRADE_OPTIONS } from '@/lib/grade';

const STATUS_LABEL: Record<string, string> = {
  PENDING: '대기', AUTO_APPROVED: '자동승인', APPROVED: '승인', REJECTED: '반려', UNDER_REVIEW: '검토필요',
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
const REPORT_STATUS_LABEL: Record<string, string> = {
  PENDING: '대기', APPROVED: '승인', REJECTED: '반려',
};
const REPORT_STATUS_COLOR: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  APPROVED: 'bg-blue-100 text-blue-700',
  REJECTED: 'bg-red-100 text-red-600',
};
const TYPE_LABEL: Record<string, string> = {
  NATIONAL: '전국', REGIONAL: '지역',
};

const PLATFORMS = ['위꾹', '스포넷', '배프', '페이스콕'];

const CORRECTION_FIELDS: { key: string; label: string; type: 'text' | 'select' | 'number'; options?: { value: string; label: string }[] }[] = [
  { key: 'platform', label: '플랫폼', type: 'select', options: [
    { value: '위꾹', label: '위꾹' }, { value: '스포넷', label: '스포넷' }, { value: '배프', label: '배프' },
    { value: '페이스콕', label: '페이스콕' },
  ]},
  { key: 'competitionName', label: '대회명', type: 'text' },
  { key: 'eventCode', label: '종목', type: 'select', options: [
    { value: 'MS', label: '남자단식' }, { value: 'WS', label: '여자단식' },
    { value: 'MD', label: '남자복식' }, { value: 'WD', label: '여자복식' }, { value: 'XD', label: '혼합복식' },
  ]},
  { key: 'gradeCode', label: '급수', type: 'select', options: GRADE_OPTIONS },
  { key: 'ageGroup', label: '연령대', type: 'number' },
  { key: 'rankNo', label: '순위', type: 'number' },
  { key: 'teamCount', label: '팀 수', type: 'number' },
  { key: 'playerName', label: '선수명', type: 'text' },
  { key: 'partnerName', label: '파트너', type: 'text' },
  { key: 'competitionDate', label: '대회날짜', type: 'text' },
  { key: 'region', label: '지역', type: 'text' },
  { key: 'competitionScope', label: '대회구분', type: 'select', options: [
    { value: 'national', label: '전국대회' }, { value: 'local', label: '지역대회' },
  ]},
];

const REPORT_CORRECTION_FIELDS: { key: string; label: string; type: 'text' | 'select' | 'date' }[] = [
  { key: 'name', label: '대회명', type: 'text' },
  { key: 'platform', label: '플랫폼', type: 'select' },
  { key: 'competitionType', label: '대회 구분', type: 'select' },
  { key: 'region', label: '지역', type: 'text' },
  { key: 'venueName', label: '체육관', type: 'text' },
  { key: 'startDate', label: '시작일', type: 'date' },
  { key: 'endDate', label: '종료일', type: 'date' },
  { key: 'posterUrl', label: '포스터 URL', type: 'text' },
  { key: 'noticeUrl', label: '공고 URL', type: 'text' },
  { key: 'description', label: '설명', type: 'text' },
];

const COMP_EDIT_FIELDS = [
  { key: 'name', label: '대회명', type: 'text' },
  { key: 'platform', label: '플랫폼', type: 'select' },
  { key: 'competitionType', label: '대회 구분', type: 'select' },
  { key: 'region', label: '지역', type: 'text' },
  { key: 'venueName', label: '체육관', type: 'text' },
  { key: 'startDate', label: '시작일', type: 'date' },
  { key: 'endDate', label: '종료일', type: 'date' },
  { key: 'posterUrl', label: '포스터 URL', type: 'text' },
  { key: 'noticeUrl', label: '공고 URL', type: 'text' },
  { key: 'promotionCutoff', label: '승급 커트라인 (순위)', type: 'number' },
  { key: 'description', label: '설명', type: 'text' },
];

type Tab = 'submissions' | 'competition-reports' | 'competitions' | 'partner-conflicts';
type Corrections = Record<string, string | number>;

const FILTER_TABS = [
  { value: '', label: '전체' },
  { value: 'UNDER_REVIEW', label: '처리필요' },
  { value: 'PENDING', label: '대기' },
  { value: 'AUTO_APPROVED', label: '자동승인' },
  { value: 'APPROVED', label: '승인' },
  { value: 'REJECTED', label: '반려' },
];

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>('submissions');
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('UNDER_REVIEW');
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [competitionReports, setCompetitionReports] = useState<any[]>([]);
  const [competitions, setCompetitions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [corrections, setCorrections] = useState<Record<number, Corrections>>({});

  // Report corrections state: { [reportId]: { fieldKey: value } }
  const [reportCorrections, setReportCorrections] = useState<Record<number, Record<string, string>>>({});
  const [expandedReportId, setExpandedReportId] = useState<number | null>(null);

  // Direct edit state
  const [directEditId, setDirectEditId] = useState<number | null>(null);
  const [directEditValues, setDirectEditValues] = useState<Record<string, string>>({});
  const [directEditSaving, setDirectEditSaving] = useState(false);
  const [reOcrId, setReOcrId] = useState<number | null>(null);
  const [partnerConflicts, setPartnerConflicts] = useState<any[]>([]);
  const [conflictResolving, setConflictResolving] = useState<number | null>(null);

  // Competition edit modal
  const [editingCompetition, setEditingCompetition] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [editPosterFile, setEditPosterFile] = useState<File | null>(null);
  const [editNoticeFile, setEditNoticeFile] = useState<File | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    if (!isLoggedIn() || !isAdmin()) { router.push('/dashboard'); return; }
    loadAll();
  }, []);

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      api.get<any[]>('/admin/submissions'),
      api.get<any[]>('/admin/competition-reports'),
      api.get<any[]>('/admin/competitions'),
      api.get<any[]>('/partner-confirmations/conflicts').catch(() => []),
    ]).then(([subs, reports, comps, conflicts]) => {
      setSubmissions(subs);
      setCompetitionReports(reports);
      setCompetitions(comps);
      setPartnerConflicts(conflicts);
    }).finally(() => setLoading(false));
  };

  const loadSubmissions = () => api.get<any[]>('/admin/submissions').then(setSubmissions);
  const loadCompetitionReports = () => api.get<any[]>('/admin/competition-reports').then(setCompetitionReports);
  const loadCompetitions = () => api.get<any[]>('/admin/competitions').then(setCompetitions);
  const loadConflicts = () => api.get<any[]>('/partner-confirmations/conflicts').then(setPartnerConflicts).catch(() => {});

  const updateCorrection = (submissionId: number, key: string, value: string) => {
    setCorrections(prev => ({ ...prev, [submissionId]: { ...(prev[submissionId] || {}), [key]: value } }));
  };

  const updateReportCorrection = (reportId: number, key: string, value: string) => {
    setReportCorrections(prev => ({ ...prev, [reportId]: { ...(prev[reportId] || {}), [key]: value } }));
  };

  const review = async (id: number, action: 'APPROVE' | 'REJECT', note?: string) => {
    try {
      const submissionCorrections = corrections[id] || {};
      const cleaned: Corrections = {};
      for (const [k, v] of Object.entries(submissionCorrections)) {
        if (v === '' || v === null || v === undefined) continue;
        const fieldDef = CORRECTION_FIELDS.find(f => f.key === k);
        cleaned[k] = fieldDef?.type === 'number' ? Number(v) : v;
      }
      await api.put(`/admin/submissions/${id}/review`, {
        action, note,
        corrections: Object.keys(cleaned).length > 0 ? cleaned : undefined,
      });
      loadSubmissions();
    } catch (err: any) { alert(err.message); }
  };

  const reviewCompetitionReport = async (id: number, action: 'APPROVE' | 'REJECT', note?: string, pointValue?: number) => {
    try {
      const rc = reportCorrections[id] || {};
      const corrections: Record<string, string> = {};
      for (const [k, v] of Object.entries(rc)) {
        if (v !== '' && v !== null && v !== undefined) corrections[k] = v;
      }
      await api.put(`/admin/competition-reports/${id}/review`, {
        action, note, pointValue,
        corrections: Object.keys(corrections).length > 0 ? corrections : undefined,
      });
      loadCompetitionReports();
    } catch (err: any) { alert(err.message); }
  };

  const openDirectEdit = (s: any) => {
    const parsed = s.parsedResult || {};
    const vals: Record<string, string> = {};
    for (const f of CORRECTION_FIELDS) vals[f.key] = parsed[f.key] != null ? String(parsed[f.key]) : '';
    setDirectEditValues(vals);
    setDirectEditId(s.id);
  };

  const saveDirectEdit = async (submissionId: number) => {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(directEditValues)) {
      if (v === '' || v === null) continue;
      const field = CORRECTION_FIELDS.find(f => f.key === k);
      cleaned[k] = field?.type === 'number' ? Number(v) : v;
    }
    if (Object.keys(cleaned).length === 0) { alert('수정할 내용이 없습니다.'); return; }
    setDirectEditSaving(true);
    try {
      await api.put(`/admin/submissions/${submissionId}/edit`, { corrections: cleaned });
      setDirectEditId(null);
      loadSubmissions();
    } catch (err: any) { alert(err.message); }
    finally { setDirectEditSaving(false); }
  };

  const resolveConflict = async (submissionId: number, correctUserId: number) => {
    setConflictResolving(submissionId);
    try {
      await api.put(`/partner-confirmations/conflicts/${submissionId}/resolve`, { correctUserId });
      await loadConflicts();
    } catch (err: any) { alert(err.message); }
    finally { setConflictResolving(null); }
  };

  const runReOcr = async (submissionId: number) => {
    if (!confirm('이미지를 다시 분석합니다. 파싱 결과가 덮어써집니다. 계속할까요?')) return;
    setReOcrId(submissionId);
    try {
      await api.post(`/admin/submissions/${submissionId}/reocr`, {});
      loadSubmissions();
    } catch (err: any) { alert(err.message); }
    finally { setReOcrId(null); }
  };

  const reviewCorrection = async (submissionId: number, action: 'APPROVE' | 'REJECT') => {
    try {
      const note = action === 'REJECT' ? prompt('반려 사유 (선택사항):') || undefined : undefined;
      await api.put(`/admin/submissions/${submissionId}/correction/review`, { action, note });
      loadSubmissions();
    } catch (err: any) { alert(err.message); }
  };

  const openEditCompetition = (c: any) => {
    setEditingCompetition(c);
    const form: Record<string, string> = {};
    for (const f of COMP_EDIT_FIELDS) form[f.key] = c[f.key] ?? '';
    setEditForm(form);
    setEditPosterFile(null);
    setEditNoticeFile(null);
  };

  const saveEditCompetition = async () => {
    if (!editingCompetition) return;
    setEditSaving(true);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(editForm)) {
        if (v !== '') fd.append(k, v);
      }
      if (editPosterFile) fd.append('posterImage', editPosterFile);
      if (editNoticeFile) fd.append('noticeImage', editNoticeFile);
      await api.putForm(`/admin/competitions/${editingCompetition.id}`, fd);
      setEditingCompetition(null);
      loadCompetitions();
    } catch (err: any) { alert(err.message); }
    finally { setEditSaving(false); }
  };

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;

  return (
    <div>
      <Navbar />
      <main className="max-w-5xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">관리자</h1>

        {/* 탭 */}
        <div className="flex border-b border-gray-200 mb-6">
          <TabBtn label="제출 기록 검토" active={activeTab === 'submissions'} onClick={() => setActiveTab('submissions')}
            badge={submissions.filter(s => ['PENDING', 'UNDER_REVIEW'].includes(s.approvalStatus) || s.correctionStatus === 'PENDING').length} />
          <TabBtn label="대회 제보 관리" active={activeTab === 'competition-reports'} onClick={() => setActiveTab('competition-reports')}
            badge={competitionReports.filter(r => r.approvalStatus === 'PENDING').length} />
          <TabBtn label="대회 목록" active={activeTab === 'competitions'} onClick={() => setActiveTab('competitions')} />
          <TabBtn label="파트너 충돌" active={activeTab === 'partner-conflicts'} onClick={() => setActiveTab('partner-conflicts')}
            badge={partnerConflicts.length} />
        </div>

        {/* 제출 기록 검토 탭 */}
        {activeTab === 'submissions' && (
          <div>
            <div className="flex gap-1.5 mb-4 flex-wrap">
              {FILTER_TABS.map(tab => {
                const count = tab.value ? submissions.filter(s => s.approvalStatus === tab.value).length : submissions.length;
                return (
                  <button key={tab.value} onClick={() => setStatusFilter(tab.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      statusFilter === tab.value ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}>
                    {tab.label} {count > 0 && <span className="ml-0.5 opacity-75">({count})</span>}
                  </button>
                );
              })}
            </div>
            {(() => {
              const filtered = statusFilter ? submissions.filter(s => s.approvalStatus === statusFilter) : submissions;
              return filtered.length === 0 ? (
                <div className="text-center py-12 text-gray-400">해당 상태의 기록이 없습니다.</div>
              ) : (
                <div className="space-y-4">
                  {filtered.map(s => {
                    const parsed = s.parsedResult || {};
                    const isPending = ['PENDING', 'UNDER_REVIEW'].includes(s.approvalStatus);
                    const canReject = isPending || s.approvalStatus === 'AUTO_APPROVED';
                    const isExpanded = expandedId === s.id;
                    const subCorrections = corrections[s.id] || {};
                    const isApproved = ['APPROVED', 'AUTO_APPROVED'].includes(s.approvalStatus);
                    const promoted = isApproved && calcPromotion(parsed.rankNo, parsed.teamCount, s.promotionCutoff);
                    return (
                      <div key={s.id} className={`rounded-lg shadow-sm border overflow-hidden ${promoted ? 'bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-400' : 'bg-white border-gray-100'}`}>
                        <div className="p-5">
                          {promoted && (
                            <div className="mb-2">
                              <span className="text-sm font-bold text-amber-600">🏅 승급</span>
                            </div>
                          )}
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[s.approvalStatus]}`}>
                                  {STATUS_LABEL[s.approvalStatus]}
                                </span>
                                {s.tamperSuspected && (
                                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-600 font-medium">조작 의심</span>
                                )}
                              </div>
                              <p className="font-semibold">{parsed.competitionName || '대회명 미확인'}</p>
                              <p className="text-sm text-gray-500 mt-0.5">
                                {EVENT_LABEL[parsed.eventCode] || parsed.eventCode} · {gradeLabel(parsed.gradeCode)} · {parsed.ageGroup}대 · {parsed.rankNo}위
                              </p>
                            </div>
                            <div className="text-right shrink-0 ml-4">
                              <p className="text-sm font-semibold text-gray-700">신뢰도 {s.confidenceScore}%</p>
                              <p className="text-xs text-gray-400 mt-0.5">제출자 {s.userName ?? ''} #{s.userId}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 mb-3">
                            <button onClick={() => setExpandedId(isExpanded ? null : s.id)}
                              className="text-xs text-blue-500 hover:text-blue-700">
                              {isExpanded ? '상세 접기' : '이미지 및 상세 보기'}
                            </button>
                            <button
                              onClick={() => runReOcr(s.id)}
                              disabled={reOcrId === s.id}
                              className="text-xs text-gray-400 hover:text-orange-500 disabled:opacity-50"
                            >
                              {reOcrId === s.id ? '재처리 중...' : 'OCR 재처리'}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mb-4 space-y-4">
                              {s.imageUrl && (
                                <div>
                                  <p className="text-xs font-medium text-gray-500 mb-2">업로드 이미지</p>
                                  <img src={`http://localhost:4000${s.imageUrl}`} alt="제출 이미지"
                                    className="max-h-96 rounded border border-gray-200 object-contain w-full bg-gray-50 cursor-zoom-in"
                                    onClick={() => setLightboxSrc(`http://localhost:4000${s.imageUrl}`)} />
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-2 mb-2">
                                  <p className="text-xs font-medium text-gray-500">OCR 파싱 결과</p>
                                  {isPending && (
                                    <span className="text-xs text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded">
                                      미확인 항목을 직접 입력할 수 있습니다
                                    </span>
                                  )}
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-sm bg-gray-50 rounded p-3">
                                  {CORRECTION_FIELDS.map(field => {
                                    const ocrValue = parsed[field.key];
                                    const correctionValue = subCorrections[field.key];
                                    const isMissing = ocrValue === null || ocrValue === undefined || ocrValue === '';
                                    const displayValue = correctionValue !== undefined ? correctionValue : ocrValue;
                                    if (!isPending) {
                                      return (
                                        <div key={field.key} className="flex gap-2">
                                          <span className="text-gray-400 shrink-0 w-16">{field.label}</span>
                                          <span className="font-medium text-gray-700 break-all">
                                            {displayValue ?? <span className="text-gray-300">미확인</span>}
                                          </span>
                                        </div>
                                      );
                                    }
                                    return (
                                      <div key={field.key} className="flex gap-2 items-center">
                                        <span className="text-gray-400 shrink-0 w-16">{field.label}</span>
                                        {isMissing ? (
                                          field.type === 'select' ? (
                                            <select value={correctionValue as string || ''}
                                              onChange={e => updateCorrection(s.id, field.key, e.target.value)}
                                              className="flex-1 text-xs border border-orange-300 rounded px-1.5 py-1 bg-orange-50 focus:outline-none">
                                              <option value="">미확인</option>
                                              {field.options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                            </select>
                                          ) : (
                                            <input type={field.type === 'number' ? 'number' : 'text'} placeholder="직접 입력"
                                              value={correctionValue as string || ''}
                                              onChange={e => updateCorrection(s.id, field.key, e.target.value)}
                                              className="flex-1 text-xs border border-orange-300 rounded px-1.5 py-1 bg-orange-50 placeholder-orange-300 focus:outline-none" />
                                          )
                                        ) : (
                                          <div className="flex-1 flex items-center gap-1">
                                            {correctionValue !== undefined ? (
                                              field.type === 'select' ? (
                                                <select value={correctionValue as string}
                                                  onChange={e => updateCorrection(s.id, field.key, e.target.value)}
                                                  className="flex-1 text-xs border border-blue-300 rounded px-1.5 py-1 bg-blue-50 focus:outline-none">
                                                  {field.options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                                </select>
                                              ) : (
                                                <input type={field.type === 'number' ? 'number' : 'text'}
                                                  value={correctionValue as string}
                                                  onChange={e => updateCorrection(s.id, field.key, e.target.value)}
                                                  className="flex-1 text-xs border border-blue-300 rounded px-1.5 py-1 bg-blue-50 focus:outline-none" />
                                              )
                                            ) : (
                                              <>
                                                <span className="font-medium text-gray-700 break-all flex-1">{String(ocrValue)}</span>
                                                <button onClick={() => updateCorrection(s.id, field.key, String(ocrValue))}
                                                  className="text-gray-300 hover:text-blue-400 text-xs shrink-0" title="수정">✏️</button>
                                              </>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                                {isPending && Object.keys(subCorrections).some(k => subCorrections[k] !== '') && (
                                  <p className="text-xs text-blue-500 mt-1">입력/수정된 항목은 승인 시 자동으로 반영됩니다.</p>
                                )}
                              </div>
                              <div>
                                <p className="text-xs font-medium text-gray-500 mb-1">OCR 원문</p>
                                <div className="bg-gray-50 rounded p-3 text-xs text-gray-600 break-all">
                                  {s.ocrRawResult?.rawText || '-'}
                                </div>
                              </div>
                            </div>
                          )}

                          {isPending || canReject ? (
                            <div className="flex gap-2">
                              {isPending && (
                                <button onClick={() => review(s.id, 'APPROVE')}
                                  className="bg-blue-600 text-white px-5 py-1.5 rounded text-sm hover:bg-blue-700">승인</button>
                              )}
                              <button onClick={() => { const note = prompt('반려 사유를 입력하세요:'); review(s.id, 'REJECT', note || ''); }}
                                className="bg-red-500 text-white px-5 py-1.5 rounded text-sm hover:bg-red-600">반려</button>
                              {!isPending && <span className="text-sm text-gray-400 self-center">{STATUS_LABEL[s.approvalStatus]}</span>}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">{STATUS_LABEL[s.approvalStatus]}</span>
                          )}
                          {s.adminNote && <p className="text-xs text-gray-500 mt-2 bg-yellow-50 rounded p-2">관리자 메모: {s.adminNote}</p>}

                          {/* 수정 요청 패널 */}
                          {s.correctionStatus === 'PENDING' && s.correctionRequest && (
                            <div className="mt-3 border border-orange-200 rounded-lg p-3 bg-orange-50">
                              <p className="text-xs font-semibold text-orange-700 mb-2">사용자 수정 요청</p>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs mb-3">
                                {Object.entries(s.correctionRequest as Record<string, any>).map(([k, v]) => {
                                  const field = CORRECTION_FIELDS.find(f => f.key === k);
                                  const label = field?.label ?? k;
                                  const curVal = (s.parsedResult || {})[k];
                                  return (
                                    <div key={k} className="flex gap-2">
                                      <span className="text-gray-400 shrink-0 w-16">{label}</span>
                                      <span className="text-gray-400 line-through shrink-0">{curVal ?? '없음'}</span>
                                      <span className="text-orange-700 font-medium">→ {String(v)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => reviewCorrection(s.id, 'APPROVE')}
                                  className="bg-blue-600 text-white px-4 py-1 rounded text-xs hover:bg-blue-700">수정 승인</button>
                                <button onClick={() => reviewCorrection(s.id, 'REJECT')}
                                  className="bg-gray-200 text-gray-700 px-4 py-1 rounded text-xs hover:bg-gray-300">수정 반려</button>
                              </div>
                            </div>
                          )}

                          {/* 직접 수정 */}
                          {directEditId === s.id ? (
                            <div className="mt-3 border border-gray-200 rounded-lg p-3 bg-gray-50">
                              <p className="text-xs font-semibold text-gray-600 mb-2">직접 수정</p>
                              <div className="grid grid-cols-2 gap-2 mb-3">
                                {CORRECTION_FIELDS.map(field => (
                                  <div key={field.key}>
                                    <label className="block text-xs text-gray-400 mb-0.5">{field.label}</label>
                                    {field.type === 'select' ? (
                                      <select value={directEditValues[field.key] || ''}
                                        onChange={e => setDirectEditValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                                        className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white focus:outline-none">
                                        <option value="">미확인</option>
                                        {field.options?.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                      </select>
                                    ) : (
                                      <input type={field.type === 'number' ? 'number' : 'text'}
                                        value={directEditValues[field.key] || ''}
                                        onChange={e => setDirectEditValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                                        className="w-full text-xs border border-gray-200 rounded px-2 py-1 bg-white focus:outline-none" />
                                    )}
                                  </div>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => saveDirectEdit(s.id)} disabled={directEditSaving}
                                  className="bg-blue-600 text-white px-4 py-1 rounded text-xs hover:bg-blue-700 disabled:opacity-50">
                                  {directEditSaving ? '저장 중...' : '저장'}
                                </button>
                                <button onClick={() => setDirectEditId(null)}
                                  className="bg-gray-200 text-gray-700 px-4 py-1 rounded text-xs hover:bg-gray-300">취소</button>
                              </div>
                            </div>
                          ) : (
                            <button onClick={() => openDirectEdit(s)}
                              className="mt-2 text-xs text-gray-400 hover:text-blue-500">
                              직접 수정
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* 대회 제보 관리 탭 */}
        {activeTab === 'competition-reports' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-gray-500">총 {competitionReports.length}건</span>
            </div>
            {competitionReports.length === 0 ? (
              <div className="text-center py-12 text-gray-400">제보된 내용이 없습니다.</div>
            ) : (
              <div className="space-y-4">
                {competitionReports.map(r => {
                  const isPending = r.approvalStatus === 'PENDING';
                  const isExpanded = expandedReportId === r.id;
                  const rc = reportCorrections[r.id] || {};
                  return (
                    <div key={r.id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-5">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${REPORT_STATUS_COLOR[r.approvalStatus]}`}>
                              {REPORT_STATUS_LABEL[r.approvalStatus]}
                            </span>
                          </div>
                          <p className="font-semibold text-gray-800">{r.competition?.name || `대회 #${r.competitionId}`}</p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            제보자 {r.reporterName ?? ''} #{r.userId} · 제보 #{r.id}
                          </p>
                        </div>
                      </div>

                      {/* 현재값 vs 제보값 비교 테이블 */}
                      <CompetitionDiff current={r.competition} report={r} onImageClick={setLightboxSrc} />

                      {/* 관리자 보정 섹션 (PENDING만) */}
                      {isPending && (
                        <div className="mb-3">
                          <button onClick={() => setExpandedReportId(isExpanded ? null : r.id)}
                            className="text-xs text-blue-500 hover:text-blue-700 mb-2">
                            {isExpanded ? '수정 섹션 접기' : '수정하여 반영하기 (일부 필드만 적용)'}
                          </button>
                          {isExpanded && (
                            <div className="border border-blue-100 rounded p-3 bg-blue-50 space-y-2">
                              <p className="text-xs text-blue-600 mb-2">제보 내용 중 다른 값으로 반영할 필드를 입력하세요. 빈 칸은 제보 원본값이 사용됩니다.</p>
                              <div className="grid grid-cols-2 gap-2">
                                {REPORT_CORRECTION_FIELDS.map(field => (
                                  <div key={field.key}>
                                    <label className="block text-xs text-gray-500 mb-0.5">{field.label}</label>
                                    {field.type === 'select' && field.key === 'platform' ? (
                                      <select value={rc[field.key] || ''}
                                        onChange={e => updateReportCorrection(r.id, field.key, e.target.value)}
                                        className="w-full text-xs border border-blue-200 rounded px-2 py-1 bg-white focus:outline-none">
                                        <option value="">제보 원본 사용</option>
                                        {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                                      </select>
                                    ) : field.type === 'select' && field.key === 'competitionType' ? (
                                      <select value={rc[field.key] || ''}
                                        onChange={e => updateReportCorrection(r.id, field.key, e.target.value)}
                                        className="w-full text-xs border border-blue-200 rounded px-2 py-1 bg-white focus:outline-none">
                                        <option value="">제보 원본 사용</option>
                                        <option value="NATIONAL">전국</option>
                                        <option value="REGIONAL">지역</option>
                                      </select>
                                    ) : (
                                      <input type={field.type === 'date' ? 'date' : 'text'}
                                        value={rc[field.key] || ''}
                                        onChange={e => updateReportCorrection(r.id, field.key, e.target.value)}
                                        placeholder="제보 원본 사용"
                                        className="w-full text-xs border border-blue-200 rounded px-2 py-1 bg-white focus:outline-none placeholder-gray-300" />
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {isPending ? (
                        <div className="flex gap-2 flex-wrap">
                          <button
                            onClick={() => {
                              const pointStr = prompt('지급할 포인트를 입력하세요 (최대 200, 0이면 포인트 없음):');
                              const pointValue = pointStr ? parseInt(pointStr, 10) : 0;
                              if (isNaN(pointValue) || pointValue < 0) { alert('올바른 숫자를 입력해주세요.'); return; }
                              if (pointValue > 200) { alert('포인트는 최대 200까지만 지급할 수 있습니다.'); return; }
                              const note = prompt('승인 메모 (선택사항):') || undefined;
                              reviewCompetitionReport(r.id, 'APPROVE', note, pointValue > 0 ? pointValue : undefined);
                            }}
                            className="bg-blue-600 text-white px-5 py-1.5 rounded text-sm hover:bg-blue-700">승인</button>
                          <button
                            onClick={() => { const note = prompt('반려 사유를 입력하세요:'); reviewCompetitionReport(r.id, 'REJECT', note || ''); }}
                            className="bg-red-500 text-white px-5 py-1.5 rounded text-sm hover:bg-red-600">반려</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-gray-400">{REPORT_STATUS_LABEL[r.approvalStatus]}</span>
                          {r.pointAwarded && <span className="text-xs text-green-600">+{r.pointAwarded} 포인트 지급됨</span>}
                        </div>
                      )}
                      {r.adminNote && <p className="text-xs text-gray-500 mt-2 bg-yellow-50 rounded p-2">관리자 메모: {r.adminNote}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 대회 목록 탭 */}
        {activeTab === 'competitions' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-gray-500">총 {competitions.length}건</span>
            </div>
            {competitions.length === 0 ? (
              <div className="text-center py-12 text-gray-400">등록된 대회가 없습니다.</div>
            ) : (
              <div className="space-y-2">
                {competitions.map(c => (
                  <div key={c.id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {c.competitionType && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.competitionType === 'NATIONAL' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                            {TYPE_LABEL[c.competitionType] || c.competitionType}
                          </span>
                        )}
                        {c.platform && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{c.platform}</span>}
                      </div>
                      <p className="font-semibold text-gray-800">{c.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {c.region && <span>{c.region} · </span>}
                        {c.venueName && <span>{c.venueName} · </span>}
                        {c.startDate && <span>{c.startDate}</span>}
                        {c.startDate && c.endDate && <span> ~ {c.endDate}</span>}
                      </p>
                    </div>
                    <button onClick={() => openEditCompetition(c)}
                      className="ml-4 text-xs bg-gray-100 text-gray-600 px-3 py-1.5 rounded hover:bg-gray-200 shrink-0">
                      수정
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 대회 수정 모달 */}
      {editingCompetition && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-bold">대회 수정 #{editingCompetition.id}</h2>
              <button onClick={() => setEditingCompetition(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
            </div>
            <div className="space-y-3">
              {COMP_EDIT_FIELDS.map(field => (
                <div key={field.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{field.label}</label>
                  {field.key === 'posterUrl' ? (
                    <ImageOrUrlInput
                      file={editPosterFile} onFileChange={setEditPosterFile}
                      url={editForm[field.key] || ''} onUrlChange={v => setEditForm(prev => ({ ...prev, [field.key]: v }))}
                    />
                  ) : field.key === 'noticeUrl' ? (
                    <ImageOrUrlInput
                      file={editNoticeFile} onFileChange={setEditNoticeFile}
                      url={editForm[field.key] || ''} onUrlChange={v => setEditForm(prev => ({ ...prev, [field.key]: v }))}
                    />
                  ) : field.type === 'select' && field.key === 'platform' ? (
                    <select value={editForm[field.key] || ''}
                      onChange={e => setEditForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
                      <option value="">선택</option>
                      {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  ) : field.type === 'select' && field.key === 'competitionType' ? (
                    <select value={editForm[field.key] || ''}
                      onChange={e => setEditForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500">
                      <option value="">선택</option>
                      <option value="NATIONAL">전국</option>
                      <option value="REGIONAL">지역</option>
                    </select>
                  ) : (
                    <input type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                      value={editForm[field.key] || ''}
                      onChange={e => setEditForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.key === 'promotionCutoff' ? '비워두면 기본값 적용 (15팀↓:2등, 16팀↑:3등)' : ''}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500" />
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={saveEditCompetition} disabled={editSaving}
                className="flex-1 bg-blue-600 text-white py-2 rounded text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
                {editSaving ? '저장 중...' : '저장'}
              </button>
              <button onClick={() => setEditingCompetition(null)}
                className="flex-1 bg-gray-100 text-gray-700 py-2 rounded text-sm font-medium hover:bg-gray-200">
                취소
              </button>
            </div>
          </div>
        </div>
      )}
        {/* 파트너 충돌 탭 */}
        {activeTab === 'partner-conflicts' && (
          <div>
            {partnerConflicts.length === 0 ? (
              <div className="text-center py-12 text-gray-400">충돌 중인 파트너 확인이 없습니다.</div>
            ) : (
              <div className="space-y-4">
                {partnerConflicts.map(c => {
                  const parsed = c.parsedResult || {};
                  return (
                    <div key={c.submissionId} className="bg-white border border-red-200 rounded-lg overflow-hidden shadow-sm">
                      <div className="bg-red-50 px-4 py-2 flex items-center gap-2">
                        <span className="text-xs font-semibold text-red-600">파트너 중복 확인 충돌</span>
                        <span className="text-xs text-red-400">— 아래 후보 중 실제 파트너를 선택하세요</span>
                      </div>
                      <div className="p-4 flex gap-4">
                        {c.imageUrl && (
                          <img src={`http://localhost:4000${c.imageUrl}`} alt=""
                            className="w-20 h-20 object-cover rounded border border-gray-200 shrink-0 cursor-zoom-in bg-gray-50"
                            onClick={() => setLightboxSrc(`http://localhost:4000${c.imageUrl}`)} />
                        )}
                        <div className="flex-1 text-sm space-y-0.5">
                          <p className="font-medium">{parsed.competitionName || '대회명 미확인'}</p>
                          <p className="text-gray-500 text-xs">
                            {parsed.eventCode} · {parsed.gradeCode}조 · {parsed.ageGroup}대 · {parsed.rankNo != null ? `${parsed.rankNo}위` : '-'}
                          </p>
                          <p className="text-gray-400 text-xs">제출자: {c.submitterName}</p>
                          <p className="text-gray-400 text-xs">파트너명(원본): {parsed.partnerName}</p>
                        </div>
                      </div>
                      <div className="border-t border-gray-100 px-4 py-3">
                        <p className="text-xs text-gray-500 mb-2">본인이라고 응답한 후보</p>
                        <div className="flex flex-wrap gap-2">
                          {c.candidates.map((cand: any) => (
                            <button
                              key={cand.userId}
                              onClick={() => resolveConflict(c.submissionId, cand.userId)}
                              disabled={conflictResolving === c.submissionId}
                              className="px-4 py-1.5 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
                            >
                              {conflictResolving === c.submissionId ? '처리 중...' : `${cand.name} 선택`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      {lightboxSrc && <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
    </div>
  );
}

function TabBtn({ label, active, onClick, badge }: { label: string; active: boolean; onClick: () => void; badge?: number }) {
  return (
    <button onClick={onClick}
      className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
        active ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}>
      {label}
      {badge != null && badge > 0 && (
        <span className="ml-2 bg-red-100 text-red-600 text-xs px-1.5 py-0.5 rounded-full">{badge}</span>
      )}
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex gap-2">
      <span className="text-gray-400 shrink-0 w-16">{label}</span>
      <span className="font-medium text-gray-700 break-all">{value ?? <span className="text-gray-300">미확인</span>}</span>
    </div>
  );
}

const DIFF_FIELDS: { key: string; label: string }[] = [
  { key: 'name', label: '대회명' },
  { key: 'platform', label: '플랫폼' },
  { key: 'competitionType', label: '대회 구분' },
  { key: 'region', label: '지역' },
  { key: 'venueName', label: '체육관' },
  { key: 'startDate', label: '시작일' },
  { key: 'endDate', label: '종료일' },
  { key: 'posterUrl', label: '포스터' },
  { key: 'noticeUrl', label: '공고' },
  { key: 'description', label: '설명' },
];

function isImagePath(val: string) {
  return typeof val === 'string' && val.startsWith('/uploads/');
}

function DiffCell({ val, strikethrough, onImageClick }: { val: any; strikethrough?: boolean; onImageClick?: (src: string) => void }) {
  if (val == null || val === '') return <span className="text-gray-300">없음</span>;
  if (isImagePath(val)) {
    const src = `http://localhost:4000${val}`;
    return (
      <img
        src={src}
        alt=""
        className={`h-16 rounded object-contain bg-gray-50 border border-gray-200 cursor-zoom-in ${strikethrough ? 'opacity-40' : ''}`}
        onClick={() => onImageClick?.(src)}
      />
    );
  }
  return <span className={strikethrough ? 'text-gray-400 line-through' : 'text-gray-700'}>{val}</span>;
}

function CompetitionDiff({ current, report, onImageClick }: { current: any; report: any; onImageClick?: (src: string) => void }) {
  const rows = DIFF_FIELDS.filter(f => report[f.key] != null && report[f.key] !== '');
  if (rows.length === 0) return <p className="text-xs text-gray-400 mb-3">제보된 필드가 없습니다.</p>;

  return (
    <div className="mb-3 overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-gray-50">
            <th className="text-left text-gray-400 font-medium px-3 py-2 w-20 border border-gray-100">필드</th>
            <th className="text-left text-gray-400 font-medium px-3 py-2 border border-gray-100">현재값</th>
            <th className="text-left text-gray-500 font-medium px-3 py-2 border border-gray-100 bg-blue-50">제보값</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(f => {
            const curVal = current?.[f.key];
            const repVal = report[f.key];
            const displayCur = f.key === 'competitionType' ? (TYPE_LABEL[curVal] ?? curVal) : curVal;
            const displayRep = f.key === 'competitionType' ? (TYPE_LABEL[repVal] ?? repVal) : repVal;
            const isDiff = String(curVal ?? '') !== String(repVal ?? '');
            return (
              <tr key={f.key} className={isDiff ? 'bg-yellow-50' : ''}>
                <td className="px-3 py-1.5 text-gray-400 border border-gray-100 whitespace-nowrap">{f.label}</td>
                <td className="px-3 py-1.5 border border-gray-100 break-all">
                  <DiffCell val={displayCur} strikethrough={isDiff} onImageClick={onImageClick} />
                </td>
                <td className={`px-3 py-1.5 border border-gray-100 break-all font-medium bg-blue-50`}>
                  <DiffCell val={displayRep} onImageClick={onImageClick} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
