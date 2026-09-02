import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { BaseLlmExtractor } from './llm/base-llm-extractor';

/**
 * GPUStack / OpenAI-compatible extractor (llama.cpp, Qwen, Phi-4, etc.).
 * Shares all prompts and orchestration with BaseLlmExtractor; only implements
 * the raw HTTP call to the /chat/completions endpoint.
 */
@Injectable()
export class Phi4ExtractorAdapter extends BaseLlmExtractor {
  protected readonly logger = new Logger(Phi4ExtractorAdapter.name);
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    super();
    this.baseUrl = this.config.get('LLM_BASE_URL', 'http://localhost/v1');
    this.model = this.config.get('LLM_MODEL', 'phi4-mini');
    this.apiKey = this.config.get('LLM_API_KEY', '');
  }

  protected async invokeModel(prompt: string): Promise<string> {
    const { data } = await axios.post(
      `${this.baseUrl}/chat/completions`,
      {
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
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

    return data.choices?.[0]?.message?.content || '{}';
  }
}
