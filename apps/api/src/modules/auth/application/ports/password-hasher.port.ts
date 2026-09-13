/**
 * Password Hashing & Verification Port
 */
export interface PasswordHasherPort {
  /**
   * Hashes a plaintext password securely using Argon2id
   */
  hash(plaintext: string): Promise<string>;

  /**
   * Verifies a plaintext password against an Argon2id hash in constant time
   */
  verify(plaintext: string, hash: string): Promise<boolean>;
}
