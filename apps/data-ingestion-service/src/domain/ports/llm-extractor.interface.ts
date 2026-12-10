export interface ExtractionResult {
  data: Record<string, any>;
  confidence?: number;
}

export interface LlmExtractor {
  extractPlayerData(markdownText: string): Promise<ExtractionResult>;
  extractSquadListData(markdownText: string): Promise<ExtractionResult>;
  extractMatchSheetData(markdownText: string): Promise<ExtractionResult>;
  extractTransferData(markdownText: string): Promise<ExtractionResult>;
  extractCoachData(markdownText: string): Promise<ExtractionResult>;
  extractRefereeData(markdownText: string): Promise<ExtractionResult>;
  extractRefereeAppointmentsData(markdownText: string): Promise<ExtractionResult>;
  extractRefereeListData(markdownText: string): Promise<ExtractionResult>;
  extractRefereeEvaluationData(markdownText: string): Promise<ExtractionResult>;
  extractAcademyData(markdownText: string): Promise<ExtractionResult>;
  extractUnclassifiedData(markdownText: string): Promise<ExtractionResult>;
}

export const LLM_EXTRACTOR = 'LLM_EXTRACTOR';
