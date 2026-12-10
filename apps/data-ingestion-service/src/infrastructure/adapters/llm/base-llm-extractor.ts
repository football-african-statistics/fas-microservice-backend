import { Logger } from '@nestjs/common';
import { LlmExtractor, ExtractionResult } from '@domain/ports/llm-extractor.interface';
import {
  buildPlayerProfilePrompt,
  buildPlayerHistoryPrompt,
  buildPlayerCapsPrompt,
  buildPlayerAchievementsPrompt,
  buildPlayerAttributesPrompt,
  buildSquadListPrompt,
  buildMatchMetadataPrompt,
  buildMatchLineupsPrompt,
  buildMatchEventsPrompt,
  buildTransferPrompt,
  buildCoachPrompt,
  buildRefereePrompt,
  buildRefereeAppointmentsPrompt,
  buildRefereeListPrompt,
  buildRefereeEvaluationPrompt,
  buildAcademyPrompt,
  buildUnclassifiedPrompt,
} from './extraction-prompts';
import { cleanMarkdownForLlm, parseLlmJson, saveDebugPrompt } from './llm-utils';

/**
 * Base class shared by all LLM extractor adapters (GPUStack, Bedrock).
 *
 * Implements the full extraction orchestration once (prompt building, markdown
 * cleaning, splitting complex docs into focused calls, JSON parsing/repair).
 * Concrete adapters only implement `invokeModel(prompt)` — the raw model call.
 */
export abstract class BaseLlmExtractor implements LlmExtractor {
  protected abstract readonly logger: Logger;

  /** Raw model call. Receives an already-cleaned prompt, returns raw text. */
  protected abstract invokeModel(prompt: string): Promise<string>;

  // ── PLAYER_CV: profile + history + caps + achievements + attributes (parallel) ──
  async extractPlayerData(markdownText: string): Promise<ExtractionResult> {
    const [profile, history, caps, achievements, attributes] = await Promise.allSettled([
      this.run(buildPlayerProfilePrompt(markdownText)),
      this.run(buildPlayerHistoryPrompt(markdownText)),
      this.run(buildPlayerCapsPrompt(markdownText)),
      this.run(buildPlayerAchievementsPrompt(markdownText)),
      this.run(buildPlayerAttributesPrompt(markdownText)),
    ]);

    const data = {
      ...(profile.status === 'fulfilled' ? profile.value : {}),
      ...(history.status === 'fulfilled' ? history.value : {}),
      ...(caps.status === 'fulfilled' ? caps.value : {}),
      ...(achievements.status === 'fulfilled' ? achievements.value : {}),
      ...(attributes.status === 'fulfilled' ? attributes.value : {}),
    };
    return { data };
  }

  // ── SQUAD_LIST: single call ──
  async extractSquadListData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildSquadListPrompt(markdownText));
    return { data };
  }

  // ── MATCH_SHEET: metadata + lineups + events (sequential) ──
  async extractMatchSheetData(markdownText: string): Promise<ExtractionResult> {
    const metadata = await this.run(buildMatchMetadataPrompt(markdownText));
    const lineups = await this.run(buildMatchLineupsPrompt(markdownText));
    const events = await this.run(buildMatchEventsPrompt(markdownText));
    return { data: { ...metadata, ...lineups, ...events } };
  }

  async extractTransferData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildTransferPrompt(markdownText));
    return { data };
  }

  async extractCoachData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildCoachPrompt(markdownText));
    return { data };
  }

  async extractRefereeData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildRefereePrompt(markdownText));
    return { data };
  }

  // ── REFEREE_APPOINTMENT: single call (single- or multi-match appointments) ──
  async extractRefereeAppointmentsData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildRefereeAppointmentsPrompt(markdownText));
    return { data };
  }

  // ── REFEREE_LIST: single call (roster / register of officials) ──
  async extractRefereeListData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildRefereeListPrompt(markdownText));
    return { data };
  }

  // ── REFEREE_EVALUATION: single call (assessor report, per-official scores) ──
  async extractRefereeEvaluationData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildRefereeEvaluationPrompt(markdownText));
    return { data };
  }

  // ── ACADEMY: institutional profile ──
  async extractAcademyData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildAcademyPrompt(markdownText));
    return { data };
  }

  // ── UNCLASSIFIED: single generic call for images/docs of unknown type ──
  async extractUnclassifiedData(markdownText: string): Promise<ExtractionResult> {
    const data = await this.run(buildUnclassifiedPrompt(markdownText));
    return { data };
  }

  /** Clean → invoke → parse. Shared by every extraction method. */
  private async run(prompt: string): Promise<Record<string, any>> {
    const cleaned = cleanMarkdownForLlm(prompt);
    this.logger.log(`Prompt tokens estimate: ~${Math.round(cleaned.length / 4)}`);
    saveDebugPrompt(cleaned);

    try {
      const content = await this.invokeModel(cleaned);
      this.logger.log(`LLM response (first 500 chars): ${content.substring(0, 500)}`);
      return parseLlmJson(content);
    } catch (error: any) {
      this.logger.error(`LLM extraction failed: ${error.message}`);
      return {};
    }
  }
}
