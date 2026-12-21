import type { Metadata } from "next";
import { googleEnabled } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign in · Masters Tracker" };

export default function LoginPage() {
  return <LoginForm googleEnabled={googleEnabled} />;
}
