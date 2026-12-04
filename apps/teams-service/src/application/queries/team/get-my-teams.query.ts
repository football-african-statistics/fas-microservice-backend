export class GetMyTeamsQuery {
  // Cognito sub of the authenticated user (JwtPayload.sub).
  constructor(public readonly userId: string) {}
}
