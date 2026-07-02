import { Injectable } from '@nestjs/common';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { DataSource, Not } from 'typeorm';

@ValidatorConstraint({ name: 'IsUniqueExceptSelf', async: true })
@Injectable()
export class IsUniqueExceptSelfConstraint implements ValidatorConstraintInterface {
  constructor(private readonly dataSource: DataSource) {}

  async validate(value: any, args: ValidationArguments) {
    const [entity, property, idProperty] = args.constraints;
    const id = (args.object as any)[idProperty];
    const repo = this.dataSource.getRepository(entity);
    const query: any = { [property]: value };
    if (id) {
      query.id = Not(id);
    }
    const count = await repo.count({ where: query });
    return count === 0;
  }

  defaultMessage(args: ValidationArguments) {
    const [entity, property] = args.constraints;
    return `${property} must be unique in ${entity.name}`;
  }
}

export function IsUniqueExceptSelf(
  entity: any,
  property: string,
  idProperty: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [entity, property, idProperty],
      validator: IsUniqueExceptSelfConstraint,
    });
  };
}
