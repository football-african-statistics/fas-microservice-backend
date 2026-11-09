import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OCR_PROVIDER } from '@domain/ports/ocr-provider.interface';
import { MineruV1Adapter } from './mineru/mineru-v1.adapter';
import { MineruLegacyAdapter } from './mineru/mineru-legacy.adapter';

/**
 * Selects the MinerU client by MINERU_API_VERSION:
 *   - `v1` (default): MinerU >= 4.x `mineru-kit api-server`.
 *   - `legacy`: old `mineru-api` server (multipart /tasks).
 */
export const OcrProviderFactory: Provider = {
  provide: OCR_PROVIDER,
  useFactory: (config: ConfigService) =>
    config.get<string>('MINERU_API_VERSION', 'v1') === 'legacy'
      ? new MineruLegacyAdapter(config)
      : new MineruV1Adapter(config),
  inject: [ConfigService],
};
