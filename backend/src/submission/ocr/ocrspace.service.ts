import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { IOcrService, OcrExtractedData } from './ocr.interface';

@Injectable()
export class OcrSpaceService implements IOcrService {
  private readonly logger = new Logger(OcrSpaceService.name);
  private readonly apiKey: string;

  constructor(private config: ConfigService) {
    this.apiKey = this.config.get('OCR_SPACE_API_KEY');
  }

  async extract(imagePath: string, platformHint?: string): Promise<OcrExtractedData> {
    try {
      const absolutePath = path.resolve(process.cwd(), imagePath.replace(/^\//, ''));
      this.logger.log(`OCR 시작 - 파일 경로: ${absolutePath}`);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`파일을 찾을 수 없습니다: ${absolutePath}`);
      }

      const imageBuffer = fs.readFileSync(absolutePath);
      const base64Image = imageBuffer.toString('base64');
      const ext = path.extname(imagePath).toLowerCase().replace('.', '');
      const mimeType = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';

      // OCR.space API 호출
      const formData = new URLSearchParams();
      formData.append('apikey', this.apiKey);
      formData.append('base64Image', `data:${mimeType};base64,${base64Image}`);
      formData.append('language', 'kor');
      formData.append('isOverlayRequired', 'false');
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('isTable', 'false');
      formData.append('OCREngine', '2');

      const response = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });

      const ocrResult = await response.json() as any;
      this.logger.log(`OCR.space 응답: ${JSON.stringify(ocrResult)}`);

      if (ocrResult.IsErroredOnProcessing) {
        throw new Error(`OCR 처리 실패: ${ocrResult.ErrorMessage}`);
      }

      const rawText = ocrResult.ParsedResults?.[0]?.ParsedText || '';
      this.logger.log(`추출된 텍스트: ${rawText}`);

      // 추출된 텍스트에서 배드민턴 대회 정보 파싱
      const parsed = this.parseText(rawText, platformHint);

      return {
        platform: parsed.platform ?? null,
        competitionName: parsed.competitionName ?? null,
        eventCode: parsed.eventCode ?? null,
        gradeCode: parsed.gradeCode ?? null,
        ageGroup: parsed.ageGroup ?? null,
        rankNo: parsed.rankNo ?? null,
        playerName: parsed.playerName ?? null,
        partnerName: parsed.partnerName ?? null,
        competitionDate: parsed.competitionDate ?? null,
        region: parsed.region ?? null,
        competitionScope: parsed.competitionScope ?? null,
        confidence: parsed.confidence ?? 40,
        rawText,
        tamperSuspected: false,
        imageCropped: rawText.length < 10,
      };
    } catch (error) {
      this.logger.error(`OCR.space 추출 실패: ${error.message}`, error.stack);
      return {
        platform: null,
        competitionName: null,
        eventCode: null,
        gradeCode: null,
        ageGroup: null,
        rankNo: null,
        playerName: null,
        partnerName: null,
        competitionDate: null,
        region: null,
        competitionScope: null,
        rawText: '',
        confidence: 0,
        tamperSuspected: false,
        imageCropped: false,
      };
    }
  }

  reparse(rawText: string, platformHint: string): OcrExtractedData {
    const parsed = this.parseText(rawText, platformHint);
    return {
      platform: parsed.platform ?? null,
      competitionName: parsed.competitionName ?? null,
      eventCode: parsed.eventCode ?? null,
      gradeCode: parsed.gradeCode ?? null,
      ageGroup: parsed.ageGroup ?? null,
      rankNo: parsed.rankNo ?? null,
      playerName: parsed.playerName ?? null,
      partnerName: parsed.partnerName ?? null,
      competitionDate: parsed.competitionDate ?? null,
      region: parsed.region ?? null,
      competitionScope: parsed.competitionScope ?? null,
      confidence: parsed.confidence ?? 40,
      rawText,
      tamperSuspected: false,
      imageCropped: rawText.length < 10,
    };
  }

  private parseText(text: string, platformHint?: string): Partial<OcrExtractedData> {
    const result: Partial<OcrExtractedData> = {
      platform: null,
      competitionName: null,
      eventCode: null,
      gradeCode: null,
      ageGroup: null,
      rankNo: null,
      playerName: null,
      partnerName: null,
      competitionDate: null,
      region: null,
      competitionScope: null,
      confidence: 60,
    };

    // 플랫폼 감지: OCR 자동 감지 우선, 실패 시 사용자 입력(platformHint) fallback
    // 배프 신호:
    //   1) 앱 이름/고유 키워드 직접 포함
    //   2) "YYYY.MM.DD, 종목 연령(숫자) 급수" 패턴 - 배프 매치히스토리 고유 형식
    //      (위꾹은 "종목 : 남복 30 D", 스포넷은 "혼복-30-D" 형식으로 차별화됨)
    const isBaepeu = text.includes('배프') ||
      text.includes('WSKILLTON') || text.includes('SKILLTON') ||
      /\d{4}\s+(SPRING|SUMMER|FALL|WINTER|AUTUMN)\s+.*OPEN/i.test(text) ||
      /\d{4}\.\d{2}\.\d{2},\s*(?:남복|여복|혼복|남단|여단)\s+\d{2}/.test(text);

    if (text.includes('위꾹') || text.includes('lkklik') || text.includes('wikuc')) result.platform = '위꾹';
    else if (text.includes('기록찾기') && text.includes('우리동네리그') && text.includes('마이페이지')) result.platform = '스포넷';
    else if (isBaepeu) result.platform = '배프';
    else if (text.includes('딱플')) result.platform = '딱플';
    else if (text.includes('오마이민턴')) result.platform = '오마이민턴';
    else if (text.includes('페이스콕')) result.platform = '페이스콕';
    else if (platformHint) result.platform = platformHint; // OCR 감지 실패 시에만 사용자 입력 사용

    // 이름 파서는 감지된 플랫폼(또는 힌트) 기준으로 동작
    const effectivePlatform = result.platform;

    // 종목 감지 (한글 약어 포함)
    if (text.includes('남자단식') || text.includes('남단')) result.eventCode = 'MS';
    else if (text.includes('여자단식') || text.includes('여단')) result.eventCode = 'WS';
    else if (text.includes('혼합복식') || text.includes('혼복')) result.eventCode = 'XD';
    else if (text.includes('여자복식') || text.includes('여복')) result.eventCode = 'WD';
    else if (text.includes('남자복식') || text.includes('남복')) result.eventCode = 'MD';

    // 급수·연령 감지
    if (effectivePlatform === '배프') {
      // 배프 포맷: "YYYY.MM.DD, 종목 연령대 급수"
      // 예) "남복 20 A", "남복 2030 A", "남복 2030A"
      // 연령이 4자리(2030)이면 앞 2자리를 연령으로 사용 (20-30대 혼합 표기)
      const baepeuEventLine = text.match(/(?:남복|여복|혼복|남단|여단)\s+(\d{2,4})\s*([SABCDEF])/);
      if (baepeuEventLine) {
        const rawAge = baepeuEventLine[1]; // "20", "30", "2030" 등
        result.ageGroup = parseInt(rawAge.length === 4 ? rawAge.slice(0, 2) : rawAge);
        result.gradeCode = baepeuEventLine[2];
      }
    }

    // 급수 감지 (배프에서 못 잡은 경우 포함, 일반 방식): "혼복-30-D", "D조" 등
    if (!result.gradeCode) {
      const gradeMatch = text.match(/(?:남복|여복|혼복|남단|여단)-\d+-([SABCDEF])/) ||
                         text.match(/[- ]([SABCDEF])(?:\s|$|\n)/m) ||
                         text.match(/([SABCDEF])조/);
      if (gradeMatch) result.gradeCode = gradeMatch[1];
    }

    // 연령대 감지 (배프에서 못 잡은 경우 포함, 일반 방식)
    if (!result.ageGroup) {
      const ageMatch = text.match(/(?:남복|여복|혼복|남단|여단)-(\d{2})-/) ||
                       text.match(/(\d{2})대/);
      if (ageMatch) result.ageGroup = parseInt(ageMatch[1]);
    }

    // 순위 감지
    if (effectivePlatform === '배프') {
      // 배프: 트로피 색상(금/은/동) 또는 미입상 텍스트
      if (text.includes('금색') || text.includes('금메달') || /\b금\b/.test(text)) result.rankNo = 1;
      else if (text.includes('은색') || text.includes('은메달') || /\b은\b/.test(text)) result.rankNo = 2;
      else if (text.includes('동색') || text.includes('동메달') || /\b동\b/.test(text)) result.rankNo = 3;
      else if (text.includes('미입상')) result.rankNo = 0;
      // OCR이 트로피 숫자를 읽었을 경우 fallback
      if (result.rankNo == null) {
        if (text.match(/최종순위\s*:\s*1위/) || text.includes('우승')) result.rankNo = 1;
        else if (text.match(/최종순위\s*:\s*2위/) || text.includes('준우승')) result.rankNo = 2;
        else if (text.match(/최종순위\s*:\s*3위/)) result.rankNo = 3;
      }
    } else {
      // 일반: "3위", "오 3위"(트로피 이모지 오인식), "최종순위 : 1위"
      if (text.match(/최종순위\s*:\s*1위/) || text.match(/(?:^|\s)1위/) || text.includes('우승')) result.rankNo = 1;
      else if (text.match(/최종순위\s*:\s*2위/) || text.match(/(?:^|\s)2위/) || text.includes('준우승')) result.rankNo = 2;
      else if (text.match(/최종순위\s*:\s*3위/) || text.match(/[오\s]3위/) || text.match(/(?:^|\s)3위/)) result.rankNo = 3;
    }

    // 날짜 감지: "2019-10-26", "2019.10.26" 모두 처리
    const dateMatch = text.match(/(\d{4})[.\-](\d{2})[.\-](\d{2})/) ||
                      text.match(/(\d{4})[.\-](\d{1,2})[.\-](\d{1,2})/);
    if (dateMatch) {
      result.competitionDate = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
    }

    // 대회명 감지
    // 배프 방식: "2025 SPRING 국민대 OPEN" 형태 (연도 + 영문시즌 + 한글명 + OPEN/CUP)
    const baepeuMatch = text.match(/(\d{4})\s+(SPRING|SUMMER|FALL|WINTER|AUTUMN|OPEN|CUP)[^\n]*/i);
    // 일반 방식: "제N회 XXX배드민턴대회"
    const competitionMatch = text.match(/제\s*\d+\s*회[^\n]*(?:배드민턴|선수권|오픈|대회)[^\n]*/);
    if (effectivePlatform === '배프' && baepeuMatch) {
      result.competitionName = baepeuMatch[0].replace(/\s+/g, ' ').trim();
    } else if (competitionMatch) {
      result.competitionName = competitionMatch[0].replace(/\s+/g, ' ').trim();
    } else if (baepeuMatch) {
      result.competitionName = baepeuMatch[0].replace(/\s+/g, ' ').trim();
    } else {
      const altMatch = text.match(/[가-힣\s]+(?:배드민턴|셔틀콕)[가-힣\s]*/);
      if (altMatch) result.competitionName = altMatch[0].trim();
    }

    // 선수명/파트너명 감지
    // 1순위: "이름/이름" 슬래시 구분 (위꾹 방식)
    const slashMatch = text.match(/([가-힣]{2,4})\/([가-힣]{2,4})/);
    if (slashMatch) {
      result.playerName = slashMatch[1];
      result.partnerName = slashMatch[2];
    } else if (effectivePlatform === '배프') {
      // 배프 방식
      // 1순위: "이름1 이름2" 한 줄에 나란히 등장하는 페어 패턴 (복식 결과 화면)
      // 두 이름 모두 텍스트 다른 곳에서도 반복 등장해야 선수 이름으로 인정
      const pairMatches = [...text.matchAll(/([가-힣]{2,4}) ([가-힣]{2,4})/g)];
      let foundByPair = false;
      for (const match of pairMatches) {
        const n1 = match[1];
        const n2 = match[2];
        const n1Count = (text.match(new RegExp(n1, 'g')) || []).length;
        const n2Count = (text.match(new RegExp(n2, 'g')) || []).length;
        if (n1Count >= 2 && n2Count >= 2) {
          result.playerName = n1;
          result.partnerName = n2;
          foundByPair = true;
          break;
        }
      }
      // 2순위 fallback: 반복 등장 이름 카운트
      if (!foundByPair) {
        const nonNameKeywords = new Set(['남자복식', '여자복식', '혼합복식', '남자단식', '여자단식', '남복', '여복', '혼복', '남단', '여단', '배드민턴', '우승', '준우승', '입상', '대회', '국민대', '오픈', '배프', '더보기', '게임', '모임', '스킬턴', '정보', '가입한', '갈비탕']);
        const allNames = text.match(/[가-힣]{2,4}/g) || [];
        const nameCount: Record<string, number> = {};
        for (const name of allNames) {
          if (nonNameKeywords.has(name)) continue;
          nameCount[name] = (nameCount[name] || 0) + 1;
        }
        const repeatedNames = Object.entries(nameCount)
          .filter(([, count]) => count >= 2)
          .map(([name]) => name);
        if (repeatedNames.length >= 1) result.playerName = repeatedNames[0];
        if (repeatedNames.length >= 2) result.partnerName = repeatedNames[1];
      }
    } else if (effectivePlatform === '스포넷') {
      // 스포넷 방식: 종목/순위 다음에 좌우 컬럼으로 이름이 등장
      // "혼복-30-D\n오 3위\n선수1\n클럽\n선수2\n클럽" 패턴
      const eventLineMatch = text.match(/(?:남복|여복|혼복|남단|여단)-\d+-[SABCDEF][^\n]*\n[^\n]*\n([가-힣]{2,4})\n[^\n]*\n([가-힣]{2,4})/);
      if (eventLineMatch) {
        result.playerName = eventLineMatch[1];
        result.partnerName = eventLineMatch[2];
      } else {
        // fallback: 종목 줄 이후 첫 두 한글 이름 추출
        const lines = text.split('\n');
        const eventIdx = lines.findIndex(l => /(?:남복|여복|혼복|남단|여단)-\d+/.test(l));
        if (eventIdx !== -1) {
          const nameLines = lines.slice(eventIdx + 1).filter(l => /^[가-힣]{2,4}$/.test(l.trim()));
          if (nameLines.length >= 1) result.playerName = nameLines[0].trim();
          if (nameLines.length >= 2) result.partnerName = nameLines[1].trim();
        }
      }
    }

    // 지역 감지
    const regions = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
    for (const region of regions) {
      if (text.includes(region)) { result.region = region; break; }
    }

    // 대회 범위 감지 (전국대회 vs 지역대회)
    const compName = result.competitionName || '';
    const localPatterns = /구협회|시협회|도협회|군협회|구체육회|시체육회|구청장|시장배|군수배|구민|시민|읍면동/;
    if (compName.includes('전국') || text.includes('전국')) {
      result.competitionScope = 'national';
    } else if (
      result.region ||
      regions.some(r => compName.includes(r) || text.includes(r)) ||
      localPatterns.test(compName) ||
      localPatterns.test(text)
    ) {
      result.competitionScope = 'local';
    } else {
      result.competitionScope = null;
    }

    // 신뢰도 계산
    const parsedCount = [result.competitionName, result.eventCode, result.gradeCode, result.ageGroup, result.rankNo, result.playerName, result.competitionDate, result.region]
      .filter(v => v !== null && v !== undefined).length;
    result.confidence = Math.min(40 + parsedCount * 7, 88);

    return result;
  }
}
