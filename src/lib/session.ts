import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const secret = new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-only-secret");
const ADMIN_COOKIE = "xo_admin";
const CLIENT_COOKIE = "xo_client";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

async function sign(sub: string, role: "admin" | "client") {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret);
}

async function read(name: string, role: "admin" | "client"): Promise<string | null> {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload.role === role && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

async function setCookie(name: string, value: string) {
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

// ---- Admin
export async function startAdminSession(adminId: string) {
  await setCookie(ADMIN_COOKIE, await sign(adminId, "admin"));
}
export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}
export async function getAdmin() {
  const id = await read(ADMIN_COOKIE, "admin");
  return id ? db.admin.findUnique({ where: { id } }) : null;
}
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/connexion");
  return admin;
}

// ---- Cliente
export async function startClientSession(clientId: string) {
  await setCookie(CLIENT_COOKIE, await sign(clientId, "client"));
}
export async function endClientSession() {
  (await cookies()).delete(CLIENT_COOKIE);
}
export async function getClient() {
  const id = await read(CLIENT_COOKIE, "client");
  if (!id) return null;
  const client = await db.client.findUnique({ where: { id } });
  return client?.passwordHash ? client : null;
}
