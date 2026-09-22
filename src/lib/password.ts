import "server-only";
import { compare, hash } from "bcryptjs";

const ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ROUNDS);
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    return await compare(password, stored);
  } catch {
    return false;
  }
}
