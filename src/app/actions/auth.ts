"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

const credentialsSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200)
});

const signInSchema = credentialsSchema.pick({ email: true, password: true });

export type AuthState = { error?: string };

/** Create an account: user (owner) + their own agency + session. */
export async function signUp(prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password")
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { error: "An account with this email already exists. Sign in instead." };
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      email,
      fullName: name,
      role: "owner",
      passwordHash,
      agency: {
        create: {
          name: `${name}'s Agency`,
          contactEmail: email,
          brandPrimary: "#6366f1",
          brandAccent: "#22d3ee"
        }
      }
    },
    select: { id: true }
  });

  await logActivity({ userId: user.id, entityType: "agency", entityId: user.id, action: "created" }).catch(() => {});
  await createSession(user.id);
  redirect("/dashboard");
}

/** Sign in with email + password. */
export async function signIn(prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password")
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Invalid email or password." };
  }

  await createSession(user.id);
  redirect("/dashboard");
}

/** Sign out: destroy session + cookie. */
export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/login");
}
