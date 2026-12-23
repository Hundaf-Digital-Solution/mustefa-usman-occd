"use client";

const TEMP_PASSWORD_FLAG_KEY = "occd_temp_password_users";

export function setTempPasswordFlag(
  userId: string,
  tempPassword?: string,
): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(TEMP_PASSWORD_FLAG_KEY);
    const set: Record<string, { tempAt: string; tempPass?: string }> = raw
      ? JSON.parse(raw)
      : {};
    set[userId] = {
      tempAt: new Date().toISOString(),
      tempPass: tempPassword || undefined,
    };
    localStorage.setItem(TEMP_PASSWORD_FLAG_KEY, JSON.stringify(set));
  } catch {
    // Ignore storage errors
  }
}

export function isTempPasswordUser(userId?: string | null): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(TEMP_PASSWORD_FLAG_KEY);
    if (!raw) return false;
    const set: Record<string, { tempAt: string; tempPass?: string }> =
      JSON.parse(raw);
    return Boolean(set[userId]);
  } catch {
    return false;
  }
}

export function clearTempPasswordFlag(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(TEMP_PASSWORD_FLAG_KEY);
    if (!raw) return;
    const set: Record<string, unknown> = JSON.parse(raw);
    delete set[userId];
    localStorage.setItem(TEMP_PASSWORD_FLAG_KEY, JSON.stringify(set));
  } catch {
    // Ignore storage errors
  }
}
