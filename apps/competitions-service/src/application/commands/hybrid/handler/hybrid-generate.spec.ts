import { GenerateHybridGroupsHandler } from './generate-hybrid-groups.handler';
import { GenerateHybridGroupsCommand } from '../generate-hybrid-groups.command';
import { GenerateHybridKnockoutHandler } from './generate-hybrid-knockout.handler';
import { GenerateHybridKnockoutCommand } from '../generate-hybrid-knockout.command';

describe('Hybrid generate handlers (delegation)', () => {
  it('generateGroups returns competitionId + groupsCreated count', async () => {
    const hybrid: any = {
      generateGroups: jest.fn().mockResolvedValue([{ id: 'g1' }, { id: 'g2' }]),
    };
    const handler = new GenerateHybridGroupsHandler(hybrid);
    const res = await handler.execute(
      new GenerateHybridGroupsCommand({ competitionId: 'c-1', groups: [] } as any),
    );
    expect(hybrid.generateGroups).toHaveBeenCalledWith('c-1', []);
    expect(res).toEqual({ competitionId: 'c-1', groupsCreated: 2 });
  });

  it('generateKnockout returns the created stage id', async () => {
    const hybrid: any = {
      generateKnockout: jest.fn().mockResolvedValue({ id: 'ko-1' }),
    };
    const handler = new GenerateHybridKnockoutHandler(hybrid);
    const res = await handler.execute(new GenerateHybridKnockoutCommand('c-1'));
    expect(hybrid.generateKnockout).toHaveBeenCalledWith('c-1');
    expect(res.knockoutStageId).toBe('ko-1');
  });

  it('generateKnockout throws BadRequest when there are not enough qualifiers yet', async () => {
    const { BadRequestException } = require('@nestjs/common');
    const hybrid: any = { generateKnockout: jest.fn().mockResolvedValue(null) };
    const handler = new GenerateHybridKnockoutHandler(hybrid);
    await expect(handler.execute(new GenerateHybridKnockoutCommand('c-1'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
