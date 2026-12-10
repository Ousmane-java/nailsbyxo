import "server-only";
import { db } from "./db";

const MAX = 5; // essais ratés avant blocage
const LOCK_MIN = 15;

/** Minutes restantes si la connexion est bloquée, sinon 0. */
export async function lockedMinutes(key: string) {
  const a = await db.loginAttempt.findUnique({ where: { key } });
  if (!a?.lockedUntil) return 0;
  const left = a.lockedUntil.getTime() - Date.now();
  return left > 0 ? Math.ceil(left / 60000) : 0;
}

/** Essai raté : au 5e d'affilée, on bloque 15 min. */
export async function loginFailed(key: string) {
  const a = await db.loginAttempt.upsert({ where: { key }, create: { key, count: 1 }, update: { count: { increment: 1 } } });
  if (a.count >= MAX) await db.loginAttempt.update({ where: { key }, data: { count: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 60000) } });
}

/** Connexion réussie : le compteur repart à zéro. */
export async function loginOk(key: string) {
  await db.loginAttempt.deleteMany({ where: { key } });
}
