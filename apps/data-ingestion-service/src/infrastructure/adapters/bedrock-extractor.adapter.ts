import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type Message,
} from '@aws-sdk/client-bedrock-runtime';
import { BaseLlmExtractor } from './llm/base-llm-extractor';

/**
 * AWS Bedrock extractor (Claude, Nova, etc. via the Converse API).
 * Shares all prompts and orchestration with BaseLlmExtractor; only implements
 * the raw Bedrock Converse call.
 */
@Injectable()
export class BedrockExtractorAdapter extends BaseLlmExtractor {
  protected readonly logger = new Logger(BedrockExtractorAdapter.name);
  private readonly client: BedrockRuntimeClient;
  private readonly modelId: string;

  constructor(private readonly config: ConfigService) {
    super();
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

  protected async invokeModel(prompt: string): Promise<string> {
    const messages: Message[] = [{ role: 'user', content: [{ text: prompt }] }];

    const command = new ConverseCommand({
      modelId: this.modelId,
      messages,
      inferenceConfig: { maxTokens: 8192, temperature: 0.1 },
    });

    const response = await this.client.send(command);
    return response.output?.message?.content?.[0]?.text || '{}';
  }
}
