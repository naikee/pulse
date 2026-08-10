import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyMfaForm } from "@/components/auth/verify-mfa-form";

export const metadata = { title: "Two-factor verification" };

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string }>;
}) {
  const { callbackURL = "/" } = await searchParams;

  return (
    <AuthCard
      title="Two-factor authentication"
      subtitle="Enter the code from your authenticator app, or use a backup code."
      footer={
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Use a different account
        </Link>
      }
    >
      <VerifyMfaForm callbackURL={callbackURL} />
    </AuthCard>
  );
}
