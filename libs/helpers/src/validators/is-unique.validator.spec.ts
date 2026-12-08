import type { ValidationArguments } from 'class-validator';
import { IsUniqueConstraint } from './is-unique.validator';

class TestEntity {}

const argsFor = (object: Record<string, unknown>, property = 'name'): ValidationArguments =>
  ({
    object,
    property,
    constraints: [TestEntity, property],
    value: object[property],
  }) as unknown as ValidationArguments;

describe('IsUniqueConstraint', () => {
  it('permite conservar el mismo valor del propio registro en un update', async () => {
    const repo = { count: jest.fn().mockResolvedValue(0) };
    const dataSource = { getRepository: () => repo };
    const validator = new IsUniqueConstraint(dataSource as never);

    const valid = await validator.validate(
      'Federación Camerunesa',
      argsFor({ id: 'self-id', name: 'Federación Camerunesa' }),
    );

    expect(valid).toBe(true);
    expect(repo.count).toHaveBeenCalledWith({
      where: {
        name: expect.anything(),
        id: expect.anything(),
      },
    });
  });

  it('no excluye ningún id en un create', async () => {
    const repo = { count: jest.fn().mockResolvedValue(1) };
    const dataSource = { getRepository: () => repo };
    const validator = new IsUniqueConstraint(dataSource as never);

    const valid = await validator.validate(
      'Federación Camerunesa',
      argsFor({ name: 'Federación Camerunesa' }),
    );

    expect(valid).toBe(false);
    expect(repo.count).toHaveBeenCalledWith({
      where: { name: expect.anything() },
    });
  });
});
