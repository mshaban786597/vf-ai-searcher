"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

const COOKIE = "valiant_active_project";

export async function setActiveProject(id: string) {
  const store = await cookies();
  store.set(COOKIE, id, { httpOnly: false, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}
