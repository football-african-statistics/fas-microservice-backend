import { Logger } from '@nestjs/common';
import axios from 'axios';
import { MineruAdapter } from './mineru.adapter';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('MineruAdapter', () => {
  let adapter: MineruAdapter;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const config = {
      get: (key: string, fallback?: string) => {
        const values: Record<string, string> = {
          MINERU_URLS: 'http://localhost:8000:advanced',
          MINERU_TIER: 'advanced',
        };
        return values[key] ?? fallback;
      },
    };
    adapter = new MineruAdapter(config as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    mockedAxios.get.mockReset();
  });

  it('retries a transient TLS/network failure while polling a task', async () => {
    const tlsFailure = new AggregateError([new Error('Client network socket disconnected')], '');
    mockedAxios.get.mockRejectedValueOnce(tlsFailure).mockResolvedValueOnce({
      data: { task_id: 'job-1', status: 'completed', files: [{ status: 'completed' }] },
    });

    const result = await adapter.getTaskStatus('job-1');

    expect(result.status).toBe('completed');
    expect(mockedAxios.get).toHaveBeenCalledTimes(2);
  });

  it('does not retry a permanent HTTP failure', async () => {
    mockedAxios.get.mockRejectedValue({ response: { status: 404 }, message: 'not found' });

    await expect(adapter.getTaskStatus('job-missing')).rejects.toMatchObject({
      response: { status: 404 },
    });
    expect(mockedAxios.get).toHaveBeenCalledTimes(1);
  });
});
