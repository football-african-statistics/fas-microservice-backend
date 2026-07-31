import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { LlmExtractor, ExtractionResult } from '@domain/ports/llm-extractor.interface';

@Injectable()
export class Phi4ExtractorAdapter implements LlmExtractor {
  private readonly logger = new Logger(Phi4ExtractorAdapter.name);
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get('LLM_BASE_URL', 'http://localhost/v1');
    this.model = this.config.get('LLM_MODEL', 'phi4-mini');
    this.apiKey = this.config.get('LLM_API_KEY', '');
  }

  async extractPlayerData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a data extraction assistant. Extract player information from the following CV text and return ONLY valid JSON (no explanation, no markdown).

Required fields:
- firstName (string)
- lastName (string)
- dateOfBirth (ISO date: YYYY-MM-DD)
- nationality (3-letter country code, e.g. CMR, NGA, GHA)
- position (one of: GOALKEEPER, DEFENDER, MIDFIELDER, FORWARD)
- heightCm (number, nullable)
- weightKg (number, nullable)
- preferredFoot (one of: LEFT, RIGHT, AMBIDEXTROUS)
- currentClub (string, nullable)
- previousClubs (array of { name, startYear, endYear })

CV Text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractMatchSheetData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a data extraction assistant. Extract match sheet information from the following text and return ONLY valid JSON (no explanation, no markdown).

Required fields:
- homeTeam (string)
- awayTeam (string)
- matchDate (ISO date: YYYY-MM-DD)
- venue (string)
- referee (string)
- homeScore (number)
- awayScore (number)
- events (array of { minute, eventType (GOAL|YELLOW_CARD|RED_CARD|SUBSTITUTION), playerName, team })
- homeLineup (array of player names)
- awayLineup (array of player names)

Match Sheet Text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  private async callLlm(prompt: string): Promise<Record<string, any>> {
    try {
      const { data } = await axios.post(`${this.baseUrl}/chat/completions`, {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 2000,
      }, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        timeout: 120000, // 2 min for slow GPU
      });

      const content = data.choices?.[0]?.message?.content || '{}';
      this.logger.debug(`LLM response: ${content.substring(0, 200)}`);

      // Parse JSON from response (handle markdown code blocks)
      const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(jsonStr);
    } catch (error: any) {
      this.logger.error(`LLM extraction failed: ${error.message}`);
      return {};
    }
  }
}
