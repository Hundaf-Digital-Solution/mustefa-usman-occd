export interface UserReadModel {
  id: string;
  fullName: string;
  username: string;
  phone?: string | null;
  email?: string | null;
}

/**
 * Port for retrieving user metadata in the fleet bounded context
 */
export interface UserReadPort {
  getUserById(id: string): Promise<UserReadModel | null>;
  getUsersByIds(ids: string[]): Promise<UserReadModel[]>;
}
