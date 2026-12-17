import type { Metadata } from "next";
import ResetPasswordForm from "@/components/ResetPasswordForm";
export const metadata: Metadata = { title: "Set new password — MatchAtelier" };
export default function Page() { return <ResetPasswordForm />; }
