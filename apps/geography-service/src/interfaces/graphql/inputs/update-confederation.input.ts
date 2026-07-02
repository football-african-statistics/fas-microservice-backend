import { InputType, PartialType } from '@nestjs/graphql';
import { CreateConfederationInput } from './create-confederation.input';

@InputType()
export class UpdateConfederationInput extends PartialType(CreateConfederationInput) {}
