import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import * as fs from 'fs';
import * as path from 'path';
import { IOcrService, OcrExtractedData } from './ocr.interface';

@Injectable()
export class ClaudeOcrService implements IOcrService {
  private readonly logger = new Logger(ClaudeOcrService.name);
  private readonly client: Anthropic;

  constructor(private config: ConfigService) {
    this.client = new Anthropic({
      apiKey: this.config.get('ANTHROPIC_API_KEY'),
    });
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
      const ext = path.extname(imagePath).toLowerCase();
      const mediaType = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

      const platformHintText = platformHint
        ? `\n※ 사용자가 플랫폼을 "${platformHint}"로 지정했습니다. OCR로 확인되면 해당 값을 사용하고, 이미지에서 다른 플랫폼이 명확히 확인되면 그것을 우선합니다.`
        : '';

      const prompt = `당신은 한국 배드민턴 대회 결과 이미지를 분석하는 전문가입니다.
이미지에서 아래 정보를 추출하여 반드시 JSON 형식으로만 응답해주세요. 다른 설명 없이 JSON만 반환하세요.${platformHintText}

## 플랫폼 식별 가이드
- 위꾹: 상단에 "위꾹" 로고 또는 "lkklik" 텍스트. 선수명이 "이름/이름" 슬래시 형식으로 표시.
- 스포넷: 하단 탭에 "홈/대회/우리동네리그/기록찾기/마이페이지". 종목-연령-급수가 "혼복-30-D" 대시 형식.
- 배프: 매치 결과 화면에 "YYYY.MM.DD, 종목 연령 급수" 형식(예: "2025.10.25, 남복 20 A").
        트로피 아이콘이 금색(1위)/은색(2위)/동색(3위)으로 표시되거나 "미입상" 텍스트.
        선수 이름이 "이름1 이름2" 한 줄에 나란히 표시되며 여러 번 반복 등장.
        앱 상단에 "배프", "WSKILLTON", 또는 "YYYY SPRING/SUMMER/FALL/WINTER ... OPEN" 형태의 대회명.

## 추출할 정보
- platform: 대회 플랫폼 (위꾹/스포넷/배프/딱플/오마이민턴/페이스콕 중 하나, 모르면 null)
- competitionName: 대회명 (없으면 null)
- eventCode: 종목 코드 (MS=남자단식, WS=여자단식, MD=남자복식, WD=여자복식, XD=혼합복식, 없으면 null)
- gradeCode: 급수 (S/A/B/C/D/E/F, 없으면 null)
- ageGroup: 연령대 숫자 (20/30/40/50 등, 없으면 null). "남복 20 A"이면 20, "남복 2030 A"이면 20.
- rankNo: 순위 숫자. 배프 트로피: 금색=1, 은색=2, 동색=3, 미입상=0. 없으면 null.
- playerName: 제출자(이미지에서 반복 등장하거나 강조된) 선수 이름 (없으면 null)
- partnerName: 복식 파트너 이름 (없으면 null)
- competitionDate: 대회 날짜 YYYY-MM-DD (없으면 null)
- region: 지역 (없으면 null)
- competitionScope: "local"=지역대회, "national"=전국대회, null=불명
  * 대회명에 "전국" → national
  * "구협회/시협회/도협회/구체육회/구청장/시장배" 등 → local
  * 전국+지역명 동시 포함 시 national 우선
- confidence: 추출 신뢰도 0~100
- tamperSuspected: 이미지 조작 의심 여부 (true/false)
- imageCropped: 핵심 정보가 잘려서 누락된 경우 true (true/false)
- rawText: 이미지에서 읽은 텍스트 전체

반드시 아래 JSON 형식으로만 응답:
{
  "platform": "...",
  "competitionName": "...",
  "eventCode": "...",
  "gradeCode": "...",
  "ageGroup": 40,
  "rankNo": 1,
  "playerName": "...",
  "partnerName": "...",
  "competitionDate": "...",
  "region": "...",
  "competitionScope": "local",
  "confidence": 85,
  "tamperSuspected": false,
  "imageCropped": false,
  "rawText": "..."
}`;

      const response = await this.client.messages.create({
        model: 'claude-opus-4-6',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mediaType,
                  data: base64Image,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Claude 응답이 텍스트가 아닙니다.');
      }

      this.logger.log(`Claude 응답 원문: ${content.text}`);
      const jsonText = content.text.trim().replace(/^```json\n?/, '').replace(/\n?```$/, '');
      const parsed = JSON.parse(jsonText);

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
        rawText: parsed.rawText ?? '',
        confidence: parsed.confidence ?? 50,
        tamperSuspected: parsed.tamperSuspected ?? false,
        imageCropped: parsed.imageCropped ?? false,
      };
    } catch (error) {
      this.logger.error(`Claude OCR 추출 실패: ${error.message}`, error.stack);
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
}
