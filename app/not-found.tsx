import Link from "next/link";
import { PulseLogo } from "@/components/auth/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <PulseLogo className="mb-4 h-12 w-12 text-muted-foreground" />
      <h1 className="text-4xl font-extrabold tracking-tight">404</h1>
      <p className="mt-2 text-muted-foreground">This page doesn&apos;t exist.</p>
      <Link
        href="/home"
        className="mt-6 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
      >
        Back to Home
      </Link>
    </div>
  );
}
