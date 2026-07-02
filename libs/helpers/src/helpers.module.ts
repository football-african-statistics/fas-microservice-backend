import { Module } from '@nestjs/common';
import { ValueExistsValidator } from './validators/value-exists.validator';
import { IsUniqueExceptSelfConstraint } from './validators/is-unique-except-self.validator';

@Module({
  providers: [ValueExistsValidator, IsUniqueExceptSelfConstraint],
  exports: [ValueExistsValidator, IsUniqueExceptSelfConstraint],
})
export class HelpersModule {}
