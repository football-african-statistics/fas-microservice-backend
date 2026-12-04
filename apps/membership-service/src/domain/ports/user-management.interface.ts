export interface UserManagement {
  /**
   * Assign a role to a user. If user doesn't exist, creates them first.
   */
  assignRole(email: string, roleCode: string, profile?: UserProfile): Promise<void>;

  /**
   * Remove a role from a user (revert to PUBLIC).
   */
  removeRole(email: string, roleCode: string): Promise<void>;

  /**
   * Check if a user exists by email.
   */
  userExists(email: string): Promise<boolean>;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  phone: string;
  city?: string;
  country?: string;
}

export const USER_MANAGEMENT = 'USER_MANAGEMENT';
