import { ValueExistsValidator } from './value-exists.validator';

class TestEntity {}

type ValidatorArgs = Parameters<ValueExistsValidator['validate']>[1];

const argsFor = (property = 'countryId'): ValidatorArgs =>
  ({
    property,
    constraints: [TestEntity],
  }) as ValidatorArgs;

describe('ValueExistsValidator', () => {
  it('valida UUIDs consecutivos sin estado residual de RegExp', async () => {
    const repo = { findOneBy: jest.fn().mockResolvedValue({ id: 'found' }) };
    const dataSource = { getRepository: () => repo };
    const validator = new ValueExistsValidator(dataSource as never);
    const uuid = '333728a7-9222-4457-ada0-37b517482afb';

    await expect(validator.validate(uuid, argsFor())).resolves.toEqual({ id: 'found' });
    await expect(validator.validate(uuid, argsFor())).resolves.toEqual({ id: 'found' });
    expect(repo.findOneBy).toHaveBeenCalledTimes(2);
  });

  it('rechaza un UUID malformado', async () => {
    const repo = { findOneBy: jest.fn() };
    const dataSource = { getRepository: () => repo };
    const validator = new ValueExistsValidator(dataSource as never);

    await expect(validator.validate('not-a-uuid', argsFor())).resolves.toBe(false);
    expect(repo.findOneBy).not.toHaveBeenCalled();
  });
});
