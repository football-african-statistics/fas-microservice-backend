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
    // Split extraction into 4 focused calls to avoid context truncation and data loss.
    // Caps and achievements are separated because CVs can have 20+ caps.
    const [profile, history, caps, achievements] = await Promise.allSettled([
      this.extractPlayerProfile(markdownText),
      this.extractPlayerHistory(markdownText),
      this.extractPlayerCaps(markdownText),
      this.extractPlayerAchievements(markdownText),
    ]);

    const data = {
      ...(profile.status === 'fulfilled' ? profile.value : {}),
      ...(history.status === 'fulfilled' ? history.value : {}),
      ...(caps.status === 'fulfilled' ? caps.value : {}),
      ...(achievements.status === 'fulfilled' ? achievements.value : {}),
    };

    return { data };
  }

  private async extractPlayerProfile(text: string): Promise<Record<string, any>> {
    const prompt = `You are a football data extraction assistant specializing in African football. Extract ONLY the player's basic profile from this document. Return ONLY valid JSON.

Fields:
- firstName (string — the given/personal name, NOT the surname)
- lastName (string — the family/surname)
- dateOfBirth (ISO date YYYY-MM-DD or null)
- nationality (3-letter ISO code: TGO, SEN, CMR, NGA, GHA, CIV, MLI, GUI, BFA, COD, COG, BEN, etc.)
- position (GOALKEEPER|DEFENDER|MIDFIELDER|FORWARD — map "Défenseur central/Latéral" to DEFENDER, "Milieu" to MIDFIELDER, "Attaquant/Striker" to FORWARD)
- shirtNumber (number or null)
- heightCm (number — convert from meters: 1.78m = 178)
- weightKg (number or null)
- preferredFoot (LEFT|RIGHT|AMBIDEXTROUS — "Pied droit" = RIGHT, "Pied gauche" = LEFT)
- currentClub (string — the most recent club in career history or "present club")
- placeOfBirth (string or null)
- languages (array of strings)
- email (string or null)

RULES:
- In "HOLETE Koffi Benjamin": HOLETE is the SURNAME (lastName), "Koffi Benjamin" is the FIRSTNAME (firstName)
- The ALL-CAPS word in the name header is ALWAYS the surname/family name
- "Nationalité : Togolaise" → "TGO", "Camerounaise" → "CMR", "Sénégalaise" → "SEN", "Nigériane" → "NGA"
- If no explicit "current club" label, the last/most recent club in career history is the current one

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  private async extractPlayerHistory(text: string): Promise<Record<string, any>> {
    const prompt = `Extract the player's club career history (transfers) from this football CV. Return ONLY valid JSON.

Fields:
- transfers: array of { clubName (string), startYear (number), endYear (number or null), division (string or null), country (3-letter ISO code) }

RULES:
- List EVERY club mentioned in "PARCOURS SPORTIFS" or career section in chronological order
- Only include CLUB teams (not national team selections — those go separately)
- "ASCK du Togo (Championnat D1 du Togo)" → { clubName: "ASCK", startYear: 2020, endYear: 2022, division: "D1", country: "TGO" }
- "Tambo FC de Datcha (D2)" → { clubName: "Tambo FC de Datcha", startYear: 2019, endYear: 2020, division: "D2", country: "TGO" }
- If the player stayed at the same club across multiple seasons, merge into one entry with the full date range
- endYear null means current/ongoing

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  private async extractPlayerCaps(text: string): Promise<Record<string, any>> {
    const prompt = `Extract ONLY the player's NATIONAL TEAM appearances (international caps) from this football CV. Return ONLY valid JSON.

Field:
- internationalCaps: array of { date (string), team (string), competition (string), opponent (string or null) }

WHAT COUNTS AS AN INTERNATIONAL CAP (include ONLY these):
- Matches or call-ups with a NATIONAL TEAM / SELECTION: "Sélection Nationale", "Equipe Nationale A", "Equipe Nationale A'", "Sélection Nationale U23/U20/U17".
- Examples: "TOGO Vs BENIN", "NIGER Vs TOGO", "TOGO Vs LIBYE", "Eliminatoires CAN", "Qualifications CDM FIFA 2026", "Eliminatoires CHAN".

WHAT TO EXCLUDE (do NOT put these in internationalCaps):
- Club career lines like "2019-2020 : Tambo FC de Datcha (D2)" or "2020-2022 : ASCK du Togo" — these are CLUB history, NOT caps.
- Club competition matches like "ASCK Vs ASFAN", "ASEC MIMOSAS Vs ASCK", "ASCK Vs RS BERKANE" (Coupe CAF with a CLUB) — these are CLUB matches, NOT international caps. If BOTH sides are clubs, EXCLUDE the row.

PARSE THE "A Vs B" PATTERN:
Each match line has the form "<sideA> Vs <sideB>". The player is from the national team of his country (infer from nationality/context — e.g. a Togolese player's national team is TOGO).
- team = the player's national side (the one that is TOGO / the selection). If the line is "NIGER Vs TOGO", team = "TOGO" (NOT "NIGER").
- opponent = the OTHER side (the rival). In "TOGO Vs BENIN" → opponent = "BENIN". In "NIGER Vs TOGO" → opponent = "NIGER".
- ALWAYS fill opponent when the "Vs" pattern is present. Never leave opponent null if a rival is named.
- team must be the player's national selection, NEVER the rival.

TEAM LEVEL: "Equipe Nationale A/A'" or "Sélection Nationale" → "TOGO". "U23" → "TOGO U23", "U20" → "TOGO U20", "U17" → "TOGO U17". (Replace TOGO with the player's actual country.)

DATE PARSING — French months:
Janvier=01, Février=02, Mars=03, Avril=04, Mai=05, Juin=06, Juillet=07, Août=08, Septembre/Sept=09, Octobre=10, Novembre=11, Décembre=12
- "5 Juin 2024" → "2024-06-05" (YEAR-MONTH-DAY, EXACT year/month from text)
- "9/09/2025" → "2025-09-09" (input is DAY/MONTH/YEAR)
- "18/08/2024" → "2024-08-18"
- Only a year "2022" → "2022"; year range "2021-2022" → "2021"
CRITICAL: Copy the year EXACTLY. Do NOT change 2024→2022 or 2025→2024.

Extract EVERY national-team row. Skip club rows entirely.

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  private async extractPlayerAchievements(text: string): Promise<Record<string, any>> {
    const prompt = `Extract the player's achievements/honors (PALMARÈS) from this football CV. Return ONLY valid JSON.

Field:
- achievements: array of { title (string), year (number), club (string or null) }

RULES:
- "2025 : Sacré Champion de la D1 LONATO (ASCK)" → { title: "Champion D1 LONATO", year: 2025, club: "ASCK" }
- "Vainqueur de la Coupe du 27 Avril avec ASCK" → { title: "Vainqueur Coupe du 27 Avril", year: 2022, club: "ASCK" }
- "2fois Vice Champion du Togo avec ASCK" → { title: "Vice Champion du Togo", year: 2020, club: "ASCK" }
- Copy the year EXACTLY as written. Extract EVERY achievement listed in the PALMARÈS section.

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  async extractSquadListData(markdownText: string): Promise<ExtractionResult> {
    const prompt = `Extract squad/lineup information from this document. Return ONLY valid JSON (no explanation).

Fields:
- teamName (string or "Unknown")
- coach (string or null)
- players: array of { shirtNumber (int), name (string), role (T|R — T=starter, R=substitute) }

Rules:
- Include ALL players (starters and substitutes)
- Keep names exactly as written in the document
- shirtNumber must be integer
- If document has two teams, return an object with homeTeam and awayTeam each having their own players array

Document:
${markdownText}

JSON:`;

    const data = await this.callLlm(prompt);
    return { data };
  }

  async extractMatchSheetData(markdownText: string): Promise<ExtractionResult> {
    // Match sheets are too large for a single LLM call — model stops early.
    // Split into 3 sequential calls: metadata, lineups, events.
    const metadata = await this.extractMatchMetadata(markdownText);
    const lineups = await this.extractMatchLineups(markdownText);
    const events = await this.extractMatchEvents(markdownText);

    return { data: { ...metadata, ...lineups, ...events } };
  }

  private async extractMatchMetadata(text: string): Promise<Record<string, any>> {
    const prompt = `Extract match metadata from this football referee report. Return ONLY valid JSON (no explanation).

Fields:
- homeTeam (string)
- awayTeam (string)
- matchDate (ISO date YYYY-MM-DD or null)
- venue (string or null)
- competition (string or null)
- matchNumber (number or null)
- referee (string or null)
- assistantReferee1 (string or null)
- assistantReferee2 (string or null)
- fourthOfficial (string or null)
- matchCommissioner (string or null)
- homeScore (number or null)
- awayScore (number or null)
- homeCoach (string or null)
- awayCoach (string or null)

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  private async extractMatchLineups(text: string): Promise<Record<string, any>> {
    const prompt = `Extract ONLY the player lineups (starters and substitutes) from this football match sheet. Return ONLY valid JSON (no explanation).

Fields:
- homeLineup: array of { shirtNumber (int), name (string), role (T|R|GK|C — T=starter, R=substitute, GK=goalkeeper, C=captain) }
- awayLineup: array of { shirtNumber (int), name (string), role (T|R|GK|C) }

Rules:
- Include ALL players listed (starters T and substitutes R)
- Keep names exactly as written in the document
- If a player is marked GK (goalkeeper) or C (captain), include that in role

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
  }

  private async extractMatchEvents(text: string): Promise<Record<string, any>> {
    const prompt = `Extract ONLY match events from this football referee report. Return ONLY valid JSON (no explanation).

Fields:
- goals: array of { minute (int), playerName (string), team (HOME|AWAY), type (GOAL|OWN_GOAL|PENALTY) }
- yellowCards: array of { minute (int), playerName (string), team (HOME|AWAY) }
- redCards: array of { minute (int), playerName (string), team (HOME|AWAY) }
- substitutions: array of { minute (int), playerIn (string), playerOut (string), team (HOME|AWAY) }

CRITICAL RULES:
- ONLY extract events that have an explicit minute number listed in the document
- If a section shows "—" or is empty, return an EMPTY array []
- Do NOT invent or guess events — if no goals/cards/substitutions are explicitly listed with minutes, return empty arrays
- A pre-match report (no score, no events listed) should return ALL empty arrays
- Substitutes listed in the lineup are NOT substitution events — only extract actual substitutions with a minute

Document:
${text}

JSON:`;
    return this.callLlm(prompt);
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
    // Clean the document text portion to reduce token usage
    const cleanedPrompt = this.cleanMarkdownForLlm(prompt);
    this.logger.log(`Prompt tokens estimate: ~${Math.round(cleanedPrompt.length / 4)}`);

    // Save cleaned prompt to debug file
    this.saveDebugPrompt(cleanedPrompt);

    try {
      const { data } = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [{ role: 'user', content: cleanedPrompt }],
          temperature: 0.1,
          max_tokens: 8192,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.apiKey}`,
          },
          timeout: 900000,
        },
      );

      const content = data.choices?.[0]?.message?.content || '{}';
      this.logger.log(`LLM response (first 500 chars): ${content.substring(0, 500)}`);

      // Parse JSON from response (handle markdown code blocks)
      const jsonStr = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      try {
        return JSON.parse(jsonStr);
      } catch {
        // Attempt to repair truncated JSON (close open brackets/braces)
        const repaired = this.repairJson(jsonStr);
        if (repaired) {
          this.logger.warn('JSON was truncated — repaired successfully');
          return repaired;
        }
        throw new Error(`Invalid JSON from LLM: ${jsonStr.substring(0, 200)}...`);
      }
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

  /**
   * Attempt to repair truncated JSON by closing open brackets and braces.
   */
  private repairJson(str: string): Record<string, any> | null {
    try {
      // Remove trailing incomplete values
      let fixed = str
        .replace(/,\s*"[^"]*"\s*:\s*"[^"]*$/, '') // "key": "incomplete_string
        .replace(/,\s*"[^"]*"\s*:\s*\d*$/, '') // "key": 123 (incomplete number)
        .replace(/,\s*"[^"]*"\s*:\s*$/, '') // "key":
        .replace(/,\s*"[^"]*$/, '') // "incomplete_key
        .replace(/,\s*\{\s*"[^"]*"\s*:\s*"[^"]*$/, '') // trailing incomplete object { "key": "val
        .replace(/,\s*\{\s*"[^"]*$/, '') // trailing incomplete object { "incomp
        .replace(/,\s*$/, '') // trailing comma
        .trim();

      // Count unclosed brackets/braces and close them
      const opens = { '{': 0, '[': 0 };
      for (const ch of fixed) {
        if (ch === '{') opens['{']++;
        if (ch === '}') opens['{']--;
        if (ch === '[') opens['[']++;
        if (ch === ']') opens['[']--;
      }

      for (let i = 0; i < opens['{']; i++) fixed += '}';
      for (let i = 0; i < opens['[']; i++) fixed += ']';

      return JSON.parse(fixed);
    } catch {
      // Second attempt: more aggressive truncation
      try {
        let aggressive = str;
        // Find the last valid comma-separated complete value
        const lastCompleteComma = aggressive.lastIndexOf('},');
        const lastCompleteArrayComma = aggressive.lastIndexOf('],');
        const cutPoint = Math.max(lastCompleteComma, lastCompleteArrayComma);

        if (cutPoint > 0) {
          aggressive = aggressive.substring(0, cutPoint + 1);
          // Close remaining brackets
          const opens2 = { '{': 0, '[': 0 };
          for (const ch of aggressive) {
            if (ch === '{') opens2['{']++;
            if (ch === '}') opens2['{']--;
            if (ch === '[') opens2['[']++;
            if (ch === ']') opens2['[']--;
          }
          for (let i = 0; i < opens2['{']; i++) aggressive += '}';
          for (let i = 0; i < opens2['[']; i++) aggressive += ']';

          return JSON.parse(aggressive);
        }
      } catch {
        /* fall through */
      }

      return null;
    }
  }

  /**
   * Clean markdown to reduce token count before sending to LLM.
   * Removes image references, HTML details blocks, converts HTML tables to plain text.
   */
  private cleanMarkdownForLlm(text: string): string {
    return (
      text
        // Convert HTML tables to simple text (td → tab-separated, tr → newlines)
        .replace(/<table>[\s\S]*?<\/table>/g, (table) => {
          return table
            .replace(/<tr>/g, '')
            .replace(/<\/tr>/g, '\n')
            .replace(/<td[^>]*>/g, '')
            .replace(/<\/td>/g, ' | ')
            .replace(/<[^>]+>/g, '') // remove remaining HTML tags
            .replace(/\|\s*\n/g, '\n') // remove trailing pipes before newlines
            .trim();
        })
        // Remove any remaining HTML tags
        .replace(/<[^>]+>/g, '')
        // Remove markdown image references
        .replace(/!\[.*?\]\(.*?\)\n*/g, '')
        // Remove <details>...</details> blocks (image descriptions from VLM)
        .replace(/<details>[\s\S]*?<\/details>\n*/g, '')
        // Remove horizontal rules
        .replace(/^---+\s*$/gm, '')
        // Remove LaTeX/math expressions like ${\mathrm{N}}^{*}$
        .replace(/\$[^$]*\$/g, '')
        // Collapse multiple blank lines into one
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    );
  }

  private saveDebugPrompt(prompt: string): void {
    try {
      const debugDir = process.env.OCR_DEBUG_DIR;
      if (!debugDir) return;

      const fs = require('fs');
      const path = require('path');
      fs.mkdirSync(debugDir, { recursive: true });
      const filename = `prompt_${Date.now()}.txt`;
      fs.writeFileSync(path.join(debugDir, filename), prompt, 'utf-8');
      this.logger.debug(`Prompt saved: ${path.join(debugDir, filename)}`);
    } catch {
      // silently ignore debug file errors
    }
  }
}
