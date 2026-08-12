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
    const prompt = `You are an expert football data extraction assistant. Extract ALL player information from the following document text and return ONLY a valid JSON object (no explanation, no markdown fences).

Return a JSON object with these fields:
- fullName (string or null, e.g. "NWOSU DELIGHT ISAAC")
- firstName (string, given names, e.g. "DELIGHT ISAAC")
- lastName (string, surname/family name, e.g. "NWOSU")
- dateOfBirth (ISO date YYYY-MM-DD or null, e.g. "2006-02-09")
- nationality (3-letter ISO country code: SEN, CMR, NGA, GHA, CIV, MLI, GUI, BFA, etc.)
- position (one of: GOALKEEPER, DEFENDER, MIDFIELDER, FORWARD — map ATTACK/STRIKER/WINGER/LFW/RFW to FORWARD)
- secondaryPositions (array of strings, e.g. ["LFW", "RFW"])
- shirtNumber (number or null)
- heightCm (number in cm or null, e.g. "1.67M" -> 167)
- weightKg (number in kg or null, e.g. "65KG" -> 65)
- preferredFoot (one of: LEFT, RIGHT, AMBIDEXTROUS — default RIGHT)
- placeOfBirth (string or null, e.g. "LAGOS STATE")
- languages (array of strings, e.g. ["ENGLISH"])
- currentClub (string or null — the PRESENT/CURRENT active club)
- previousClubs (array of { name: string, startYear: number|null, endYear: number|null })
- achievements (array of { title: string, year: number|null })
- technicalAbilities (object with ratings 0-100 if present, e.g. { vision: 93, finishing: 92, heading: 91, shooting: 90 })
- physicalAttributes (object of qualities if present, e.g. { speed: "Excellent", heading: "Very Good" })

Rules:
1. Preserve full names. If 3 words exist (e.g. "NWOSU DELIGHT ISAAC"), set lastName="NWOSU" and firstName="DELIGHT ISAAC".
2. Format dateOfBirth strictly as YYYY-MM-DD.
3. Height must be an integer in centimeters (e.g. 1.67M -> 167).
4. Extract ALL previous clubs listed with their year.

If the document contains MULTIPLE players, return an array of player objects.
If it contains a single player, return a single object.

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractSquadListData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant. Extract squad/lineup information from the following text and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- teamName (string — infer from context if possible, or "Unknown")
- coach (string or null)
- startingXI: array of { shirtNumber (int), firstName (string), lastName (string), position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD) }
- substitutes: array of { shirtNumber (int), firstName (string), lastName (string), position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD) }

Rules:
- Split full names: last word = lastName, rest = firstName. If only one name, put in lastName.
- shirtNumber must be integer.
- Infer position from shirt number if not stated: #1/#16=GOALKEEPER, #2-#5/#14/#26=DEFENDER, #6/#8/#15/#18=MIDFIELDER, #7/#9-#11/#12/#20=FORWARD.

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractMatchSheetData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant. Extract match sheet information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- homeTeam (string)
- awayTeam (string)
- matchDate (ISO date YYYY-MM-DD or null)
- venue (string or null)
- referee (string or null)
- homeScore (number or null)
- awayScore (number or null)
- homeLineup: array of { shirtNumber (int), firstName, lastName, position }
- awayLineup: array of { shirtNumber (int), firstName, lastName, position }
- substitutes: array of { shirtNumber (int), firstName, lastName, team (HOME|AWAY) }
- events: array of { minute (int), eventType (GOAL|YELLOW_CARD|RED_CARD|SUBSTITUTION), playerName, team (HOME|AWAY) }
- homeCoach (string or null)
- awayCoach (string or null)

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractTransferData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant. Extract transfer information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object (or array if multiple transfers) with:
- firstName (string)
- lastName (string)
- nationality (3-letter ISO code: SEN, CMR, NGA, etc.)
- position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD or null)
- fromClub (string)
- toClub (string)
- transferDate (ISO date YYYY-MM-DD or null)
- transferType (PERMANENT|LOAN|FREE|RETURN_FROM_LOAN)
- fee (string description, e.g. "500,000 EUR" or "Free" or null)
- contractUntil (ISO date or null)

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractCoachData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant. Extract coach profile information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- firstName (string, required)
- lastName (string, required)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: SEN, CMR, NGA, GHA, CIV, etc.)
- languages (array of strings, e.g. ["French", "Wolof", "English"])
- licenseType (string: "CAF_A", "CAF_B", "CAF_C", "UEFA_PRO", "UEFA_A", "UEFA_B" or other)
- currentClub (string or null)
- contractUntil (ISO date or null)
- assistantName (string or null)
- previousClubs (array of { name, startYear, endYear, achievements } or empty array)
- tacticalStyle (string description or null)

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractRefereeData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant. Extract referee profile information and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with:
- firstName (string, required)
- lastName (string, required)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: SEN, CMR, NGA, GHA, CIV, etc.)
- city (string or null)
- badgeType (string: "NATIONAL", "REGIONAL", "FIFA", "CAF")
- isFifaBadge (boolean)
- refereeDivision (number 1-4, where 1 = top division)
- isActive (boolean, default true)
- federationName (string or null — the federation they belong to)

Document text:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  private async callLlm(prompt: string): Promise<Record<string, any>> {
    try {
      const { data } = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 4000,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          timeout: 120000,
        },
      );

      const content = data.choices?.[0]?.message?.content || '{}';
      this.logger.log(`LLM response (first 500 chars): ${content.substring(0, 500)}`);

      // Parse JSON from response (handle markdown code blocks)
      const jsonStr = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      return JSON.parse(jsonStr);
    } catch (error: any) {
      const responseData = error.response?.data;
      this.logger.error(`LLM extraction failed: ${error.message}`);
      if (responseData) {
        this.logger.error(`LLM response body: ${JSON.stringify(responseData).substring(0, 500)}`);
      }
      this.logger.error(`LLM URL: ${this.baseUrl}/chat/completions, model: ${this.model}`);
      return {};
    }
  }
}
