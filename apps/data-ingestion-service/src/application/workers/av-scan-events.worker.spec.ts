import { DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { AvScanEventsWorker } from './av-scan-events.worker';

function makeConfig(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    AV_SCAN_EVENTS_CONSUMER_ENABLED: 'true',
    AV_SCAN_EVENTS_QUEUE_URL: 'https://sqs.example/av-scan-events',
    ...overrides,
  };
  return { get: jest.fn((key: string, fallback?: string) => values[key] ?? fallback) };
}

describe('AvScanEventsWorker', () => {
  it('does not create an SQS consumer unless explicitly enabled', () => {
    const worker = new AvScanEventsWorker(
      makeConfig({ AV_SCAN_EVENTS_CONSUMER_ENABLED: 'false' }) as any,
      { applyByKey: jest.fn() } as any,
    );

    expect((worker as any).client).toBeUndefined();
  });

  it('deletes a message after applying it', async () => {
    const avResult = { applyByKey: jest.fn().mockResolvedValue(true) };
    const worker = new AvScanEventsWorker(makeConfig() as any, avResult as any);
    const client = { send: jest.fn().mockResolvedValue({}) };
    (worker as any).client = client;

    await (worker as any).handleMessage({
      Body: JSON.stringify({ key: 'private/a.jpg', avStatus: 'CLEAN' }),
      ReceiptHandle: 'receipt-1',
    });

    expect(avResult.applyByKey).toHaveBeenCalledWith('private/a.jpg', 'CLEAN', undefined);
    expect(client.send).toHaveBeenCalledTimes(1);
    expect(client.send.mock.calls[0][0]).toBeInstanceOf(DeleteMessageCommand);
  });

  it('does not delete an event that has no destination', async () => {
    const avResult = { applyByKey: jest.fn().mockResolvedValue(false) };
    const worker = new AvScanEventsWorker(makeConfig() as any, avResult as any);
    const client = { send: jest.fn().mockResolvedValue({}) };
    (worker as any).client = client;

    await (worker as any).handleMessage({
      Body: JSON.stringify({ key: 'private/orphan.jpg', avStatus: 'CLEAN' }),
      ReceiptHandle: 'receipt-2',
    });

    expect(client.send).toHaveBeenCalledTimes(1);
    expect(client.send.mock.calls[0][0]).not.toBeInstanceOf(DeleteMessageCommand);
    expect(client.send.mock.calls[0][0].input).toMatchObject({
      ReceiptHandle: 'receipt-2',
      VisibilityTimeout: 5,
    });
  });
});
