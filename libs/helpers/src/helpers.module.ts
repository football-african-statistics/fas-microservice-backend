import { Module } from '@nestjs/common';
import { ValueExistsValidator } from './validators/value-exists.validator';
import { IsUniqueConstraint } from './validators/is-unique.validator';

@Module({
  providers: [ValueExistsValidator, IsUniqueConstraint],
  exports: [ValueExistsValidator, IsUniqueConstraint],
})
export class HelpersModule {}
