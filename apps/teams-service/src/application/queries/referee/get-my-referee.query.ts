export class GetMyRefereeQuery {
  // Cognito sub of the authenticated user (JwtPayload.sub).
  constructor(public readonly userId: string) {}
}
