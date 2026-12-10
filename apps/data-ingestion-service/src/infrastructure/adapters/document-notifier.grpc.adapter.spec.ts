import { Logger } from '@nestjs/common';
import * as grpc from '@grpc/grpc-js';
import { DocumentNotifierGrpcAdapter } from './document-notifier.grpc.adapter';

describe('DocumentNotifierGrpcAdapter', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('sends a Metadata instance with the progress request', async () => {
    const notify = jest.fn(
      (
        _request: unknown,
        _metadata: unknown,
        _options: unknown,
        callback: (error?: Error) => void,
      ) => callback(),
    );
    const adapter = new DocumentNotifierGrpcAdapter({} as any);
    (adapter as any).client = { NotifyDocumentProgress: notify };

    await adapter.notifyProgress({
      documentId: 'doc-1',
      documentType: 'SQUAD_LIST',
      status: 'READY_FOR_REVIEW',
    });

    expect(notify).toHaveBeenCalledTimes(1);
    const [request, metadata, options] = notify.mock.calls[0];
    expect(request).toMatchObject({ documentId: 'doc-1', status: 'READY_FOR_REVIEW' });
    expect(metadata).toBeInstanceOf(grpc.Metadata);
    expect(options).toHaveProperty('deadline');
  });
});
