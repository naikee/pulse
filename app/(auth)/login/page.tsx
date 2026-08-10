import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { OAuthButtons } from "@/components/auth/oauth-buttons";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string; reset?: string; verified?: string }>;
}) {
  const { callbackURL = "/", reset, verified } = await searchParams;

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to see what's happening."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Sign up
          </Link>
          <span aria-hidden="true" className="mx-2 text-muted-foreground">
            ·
          </span>
          <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {reset === "true" ? (
          <p role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
            Your password has been reset. Sign in with your new password.
          </p>
        ) : null}
        {verified === "true" ? (
          <p role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
            Email verified — you&apos;re all set.
          </p>
        ) : null}
        <LoginForm callbackURL={callbackURL} />
        <OAuthButtons callbackURL={callbackURL} />
      </div>
    </AuthCard>
  );
}
