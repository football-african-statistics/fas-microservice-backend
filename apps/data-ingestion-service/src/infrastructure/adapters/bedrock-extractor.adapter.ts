import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type Message,
} from '@aws-sdk/client-bedrock-runtime';
import { LlmExtractor, ExtractionResult } from '@domain/ports/llm-extractor.interface';

@Injectable()
export class BedrockExtractorAdapter implements LlmExtractor {
  private readonly logger = new Logger(BedrockExtractorAdapter.name);
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(private readonly config: ConfigService) {
    const region = this.config.get('BEDROCK_REGION', 'us-east-1');
    this.modelId = this.config.get('BEDROCK_MODEL_ID', 'anthropic.claude-3-haiku-20240307-v1:0');

    const accessKeyId = this.config.get<string>('BEDROCK_ACCESS_KEY_ID');
    const secretAccessKey = this.config.get<string>('BEDROCK_SECRET_ACCESS_KEY');

    const clientConfig: ConstructorParameters<typeof BedrockRuntimeClient>[0] = { region };

    if (accessKeyId && secretAccessKey) {
      clientConfig.credentials = { accessKeyId, secretAccessKey };
    }

    this.client = new BedrockRuntimeClient(clientConfig);
    this.logger.log(`Bedrock extractor initialized — model: ${this.modelId}, region: ${region}`);
  }

  async extractPlayerData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `You are a football data extraction assistant specializing in African football. Extract player information from the following document and return ONLY valid JSON (no explanation, no markdown fences).

Return a JSON object with these fields:
- firstName (string, required — the given/personal name)
- lastName (string, required — the family/surname)
- dateOfBirth (ISO date YYYY-MM-DD, or null if unknown)
- nationality (3-letter ISO country code: SEN, CMR, NGA, GHA, CIV, MLI, GUI, BFA, etc.)
- position (one of: GOALKEEPER, DEFENDER, MIDFIELDER, FORWARD — map ATTACK/STRIKER to FORWARD, map WINGER to MIDFIELDER)
- shirtNumber (number or null)
- heightCm (number or null — convert from meters if given, e.g. 1.67m = 167)
- weightKg (number or null)
- preferredFoot (one of: LEFT, RIGHT, AMBIDEXTROUS — look for "dominant foot" or "preferred foot" field)
- currentClub (string or null — look for "present club" or "current club" label)
- previousClubs (array of { name, startYear, endYear } or empty array — include ALL clubs listed, the most recent previous club is NOT the current club)
- placeOfBirth (string or null)
- languages (array of strings or empty array)
- achievements (array of { title, year } or empty array)

IMPORTANT RULES for African player CVs:
- Name format is typically: SURNAME FIRSTNAME (e.g. "NWOSU DELIGHT ISAAC" → lastName: "Nwosu", firstName: "Delight Isaac")
- The first word in all-caps name headers is usually the SURNAME/family name
- "Present Club" or "Current Club" is DIFFERENT from the list of "Previous Clubs" — do not confuse them
- List ALL previous clubs found in the document, in chronological order
- If height is in meters (e.g. 1.67M), convert to centimeters (167)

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
      const messages: Message[] = [{ role: 'user', content: [{ text: prompt }] }];

      const command = new ConverseCommand({
        modelId: this.modelId,
        messages,
        inferenceConfig: {
          maxTokens: 4096,
          temperature: 0.1,
        },
      });

      const response = await this.client.send(command);
      const content = response.output?.message?.content?.[0]?.text || '{}';

      this.logger.log(`Bedrock response (first 500 chars): ${content.substring(0, 500)}`);

      // Parse JSON from response (handle markdown code blocks)
      const jsonStr = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      return JSON.parse(jsonStr);
    } catch (error: any) {
      this.logger.error(`Bedrock extraction failed: ${error.message}`);
      this.logger.error(`Model: ${this.modelId}`);
      return {};
    }
  }
}
