import { InputType, PartialType } from '@nestjs/graphql';
import { CreateFederationInput } from './create-federation.input';

@InputType()
export class UpdateFederationInput extends PartialType(CreateFederationInput) {}
