import { IngestionEventListener } from './ingestion-event.listener';

describe('IngestionEventListener idempotency for FP-71', () => {
  const makeListener = () => {
    const listener: any = Object.create(IngestionEventListener.prototype);
    listener.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    listener.currentDocumentId = 'doc-1';
    listener.matchEventRepo = { delete: jest.fn().mockResolvedValue(undefined) };
    listener.commandBus = { execute: jest.fn().mockResolvedValue({}) };
    listener.playerStatsDerivation = { deriveForMatch: jest.fn().mockResolvedValue(undefined) };
    listener.asString = (value: unknown) => (typeof value === 'string' ? value : undefined);
    listener.asNumber = (value: unknown) => (value == null ? undefined : Number(value));
    listener.parsePlayerMap = (raw?: string) => {
      try {
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    };
    listener.resolvePlayer = (map: Record<string, string>, name?: string) =>
      name ? map[name] : undefined;
    return listener;
  };

  const data = {
    goals: [{ minute: 12, playerName: 'Player One', team: 'HOME' }],
    yellowCards: [],
    redCards: [],
    substitutions: [],
  };
  const references = {
    homeTeamId: 'home',
    awayTeamId: 'away',
    playerMap: JSON.stringify({ 'Player One': 'player-1' }),
  };

  it('deletes prior events for the same document before recreating them', async () => {
    const listener = makeListener();
    await listener.createEvents('match-1', data, references);

    expect(listener.matchEventRepo.delete).toHaveBeenCalledWith({
      matchId: 'match-1',
      sourceDocumentId: 'doc-1',
    });
    expect(listener.commandBus.execute).toHaveBeenCalledTimes(1);
    expect(listener.commandBus.execute.mock.calls[0][0].input).toMatchObject({
      sourceDocumentId: 'doc-1',
      eventType: 'GOAL',
      playerId: 'player-1',
    });
    expect(listener.matchEventRepo.delete.mock.invocationCallOrder[0]).toBeLessThan(
      listener.commandBus.execute.mock.invocationCallOrder[0],
    );
  });

  it('never deletes manual events', async () => {
    const listener = makeListener();
    listener.currentDocumentId = undefined;
    await listener.createEvents('match-1', data, references);

    expect(listener.matchEventRepo.delete).not.toHaveBeenCalled();
    expect(listener.commandBus.execute).toHaveBeenCalled();
  });

  it('assigns stable per-goal indexes so same-minute goals stay distinct', async () => {
    const listener = makeListener();
    await listener.createEvents(
      'match-1',
      {
        ...data,
        goals: [
          { minute: 12, playerName: 'Player One', team: 'HOME' },
          { minute: 12, playerName: 'Player One', team: 'HOME' },
        ],
      },
      references,
    );

    const inputs = listener.commandBus.execute.mock.calls.map((call: any[]) => call[0].input);
    expect(inputs.map((input: any) => input.sourceEventKey)).toEqual(['goal:0', 'goal:1']);
  });
});
