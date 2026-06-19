import { Injectable } from '@nestjs/common';
import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { DataSource, FindManyOptions, EntitySchema, ObjectType } from 'typeorm';

interface ValueExistsValidationArguments<E> extends ValidationArguments {
  constraints: [
    ObjectType<E> | EntitySchema<E> | string,
    ((validationArguments: ValidationArguments) => FindManyOptions<E>) | keyof E,
  ];
}

@ValidatorConstraint({ name: 'value-exists', async: true })
@Injectable()
export class ValueExistsValidator implements ValidatorConstraintInterface {
  constructor(private readonly dataSource: DataSource) {}

  public async validate<E>(
    value: string,
    args: ValueExistsValidationArguments<E>,
  ): Promise<boolean> {
    const uuidReg =
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/i;

    if (!uuidReg.test(value)) return false;

    const [EntityClass] = args.constraints;

    const result = await this.dataSource.getRepository(EntityClass).findOneBy({
      id: value,
    } as any);

    return !!result;
  }

  public defaultMessage(args: ValidationArguments): string {
    const [EntityClass] = args.constraints;
    const entity = (EntityClass as any).name || 'Entity';
    return `${entity} with the same '${args.property}' doesn't exist`;
  }
}
