import argon2 from "argon2";
import { PasswordHasherPort } from "../application/ports/password-hasher.port.js";

/**
 * Production-grade Argon2id Password Hasher
 * Complies with OWASP recommendations (Argon2id, memory: 64MB, time: 3 iterations, parallelism: 4)
 */
export class Argon2PasswordHasher implements PasswordHasherPort {
  async hash(plaintext: string): Promise<string> {
    return argon2.hash(plaintext, {
      type: argon2.argon2id,
      memoryCost: 65536, // 64 MB
      timeCost: 3,
      parallelism: 4,
    });
  }

  async verify(plaintext: string, hash: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plaintext);
    } catch {
      return false;
    }
  }
}
