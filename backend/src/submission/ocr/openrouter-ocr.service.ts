import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';
import { IOcrService, OcrExtractedData } from './ocr.interface';

@Injectable()
export class OpenRouterOcrService implements IOcrService {
  private readonly logger = new Logger(OpenRouterOcrService.name);
  private readonly client: OpenAI;

  constructor(private config: ConfigService) {
    this.client = new OpenAI({
      baseURL: 'https://api.groq.com/openai/v1',
      apiKey: this.config.get('GROQ_API_KEY'),
    });
  }

  async extract(imagePath: string, platformHint?: string, playerNameHint?: string): Promise<OcrExtractedData> {
    try {
      const absolutePath = path.resolve(process.cwd(), imagePath.replace(/^\//, ''));
      this.logger.log(`OCR 시작 - 파일 경로: ${absolutePath}`);

      if (!fs.existsSync(absolutePath)) {
        throw new Error(`파일을 찾을 수 없습니다: ${absolutePath}`);
      }

      const imageBuffer = fs.readFileSync(absolutePath);
      const base64Image = imageBuffer.toString('base64');
      const ext = path.extname(imagePath).toLowerCase();
      const mimeType = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

      // STEP 1: Vision 모델로 이미지에서 텍스트 추출
      const rawText = await this.extractRawText(base64Image, mimeType);
      this.logger.log(`STEP1 rawText: ${rawText}`);

      // STEP 2: 70B 텍스트 모델로 구조화
      const result = await this.parseStructured(rawText, platformHint, playerNameHint);
      this.logger.log(`STEP2 결과: ${JSON.stringify(result)}`);

      return { ...result, rawText };
    } catch (error) {
      this.logger.error(`OCR 추출 실패: ${error.message}`, error.stack);
      return {
        platform: null, competitionName: null, eventCode: null, gradeCode: null,
        ageGroup: null, rankNo: null, playerName: null, partnerName: null,
        competitionDate: null, region: null, competitionScope: null,
        rawText: '', confidence: 0, tamperSuspected: false, imageCropped: false,
      };
    }
  }

  private async extractRawText(base64Image: string, mimeType: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64Image}` } },
            {
              type: 'text',
              text: `이 배드민턴 대회 앱 화면에서 모든 텍스트를 읽어주세요.

규칙:
1. 날짜, 대회명, 종목/연령/급수, 점수, 이름을 순서대로 출력
2. 아이콘 구분 (반드시 정확히 구분):
   - 컵 모양 트로피: [금색 트로피] / [은색 트로피] / [동색 트로피]
   - 원형 메달(금/은/동): [금메달] / [은메달] / [동메달]
   - 순위 숫자가 명시된 경우: "1위" / "2위" / "3위" 등 그대로 출력
3. 복식 경기에서 4명의 이름이 나오면 반드시 팀을 구분해서 출력:
   형식: "팀A: 이름1 이름2 vs 팀B: 이름3 이름4"
4. 추가 설명 없이 텍스트만 출력`,
            },
          ],
        },
      ],
      temperature: 0,
      max_tokens: 2048,
    });
    return response.choices[0].message.content?.trim() ?? '';
  }

  private async parseStructured(rawText: string, platformHint?: string, playerNameHint?: string): Promise<Omit<OcrExtractedData, 'rawText'>> {
    const platformHintText = platformHint ? `\n※ 사용자가 플랫폼을 "${platformHint}"로 지정했습니다.` : '';
    const playerNameHintText = playerNameHint ? `\n※ 제출자 이름: "${playerNameHint}" — 이 이름이 포함된 항목 기준으로 추출하세요.` : '';

    const prompt = `아래는 한국 배드민턴 대회 결과 앱 화면에서 추출한 텍스트입니다.
이 텍스트를 분석하여 JSON으로 구조화하세요.${platformHintText}${playerNameHintText}

--- 추출된 텍스트 ---
${rawText}
--- 끝 ---

## 플랫폼 판별 (최우선 적용)

아래 시각적 특징으로 플랫폼을 먼저 결정하고, 그에 맞는 파싱 규칙을 적용하세요.

| 특징 | 플랫폼 |
|------|--------|
| [금메달] / [은메달] / [동메달] 원형 메달 아이콘 | **페이스콕** |
| [금색 트로피] / [은색 트로피] / [동색 트로피] 컵 모양 트로피 + "YYYY.MM.DD, 종목 연령 급수" 헤더 | **배프** |
| 순위 숫자(1위 2위 3위)가 명시되거나 "이름1/이름2" 슬래시 형식 | **위꾹** |
| "종목-연령-급수" 대시 형식 | **스포넷** |

## 플랫폼별 파싱 규칙

**페이스콕**:
- [금메달]=1위, [은메달]=2위, [동메달]=3위, 메달 없음=0(미입상)
- 표 형식인 경우 "구분/1위/2위/3위" 컬럼 기준: 제출자가 속한 컬럼이 순위
- 여러 종목/급수가 한 화면에 있을 때: 제출자 이름이 있는 행 기준으로 추출
- 종목·연령·급수는 각 행의 레이블 텍스트에서 추출

**배프(IBF)**:
- 헤더 라인 "YYYY.MM.DD, 종목 연령 급수" 에서 날짜·종목·연령·급수 추출
  - 예: "2025.10.25, 남복 20 A" → date=2025-10-25, MD, ageGroup=20, gradeCode=A
  - "남복 2030 A"처럼 연령이 두 자리면 앞 두 자리만: ageGroup=20
- [금색 트로피]=1위, [은색 트로피]=2위, [동색 트로피]=3위, 없음=0(미입상)
- 여러 항목 나열 시: 제출자 이름이 있는 항목 기준

**위꾹**:
- "이름1/이름2" 슬래시 형식. 종목·급수·연령 텍스트에서 추출
- 순위 숫자가 명시됨 (1위, 2위, 3위)

**스포넷**: "종목-연령-급수" 대시 형식 (예: "혼복-30-D" → XD, 30, D)

## 파트너 식별 (복식 공통)
- "팀A: 이름1 이름2 vs 팀B: 이름3 이름4" 형식이면 제출자와 같은 팀의 나머지 1명이 파트너
- 형식 없이 나열된 경우: 제출자와 같은 그룹/메달에 함께 등장하는 이름이 파트너
- partnerName은 반드시 **한글 이름 1개만** (쉼표로 여러 명 나열 절대 금지)

## 종목 코드 변환
남자단식/남단→MS, 여자단식/여단→WS, 남자복식/남복→MD, 여자복식/여복→WD, 혼합복식/혼복→XD

## 급수 코드 변환 (한글 표기 포함)
- 자강 → S
- 준자강 → SA
- A, B, C, D → 그대로
- 초심 → E
- 왕초심 → F
- "남복 20 A" 처럼 헤더에 붙어있는 경우도 동일하게 변환

## 출력 (JSON만, 다른 텍스트 금지)
{
  "platform": "배프 또는 위꾹 또는 스포넷 또는 페이스콕 또는 null",
  "competitionName": "대회명 전체 또는 null",
  "eventCode": "MS/WS/MD/WD/XD 또는 null",
  "gradeCode": "S/SA/A/B/C/D/E/F 또는 null",
  "ageGroup": 숫자 또는 null,
  "rankNo": 숫자(미입상=0) 또는 null,
  "playerName": "이름 또는 null",
  "partnerName": "파트너 이름 또는 null",
  "competitionDate": "YYYY-MM-DD 또는 null",
  "region": "지역 또는 null",
  "competitionScope": "national 또는 local",
  "confidence": 0~100,
  "tamperSuspected": false,
  "imageCropped": false
}`;

    const response = await this.client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      max_tokens: 1024,
    });

    const raw = response.choices[0].message.content?.trim() ?? '';
    const jsonMatch = raw.match(/```json\s*([\s\S]*?)```/) || raw.match(/(\{[\s\S]*\})/);
    const text = jsonMatch ? jsonMatch[1].trim() : raw;
    const parsed = JSON.parse(text);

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
      confidence: parsed.confidence ?? 50,
      tamperSuspected: parsed.tamperSuspected ?? false,
      imageCropped: parsed.imageCropped ?? false,
    };
  }
}
