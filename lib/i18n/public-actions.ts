"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
export async function setPublicLocale(formData: FormData) {
  const value = formData.get("locale");
  if (value !== "en" && value !== "zh-Hant") return;
  const jar = await cookies();
  jar.set("matchatelier_locale", value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/");
}
