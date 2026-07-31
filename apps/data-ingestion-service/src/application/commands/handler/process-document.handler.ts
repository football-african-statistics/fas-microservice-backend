import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { ProcessDocumentCommand } from '../process-document.command';
import { IngestionDocumentOrmEntity } from '@infrastructure/persistence/postgres/entities/ingestion-document.orm-entity';

@CommandHandler(ProcessDocumentCommand)
export class ProcessDocumentHandler implements ICommandHandler<ProcessDocumentCommand> {
  private readonly queue: Queue;

  constructor(
    @InjectRepository(IngestionDocumentOrmEntity)
    private readonly repo: Repository<IngestionDocumentOrmEntity>,
    private readonly config: ConfigService,
  ) {
    this.queue = new Queue('ocr-extraction', {
      connection: {
        host: this.config.get('REDIS_HOST', 'localhost'),
        port: this.config.get<number>('REDIS_PORT', 6379),
      },
    });
  }

  async execute(command: ProcessDocumentCommand) {
    const doc = await this.repo.findOne({ where: { id: command.documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.status !== 'UPLOADED') throw new BadRequestException('Document already processed or processing');

    // Enqueue job
    await this.queue.add('process', { documentId: doc.id }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
    });

    return { documentId: doc.id, status: 'QUEUED' };
  }
}
