import { Injectable } from '@nestjs/common';
import { IOcrService, OcrExtractedData } from './ocr.interface';

@Injectable()
export class MockOcrService implements IOcrService {
  async extract(imagePath: string): Promise<OcrExtractedData> {
    // Mock: 실제 OCR 없이 샘플 데이터 반환
    await new Promise(resolve => setTimeout(resolve, 500)); // 처리 시뮬레이션

    const mockData: OcrExtractedData = {
      platform: '위꾹',
      competitionName: '2026 서울 배드민턴 동호인 대회',
      eventCode: 'MD',
      gradeCode: 'C',
      ageGroup: 40,
      rankNo: 1,
      playerName: '홍길동',
      partnerName: '김철수',
      competitionDate: '2026-03-01',
      region: '서울',
      competitionScope: 'local',
      rawText: '[MOCK OCR OUTPUT] 2026 서울 배드민턴 동호인 대회 남자복식 C조 40대 1위 홍길동/김철수',
      confidence: 85,
      tamperSuspected: false,
      imageCropped: false,
    };

    return mockData;
  }
}
