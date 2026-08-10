import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";

export const metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const { sent } = await searchParams;

  return (
    <AuthCard
      title="Check your inbox"
      subtitle="We sent a verification link to your email. Click it to finish setting up your account."
      footer={
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        {sent === "true" ? (
          <p role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
            Verification email sent. It can take a minute to arrive.
          </p>
        ) : null}
        <ResendVerificationForm />
      </div>
    </AuthCard>
  );
}
