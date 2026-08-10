import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getVerificationState } from "@/features/verification/api";
import { VerificationForm, type VerificationRequestState } from "@/components/verification/verification-request-form";

export const metadata: Metadata = { title: "Verification" };

export default async function VerificationSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const state = await getVerificationState(session.user.id);
  const initial: VerificationRequestState = {
    status: state.status,
    isVerified: state.isVerified,
    request: state.request
      ? {
          id: state.request.id,
          status: state.request.status,
          category: state.request.category,
          evidenceUrl: state.request.evidenceUrl,
          bio: state.request.bio,
          adminNote: state.request.adminNote,
          submittedAt: state.request.submittedAt.toISOString(),
          reviewedAt: state.request.reviewedAt?.toISOString() ?? null,
        }
      : null,
  };

  return (
    <div className="max-w-lg space-y-6">
      <section>
        <h2 className="text-lg font-semibold">Verification</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Get the verified badge next to your name to confirm your identity on Pulse.
        </p>
      </section>
      <VerificationForm initial={initial} />
    </div>
  );
}
