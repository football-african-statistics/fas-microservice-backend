import { Injectable } from '@nestjs/common';
import {
  type ValidationArguments,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { DataSource, type EntitySchema, type ObjectType } from 'typeorm';

interface ValueExistsValidationArguments<E> extends ValidationArguments {
  constraints: [ObjectType<E> | EntitySchema<E> | string];
}
@ValidatorConstraint({ name: 'value-exists', async: true })
@Injectable()
export class ValueExistsValidator implements ValidatorConstraintInterface {
  constructor(private readonly dataSource: DataSource) {}

  public async validate<E>(value: string, args: ValueExistsValidationArguments<E>): Promise<any> {
    // Sin flag `g`: RegExp#test con /g conserva lastIndex y hace que llamadas
    // consecutivas con UUIDs válidos fallen intermitentemente.
    const uuidReg = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

    if (!uuidReg.test(value)) return false;

    const [EntityClass] = args.constraints;

    const result = await this.dataSource.getRepository(EntityClass).findOneBy({
      id: value,
    });

    return result;
  }

  public defaultMessage(args: ValidationArguments) {
    const [EntityClass] = args.constraints;
    const entity = EntityClass.name || 'Entity';
    return `${entity} with the same '${args.property}' doesn't exist`;
  }
}
