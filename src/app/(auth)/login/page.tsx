import type { Metadata } from "next";
import { isPrimaryUserActivated } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { PRIMARY_USER_EMAIL } from "@/lib/auth/access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Welcome — RiuCRM",
};

export default async function LoginPage() {
  const riaActivated = await isPrimaryUserActivated();

  return (
    <AuthShell>
      <AuthForm
        riaActivated={riaActivated}
        defaultEmail={PRIMARY_USER_EMAIL}
      />
    </AuthShell>
  );
}
