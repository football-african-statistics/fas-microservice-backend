import { Injectable } from '@nestjs/common';
import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { DataSource, ILike, Not } from 'typeorm';

@ValidatorConstraint({ name: 'IsUnique', async: true })
@Injectable()
export class IsUniqueConstraint implements ValidatorConstraintInterface {
  constructor(private readonly dataSource: DataSource) {}

  async validate(value: any, args: ValidationArguments): Promise<boolean> {
    const [entity, property] = args.constraints;
    const repo = this.dataSource.getRepository(entity);

    // En updates PartialType conserva los validadores @IsUnique de Create*.
    // Si el registro conserva su propio name/code/acronym, no debe colisionar
    // consigo mismo; solo se valida contra los demás registros.
    const id = (args.object as { id?: string } | undefined)?.id;
    const where: Record<string, unknown> = { [property]: ILike(value) };
    if (id) where.id = Not(id);

    const count = await repo.count({ where });
    return count === 0;
  }

  defaultMessage(args: ValidationArguments): string {
    const [, property] = args.constraints;
    return `${property} already exists`;
  }
}

export function IsUnique(entity: any, property: string, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [entity, property],
      validator: IsUniqueConstraint,
    });
  };
}
