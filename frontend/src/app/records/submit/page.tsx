'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { uploadFile, api } from '@/lib/api';

const PLATFORMS = [
  { value: '', label: '선택' },
  { value: '배프', label: '배프' },
  { value: '위꾹', label: '위꾹' },
  { value: '스포넷', label: '스포넷' },
  { value: '페이스콕', label: '페이스콕' },
];

const RANKS = [
  { value: 1, label: '1위' },
  { value: 2, label: '2위' },
  { value: 3, label: '3위' },
  { value: 0, label: '미입상' },
];

const AGE_GROUPS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70];

const EVENT_CODES = [
  { value: 'MS', label: '남자단식 (MS)' },
  { value: 'WS', label: '여자단식 (WS)' },
  { value: 'MD', label: '남자복식 (MD)' },
  { value: 'WD', label: '여자복식 (WD)' },
  { value: 'XD', label: '혼합복식 (XD)' },
];
const GRADES = ['S', 'A', 'B', 'C', 'D', 'E', 'F'];
const EVENT_LABEL: Record<string, string> = {
  MS: '남자단식', WS: '여자단식', MD: '남자복식', WD: '여자복식', XD: '혼합복식',
};
const STATUS_INFO: Record<string, { label: string; color: string }> = {
  AUTO_APPROVED: { label: '자동 승인', color: 'bg-green-100 text-green-700' },
  UNDER_REVIEW: { label: '관리자 검토 중', color: 'bg-yellow-100 text-yellow-700' },
  PENDING: { label: '검토 대기', color: 'bg-gray-100 text-gray-600' },
};

type Step = 'form' | 'facecok-extra' | 'select-player' | 'done';

export default function SubmitPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('form');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [form, setForm] = useState({ eventCode: 'MD', gradeCode: 'C', ageGroup: 40, rankNo: 1, teamCount: 8, competitionName: '', platform: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ocrPreview, setOcrPreview] = useState<any>(null);
  const [myName, setMyName] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<any>(null);
  // 페이스콕 추가 정보
  const [extraCompetitionName, setExtraCompetitionName] = useState('');
  const [extraCompetitionDate, setExtraCompetitionDate] = useState('');
  // 페이스콕 extra 이후 진행할 액션 저장
  const [pendingSubmit, setPendingSubmit] = useState<{ imageUrl: string; name: string | null } | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setOcrPreview(null);
    setMyName(null);
    setStep('form');
  };

  // 1단계: OCR 미리보기
  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) { setError('이미지를 선택해주세요.'); return; }
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      if (form.platform) fd.append('platform', form.platform);
      const result = await uploadFile<{ imageUrl: string; ocrResult: any; nameMatch: any }>('/submissions/preview', fd);
      setOcrPreview(result);

      const ocr = result.ocrResult;
      const nameMatch = result.nameMatch;

      const detectedPlatform = ocr.platform || form.platform;
      const detectedCompetitionName = ocr.competitionName || form.competitionName;
      const needsExtraInfo = detectedPlatform === '페이스콕' && !detectedCompetitionName;

      const proceedAfterExtra = async (imageUrl: string, name: string | null) => {
        if (needsExtraInfo) {
          setPendingSubmit({ imageUrl, name });
          setStep('facecok-extra');
        } else {
          await finalSubmit(imageUrl, name);
        }
      };

      if (nameMatch?.matched) {
        await proceedAfterExtra(result.imageUrl, nameMatch.myName);
      } else {
        const isDoubles = ['MD', 'WD', 'XD'].includes(ocr.eventCode || form.eventCode);
        if (isDoubles && ocr.playerName && ocr.partnerName) {
          if (needsExtraInfo) {
            setPendingSubmit({ imageUrl: result.imageUrl, name: null });
            setStep('facecok-extra');
          } else {
            setStep('select-player');
          }
        } else {
          await proceedAfterExtra(result.imageUrl, null);
        }
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // 2단계: 최종 제출 (이미 업로드된 imageUrl로 JSON 전송)
  const finalSubmit = async (imageUrl: string, selectedName: string | null) => {
    setLoading(true);
    try {
      const body = {
        imageUrl,
        ...form,
        // 페이스콕 extra 단계에서 입력한 대회명 우선 적용
        ...(extraCompetitionName ? { competitionName: extraCompetitionName } : {}),
        ...(selectedName ? { myName: selectedName } : {}),
        ocrResult: ocrPreview?.ocrResult ?? null,
        imageHash: ocrPreview?.imageHash ?? null,
      };
      const result = await api.post<any>('/submissions/confirm', body);
      setFinalResult(result);
      setStep('done');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlayer = async (name: string) => {
    setMyName(name);
    if (!ocrPreview) return;
    await finalSubmit(ocrPreview.imageUrl, name);
  };

  const handleExtraSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraCompetitionName.trim()) { setError('대회명을 입력해주세요.'); return; }
    setError('');
    // form에 extra 정보 반영
    setForm(prev => ({
      ...prev,
      competitionName: extraCompetitionName,
    }));
    if (!pendingSubmit) return;
    const { imageUrl, name } = pendingSubmit;
    // ocrResult에 대회명/날짜 보정
    if (ocrPreview) {
      ocrPreview.ocrResult.competitionName = extraCompetitionName;
      if (extraCompetitionDate) ocrPreview.ocrResult.competitionDate = extraCompetitionDate;
    }
    if (name === null && ocrPreview?.ocrResult?.playerName && ocrPreview?.ocrResult?.partnerName) {
      setStep('select-player');
    } else {
      await finalSubmit(imageUrl, name);
    }
  };

  return (
    <div>
      <Navbar />
      <main className="max-w-2xl mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">기록 제출</h1>

        {/* 완료 화면 */}
        {step === 'done' && finalResult && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="bg-blue-50 px-5 py-3 border-b border-blue-100 flex items-center justify-between">
              <span className="font-semibold text-blue-800">제출 완료</span>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_INFO[finalResult.approvalStatus]?.color}`}>
                {STATUS_INFO[finalResult.approvalStatus]?.label}
              </span>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <InfoRow label="대회명" value={finalResult.parsedResult?.competitionName} />
                <InfoRow label="플랫폼" value={finalResult.parsedResult?.platform} />
                <InfoRow label="종목" value={EVENT_LABEL[finalResult.parsedResult?.eventCode] || finalResult.parsedResult?.eventCode} />
                <InfoRow label="급수" value={finalResult.parsedResult?.gradeCode ? `${finalResult.parsedResult.gradeCode}조` : null} />
                <InfoRow label="연령대" value={finalResult.parsedResult?.ageGroup ? `${finalResult.parsedResult.ageGroup}대` : null} />
                <InfoRow label="순위" value={finalResult.parsedResult?.rankNo ? `${finalResult.parsedResult.rankNo}위` : null} />
                <InfoRow label="내 이름" value={finalResult.parsedResult?.playerName} />
                <InfoRow label="파트너" value={finalResult.parsedResult?.partnerName} />
                <InfoRow label="날짜" value={finalResult.parsedResult?.competitionDate} />
                <InfoRow label="지역" value={finalResult.parsedResult?.region} />
                <InfoRow label="대회구분" value={finalResult.parsedResult?.competitionScope === 'national' ? '전국대회' : finalResult.parsedResult?.competitionScope === 'local' ? '지역대회' : null} />
              </div>
              <div className="text-xs text-gray-400 mt-2">신뢰도: {finalResult.confidenceScore}%</div>
              <button onClick={() => router.push('/records')}
                className="w-full mt-2 bg-blue-600 text-white py-2 rounded hover:bg-blue-700 text-sm">
                내 기록 보러가기
              </button>
            </div>
          </div>
        )}

        {/* 페이스콕 대회명 입력 화면 */}
        {step === 'facecok-extra' && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="bg-blue-50 px-5 py-3 border-b border-blue-100">
              <p className="font-semibold text-blue-800">대회 정보를 입력해주세요</p>
              <p className="text-xs text-blue-600 mt-0.5">페이스콕 화면에서 대회명을 확인할 수 없습니다. 직접 입력해주세요.</p>
            </div>
            <form onSubmit={handleExtraSubmit} className="p-5 space-y-4">
              {preview && (
                <img src={preview} alt="제출 이미지" className="w-full max-h-48 object-contain rounded border border-gray-200 bg-gray-50" />
              )}
              <div>
                <label className="block text-sm font-medium mb-1">대회명 <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={extraCompetitionName}
                  onChange={e => setExtraCompetitionName(e.target.value)}
                  placeholder="예: 2025 경기도배드민턴협회장배"
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">대회 날짜 (선택)</label>
                <input
                  type="date"
                  value={extraCompetitionDate}
                  onChange={e => setExtraCompetitionDate(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              {error && <p className="text-red-500 text-sm">{error}</p>}
              <button type="submit" disabled={loading}
                className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 text-sm font-medium">
                {loading ? '제출 중...' : '다음'}
              </button>
            </form>
          </div>
        )}

        {/* 선수 선택 화면 */}
        {step === 'select-player' && ocrPreview && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="bg-yellow-50 px-5 py-3 border-b border-yellow-100">
              <p className="font-semibold text-yellow-800">이 중에서 본인이 누구인가요?</p>
              <p className="text-xs text-yellow-600 mt-0.5">OCR이 두 선수를 인식했습니다. 본인을 선택해주세요.</p>
            </div>
            <div className="p-5">
              {/* 이미지 미리보기 */}
              {preview && (
                <img src={preview} alt="제출 이미지" className="w-full max-h-48 object-contain rounded border border-gray-200 mb-4 bg-gray-50" />
              )}
              <div className="grid grid-cols-2 gap-3">
                {[ocrPreview.ocrResult.playerName, ocrPreview.ocrResult.partnerName].map((name) => (
                  <button key={name} onClick={() => handleSelectPlayer(name)} disabled={loading}
                    className="py-4 px-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all disabled:opacity-50 text-center">
                    <p className="text-lg font-bold text-gray-800">{name}</p>
                    <p className="text-xs text-gray-400 mt-1">이 선수가 나입니다</p>
                  </button>
                ))}
              </div>
              {loading && <p className="text-center text-sm text-gray-400 mt-3">제출 중...</p>}
              {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            </div>
          </div>
        )}

        {/* 이미지 업로드 + 폼 */}
        {(step === 'form' || step === 'select-player') && (
          <form onSubmit={handleAnalyze} className="space-y-5 bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <div>
              <label className="block text-sm font-medium mb-2">대회 결과 이미지<span className="text-red-500">*</span></label>
              <input type="file" accept="image/*" onChange={handleFile} className="w-full text-sm" required={step === 'form'} />
              {preview && step === 'form' && (
                <img src={preview} alt="미리보기" className="mt-3 max-h-64 rounded border border-gray-200 w-full object-contain" />
              )}
            </div>
            {step === 'form' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">플랫폼</label>
                    <select value={form.platform} onChange={e => setForm(p => ({ ...p, platform: e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                      {PLATFORMS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">대회명 (선택)</label>
                    <input type="text" value={form.competitionName}
                      onChange={e => setForm(p => ({ ...p, competitionName: e.target.value }))}
                      placeholder="OCR 결과를 보완할 수 있습니다"
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">종목</label>
                    <select value={form.eventCode} onChange={e => setForm(p => ({ ...p, eventCode: e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                      {EVENT_CODES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">급수</label>
                    <select value={form.gradeCode} onChange={e => setForm(p => ({ ...p, gradeCode: e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                      {GRADES.map(g => <option key={g} value={g}>{g}조</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">연령대</label>
                    <select value={form.ageGroup} onChange={e => setForm(p => ({ ...p, ageGroup: +e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                      {AGE_GROUPS.map(a => <option key={a} value={a}>{a}대</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">순위</label>
                    <select value={form.rankNo} onChange={e => setForm(p => ({ ...p, rankNo: +e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm">
                      {RANKS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">참가 팀 수</label>
                    <input type="number" min={2} value={form.teamCount}
                      onChange={e => setForm(p => ({ ...p, teamCount: +e.target.value }))}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
                  </div>
                </div>
                <p className="text-xs text-gray-400">* 팀 수는 이미지만으로 확인이 어려워 직접 입력받습니다.</p>
                {error && <p className="text-red-500 text-sm">{error}</p>}
                <button type="submit" disabled={loading}
                  className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      이미지 분석 중...
                    </>
                  ) : '이미지 분석하기'}
                </button>
              </>
            )}
          </form>
        )}
      </main>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex gap-2">
      <span className="text-gray-400 w-16 shrink-0">{label}</span>
      <span className="font-medium text-gray-800">{value ?? <span className="text-gray-300">미확인</span>}</span>
    </div>
  );
}
