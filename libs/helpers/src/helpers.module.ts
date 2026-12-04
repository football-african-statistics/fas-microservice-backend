import { Module } from '@nestjs/common';
import { ValueExistsValidator } from './validators/value-exists.validator';
import { IsUniqueConstraint } from './validators/is-unique.validator';
import { IsUniqueExceptSelfConstraint } from './validators/is-unique-except-self.validator';

@Module({
  providers: [ValueExistsValidator, IsUniqueConstraint, IsUniqueExceptSelfConstraint],
  exports: [ValueExistsValidator, IsUniqueConstraint, IsUniqueExceptSelfConstraint],
})
export class HelpersModule {}
