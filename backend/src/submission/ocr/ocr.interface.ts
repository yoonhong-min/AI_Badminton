export interface OcrExtractedData {
  platform: string | null;
  competitionName: string | null;
  eventCode: string | null;
  gradeCode: string | null;
  ageGroup: number | null;
  rankNo: number | null;
  playerName: string | null;
  partnerName: string | null;
  competitionDate: string | null;
  region: string | null;
  competitionScope: 'local' | 'national' | null;
  rawText: string;
  confidence: number;
  tamperSuspected: boolean;
  imageCropped: boolean;
}

export interface IOcrService {
  extract(imagePath: string, platformHint?: string, playerNameHint?: string): Promise<OcrExtractedData>;
}
