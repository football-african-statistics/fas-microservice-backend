import { Injectable } from '@nestjs/common';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { DataSource, ILike, Not } from 'typeorm';

@ValidatorConstraint({ name: 'IsUniqueExceptSelf', async: true })
@Injectable()
export class IsUniqueExceptSelfConstraint implements ValidatorConstraintInterface {
  constructor(private readonly dataSource: DataSource) {}

  async validate(value: any, args: ValidationArguments): Promise<boolean> {
    const [entity, property, idProperty] = args.constraints;
    const id = (args.object as any)[idProperty];
    const repo = this.dataSource.getRepository(entity);
    const where: any = { [property]: ILike(value) };
    if (id) {
      where.id = Not(id);
    }
    const count = await repo.count({ where });
    return count === 0;
  }

  defaultMessage(args: ValidationArguments): string {
    const [, property] = args.constraints;
    return `${property} already exists`;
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
