export interface ExtractionResult {
  data: Record<string, any>;
  confidence?: number;
}

export interface LlmExtractor {
  extractPlayerData(markdownText: string): Promise<ExtractionResult>;
  extractMatchSheetData(markdownText: string): Promise<ExtractionResult>;
}

export const LLM_EXTRACTOR = 'LLM_EXTRACTOR';
