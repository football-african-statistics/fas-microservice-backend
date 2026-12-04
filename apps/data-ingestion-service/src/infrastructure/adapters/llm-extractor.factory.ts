import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LLM_EXTRACTOR } from '@domain/ports/llm-extractor.interface';
import { Phi4ExtractorAdapter } from './phi4-extractor.adapter';
import { BedrockExtractorAdapter } from './bedrock-extractor.adapter';

export const LlmExtractorProvider: Provider = {
  provide: LLM_EXTRACTOR,
  useFactory: (config: ConfigService) => {
    const provider = config.get('LLM_PROVIDER', 'gpustack');

    if (provider === 'bedrock') {
      return new BedrockExtractorAdapter(config);
    }

    return new Phi4ExtractorAdapter(config);
  },
  inject: [ConfigService],
};
