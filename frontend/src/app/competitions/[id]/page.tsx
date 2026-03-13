'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import ImageOrUrlInput from '@/components/ImageOrUrlInput';
import { api } from '@/lib/api';
import { isLoggedIn } from '@/lib/auth';

const PLATFORMS = ['위꾹', '스포넷', '배프', '페이스콕'];

const TYPE_LABEL: Record<string, string> = {
  NATIONAL: '전국',
  REGIONAL: '지역',
};
const REPORT_STATUS_LABEL: Record<string, string> = {
  PENDING: '검토 대기',
  APPROVED: '승인',
  REJECTED: '반려',
};
const REPORT_STATUS_COLOR: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  APPROVED: 'bg-blue-100 text-blue-700',
  REJECTED: 'bg-red-100 text-red-600',
};

export default function CompetitionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [competition, setCompetition] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReportForm, setShowReportForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const EMPTY_FORM = { name: '', platform: '', competitionType: '', region: '', venueName: '', startDate: '', endDate: '', posterUrl: '', noticeUrl: '', description: '' };
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [noticeFile, setNoticeFile] = useState<File | null>(null);

  useEffect(() => {
    if (!isLoggedIn()) { router.push('/login'); return; }
    if (id) loadData();
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [comp, reps] = await Promise.all([
        api.get<any>(`/competitions/${id}`),
        api.get<any[]>(`/competitions/${id}/reports`),
      ]);
      setCompetition(comp);
      setReports(reps);
    } catch (err: any) {
      alert(err.message);
      router.push('/competitions');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasContent = Object.values(form).some(v => v.trim() !== '') || !!posterFile || !!noticeFile;
    if (!hasContent) { alert('제보할 내용을 최소 하나 이상 입력해주세요.'); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v.trim()) fd.append(k, v); });
      if (posterFile) fd.append('posterImage', posterFile);
      if (noticeFile) fd.append('noticeImage', noticeFile);
      await api.postForm(`/competitions/${id}/report`, fd);
      alert('제보가 접수되었습니다. 검토 후 반영됩니다.');
      setShowReportForm(false);
      setForm({ ...EMPTY_FORM });
      setPosterFile(null);
      setNoticeFile(null);
      loadData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Fields already covered by an approved report — cannot be re-reported
  const REPORTABLE_FIELDS = ['name', 'platform', 'competitionType', 'region', 'venueName', 'startDate', 'endDate', 'posterUrl', 'noticeUrl', 'description'];
  const lockedFields = new Set<string>();
  for (const r of reports.filter(r => r.approvalStatus === 'APPROVED')) {
    for (const f of REPORTABLE_FIELDS) {
      if (r[f] != null && r[f] !== '') lockedFields.add(f);
    }
  }

  if (loading) return <div className="flex h-screen items-center justify-center">로딩 중...</div>;
  if (!competition) return null;

  return (
    <div>
      <Navbar />
      <main className="max-w-3xl mx-auto p-6">
        {/* 뒤로가기 */}
        <button onClick={() => router.push('/competitions')} className="text-sm text-blue-600 hover:underline mb-4 block">
          &larr; 대회 목록으로
        </button>

        {/* 대회 기본 정보 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-start justify-between mb-3">
            <div className="flex gap-2 flex-wrap">
              {competition.competitionType && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${competition.competitionType === 'NATIONAL' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                  {TYPE_LABEL[competition.competitionType] || competition.competitionType}
                </span>
              )}
              {competition.platform && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{competition.platform}</span>
              )}
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">{competition.name}</h1>

          <div className="grid grid-cols-1 gap-2 text-sm">
            {competition.region && (
              <div className="flex gap-2">
                <span className="text-gray-400 w-16 shrink-0">지역</span>
                <span className="text-gray-700">{competition.region}</span>
              </div>
            )}
            {competition.venueName && (
              <div className="flex gap-2">
                <span className="text-gray-400 w-16 shrink-0">체육관</span>
                <span className="text-gray-700">{competition.venueName}</span>
              </div>
            )}
            {competition.startDate && (
              <div className="flex gap-2">
                <span className="text-gray-400 w-16 shrink-0">기간</span>
                <span className="text-gray-700">
                  {competition.startDate}{competition.endDate ? ` ~ ${competition.endDate}` : ''}
                </span>
              </div>
            )}
            {competition.posterUrl && (
              <div className="flex gap-2">
                <span className="text-gray-400 w-16 shrink-0">포스터</span>
                <a href={competition.posterUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                  {competition.posterUrl}
                </a>
              </div>
            )}
            {competition.noticeUrl && (
              <div className="flex gap-2">
                <span className="text-gray-400 w-16 shrink-0">공고</span>
                <a href={competition.noticeUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                  {competition.noticeUrl}
                </a>
              </div>
            )}
            {competition.description && (
              <div className="flex gap-2 mt-1">
                <span className="text-gray-400 w-16 shrink-0">설명</span>
                <span className="text-gray-700 whitespace-pre-line">{competition.description}</span>
              </div>
            )}
          </div>
        </div>

        {/* 제보 섹션 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">정보 제보</h2>
            <button
              onClick={() => setShowReportForm(!showReportForm)}
              className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm hover:bg-blue-700"
            >
              {showReportForm ? '취소' : '정보 제보하기'}
            </button>
          </div>
          <p className="text-sm text-gray-500 mb-4">
            대회 정보가 잘못되었거나 누락된 내용이 있으면 제보해주세요. 검토 후 포인트가 지급됩니다.
          </p>

          {showReportForm && (
            <form onSubmit={handleReportSubmit} className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-xs text-gray-400">수정/보완할 내용만 입력해주세요. 이미 승인된 항목은 입력할 수 없습니다.</p>
              <div>
                <ReportFieldLabel label="대회명" locked={lockedFields.has('name')} />
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  disabled={lockedFields.has('name')}
                  className={fieldClass(lockedFields.has('name'))}
                  placeholder={lockedFields.has('name') ? '승인 완료' : '수정할 대회명'}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <ReportFieldLabel label="플랫폼" locked={lockedFields.has('platform')} />
                  <select
                    name="platform"
                    value={form.platform}
                    onChange={handleChange}
                    disabled={lockedFields.has('platform')}
                    className={fieldClass(lockedFields.has('platform'))}
                  >
                    <option value="">{lockedFields.has('platform') ? '승인 완료' : '선택'}</option>
                    {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <ReportFieldLabel label="대회 구분 (전국/지역)" locked={lockedFields.has('competitionType')} />
                  <select
                    name="competitionType"
                    value={form.competitionType}
                    onChange={handleChange}
                    disabled={lockedFields.has('competitionType')}
                    className={fieldClass(lockedFields.has('competitionType'))}
                  >
                    <option value="">{lockedFields.has('competitionType') ? '승인 완료' : '선택 안함'}</option>
                    <option value="NATIONAL">전국</option>
                    <option value="REGIONAL">지역</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <ReportFieldLabel label="지역" locked={lockedFields.has('region')} />
                  <input name="region" value={form.region} onChange={handleChange}
                    disabled={lockedFields.has('region')}
                    className={fieldClass(lockedFields.has('region'))}
                    placeholder={lockedFields.has('region') ? '승인 완료' : '예: 서울, 경기'} />
                </div>
                <div>
                  <ReportFieldLabel label="체육관" locked={lockedFields.has('venueName')} />
                  <input name="venueName" value={form.venueName} onChange={handleChange}
                    disabled={lockedFields.has('venueName')}
                    className={fieldClass(lockedFields.has('venueName'))}
                    placeholder={lockedFields.has('venueName') ? '승인 완료' : '예: 올림픽공원체육관'} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <ReportFieldLabel label="시작일" locked={lockedFields.has('startDate')} />
                  <input type="date" name="startDate" value={form.startDate} onChange={handleChange}
                    disabled={lockedFields.has('startDate')}
                    className={fieldClass(lockedFields.has('startDate'))} />
                </div>
                <div>
                  <ReportFieldLabel label="종료일" locked={lockedFields.has('endDate')} />
                  <input type="date" name="endDate" value={form.endDate} onChange={handleChange}
                    disabled={lockedFields.has('endDate')}
                    className={fieldClass(lockedFields.has('endDate'))} />
                </div>
              </div>
              <div>
                <ReportFieldLabel label="포스터" locked={lockedFields.has('posterUrl')} />
                {lockedFields.has('posterUrl') ? (
                  <div className={fieldClass(true) + ' py-2'}>승인 완료</div>
                ) : (
                  <ImageOrUrlInput
                    file={posterFile} onFileChange={setPosterFile}
                    url={form.posterUrl} onUrlChange={v => setForm(prev => ({ ...prev, posterUrl: v }))}
                  />
                )}
              </div>
              <div>
                <ReportFieldLabel label="공고" locked={lockedFields.has('noticeUrl')} />
                {lockedFields.has('noticeUrl') ? (
                  <div className={fieldClass(true) + ' py-2'}>승인 완료</div>
                ) : (
                  <ImageOrUrlInput
                    file={noticeFile} onFileChange={setNoticeFile}
                    url={form.noticeUrl} onUrlChange={v => setForm(prev => ({ ...prev, noticeUrl: v }))}
                  />
                )}
              </div>
              <div>
                <ReportFieldLabel label="설명" locked={lockedFields.has('description')} />
                <textarea name="description" value={form.description} onChange={handleChange}
                  rows={3} disabled={lockedFields.has('description')}
                  className={`${fieldClass(lockedFields.has('description'))} resize-none`}
                  placeholder={lockedFields.has('description') ? '승인 완료' : '추가 설명 또는 수정 사항'} />
              </div>
              <button type="submit" disabled={submitting}
                className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 text-sm font-medium disabled:opacity-50">
                {submitting ? '제출 중...' : '제보 제출'}
              </button>
            </form>
          )}
        </div>

        {/* 제보 현황 - 건수만 표시 */}
        {reports.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-6 py-4">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span>제보 현황</span>
              <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full font-medium">전체 {reports.length}건</span>
              {reports.filter(r => r.approvalStatus === 'PENDING').length > 0 && (
                <span className="bg-yellow-100 text-yellow-700 text-xs px-2 py-0.5 rounded-full font-medium">
                  검토 중 {reports.filter(r => r.approvalStatus === 'PENDING').length}건
                </span>
              )}
              {reports.filter(r => r.approvalStatus === 'APPROVED').length > 0 && (
                <span className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full font-medium">
                  승인 {reports.filter(r => r.approvalStatus === 'APPROVED').length}건
                </span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}


function fieldClass(locked: boolean) {
  return locked
    ? 'w-full border border-gray-200 rounded px-3 py-2 text-sm bg-gray-50 text-gray-400 cursor-not-allowed'
    : 'w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500';
}

function ReportFieldLabel({ label, locked }: { label: string; locked: boolean }) {
  return (
    <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1">
      {label}
      {locked && <span className="text-xs text-green-600 bg-green-50 px-1.5 py-0.5 rounded font-normal">승인 완료</span>}
    </label>
  );
}
