import { UserType } from '../../../interfaces/graphql/enums/user-type.enum';

export interface SignUpCredentials {
  email: string;
  password: string;
  phone?: string;
  role?: string | undefined;
  userType: UserType;
}
