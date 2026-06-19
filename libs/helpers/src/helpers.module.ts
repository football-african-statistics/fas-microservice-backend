import { Module } from '@nestjs/common';
import { ValueExistsValidator } from './validators/value-exists.validator';

@Module({
  providers: [ValueExistsValidator],
  exports: [ValueExistsValidator],
})
export class HelpersModule {}
