"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/server/auth";
import { requireSession } from "@/server/auth/session";
import { listUserSessions, revokeSession, revokeAllOtherSessions } from "@/server/auth/sessions";
import { isRateLimited } from "@/lib/rate-limit/limiter";

// ─── Result types (used by useActionState) ────────────────────────────────────

export type ActionSuccess = { ok: true };
export type ActionTwoFactor = { ok: true; twoFactorRequired: true; callbackURL?: string };
export type ActionError = { ok: false; error: string; fieldErrors?: Record<string, string[]> };
export type ActionResult = ActionSuccess | ActionTwoFactor | ActionError;

type ActionErrorCodes =
  | "INVALID_EMAIL_OR_PASSWORD"
  | "EMAIL_NOT_VERIFIED"
  | "EMAIL_TAKEN"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "INVALID_TOKEN"
  | "INVALID_CODE"
  | "INVALID_BACKUP_CODE"
  | "TWO_FACTOR_NOT_ENABLED"
  | "TOTP_NOT_ENABLED"
  | "BACKUP_CODES_NOT_ENABLED"
  | "ACCOUNT_TEMPORARILY_LOCKED"
  | "INVALID_TWO_FACTOR_COOKIE"
  | "BAD_REQUEST"
  | string;

function errMsg(e: unknown): ActionError {
  const code = (e as Record<string, unknown>)?.code as ActionErrorCodes | undefined;
  const message = (e as Record<string, unknown>)?.message as string | undefined;
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return { ok: false, error: "Invalid email or password." };
    case "EMAIL_NOT_VERIFIED":
      return { ok: false, error: "Please verify your email address before signing in." };
    case "EMAIL_TAKEN":
      return { ok: false, error: "An account with that email already exists." };
    case "PASSWORD_TOO_SHORT":
      return { ok: false, error: "Password must be at least 8 characters." };
    case "PASSWORD_TOO_LONG":
      return { ok: false, error: "Password must be at most 128 characters." };
    case "INVALID_TOKEN":
      return { ok: false, error: "This link is invalid or has expired. Try again." };
    case "INVALID_CODE":
      return { ok: false, error: "Invalid code. Please try again." };
    case "INVALID_BACKUP_CODE":
      return { ok: false, error: "Invalid backup code. Please try again." };
    case "TWO_FACTOR_NOT_ENABLED":
      return { ok: false, error: "Two-factor authentication is not enabled." };
    case "TOTP_NOT_ENABLED":
      return { ok: false, error: "Authenticator app is not configured." };
    case "BACKUP_CODES_NOT_ENABLED":
      return { ok: false, error: "Backup codes are not enabled." };
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return { ok: false, error: "Too many failed attempts. Please wait a few minutes and try again." };
    case "INVALID_TWO_FACTOR_COOKIE":
      return { ok: false, error: "Your session has expired. Please sign in again." };
    case "EMAIL_PASSWORD_DISABLED":
      return { ok: false, error: "Email and password sign in is not enabled." };
    default:
      return { ok: false, error: message ?? "Something went wrong. Please try again." };
  }
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
}

// ─── Authentication actions ───────────────────────────────────────────────────

export async function actionLogin(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const callbackURL = String(formData.get("callbackURL") ?? "/");

  if (!email || !password) return { ok: false, error: "Email and password are required." };
  if (await isRateLimited(`auth:login:${await clientIp()}`, { max: 20, windowSeconds: 60 }))
    return { ok: false, error: "Too many login attempts. Please wait and try again." };

  try {
    const res = await auth.api.signInEmail({
      body: { email, password, callbackURL },
      headers: await headers(),
    });
    if (res && "twoFactorRedirect" in res) {
      return { ok: true, twoFactorRequired: true, callbackURL };
    }
  } catch (e: unknown) {
    return errMsg(e);
  }

  revalidatePath("/", "layout");
  redirect(callbackURL);
}

export async function actionSignUp(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!name || !email || !password)
    return { ok: false, error: "Name, email, and password are required." };
  if (password.length < 8) return { ok: false, error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { ok: false, error: "Passwords do not match." };

  if (await isRateLimited(`auth:signup:${await clientIp()}`, { max: 5, windowSeconds: 300 }))
    return { ok: false, error: "Too many sign-up attempts. Please wait and try again." };

  try {
    await auth.api.signUpEmail({
      body: { name, email, password },
      headers: await headers(),
    });
  } catch (e: unknown) {
    return errMsg(e);
  }

  redirect("/verify-email?sent=true");
}

export async function actionForgotPassword(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { ok: false, error: "Email is required." };
  if (await isRateLimited(`auth:reset:${await clientIp()}`, { max: 3, windowSeconds: 300 }))
    return { ok: false, error: "Too many requests. Please wait a few minutes." };

  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await auth.api.requestPasswordReset({
      body: { email, redirectTo: `${baseUrl}/reset-password` },
      headers: await headers(),
    });
  } catch (e: unknown) {
    return errMsg(e);
  }

  return { ok: true };
}

export async function actionResetPassword(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const token = String(formData.get("token") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!token || !newPassword)
    return { ok: false, error: "Token and new password are required." };
  if (newPassword.length < 8)
    return { ok: false, error: "Password must be at least 8 characters." };
  if (newPassword !== confirmPassword)
    return { ok: false, error: "Passwords do not match." };

  try {
    await auth.api.resetPassword({
      body: { newPassword, token },
      headers: await headers(),
    });
  } catch (e: unknown) {
    return errMsg(e);
  }

  revalidatePath("/", "layout");
  redirect("/login?reset=true");
}

export async function actionResendVerification(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { ok: false, error: "Email is required." };
  if (await isRateLimited(`auth:verify:${await clientIp()}`, { max: 3, windowSeconds: 300 }))
    return { ok: false, error: "Too many requests. Please wait a few minutes." };

  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await auth.api.sendVerificationEmail({
      body: { email, callbackURL: baseUrl },
      headers: await headers(),
    });
  } catch (e: unknown) {
    return errMsg(e);
  }

  return { ok: true };
}

// ─── Two-Factor actions ───────────────────────────────────────────────────────

export async function actionVerifyMfa(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const code = String(formData.get("code") ?? "").trim();
  const method = String(formData.get("method") ?? "totp");
  const callbackURL = String(formData.get("callbackURL") ?? "/");

  if (!code) return { ok: false, error: "Code is required." };
  if (await isRateLimited(`auth:mfa:${await clientIp()}`, { max: 10, windowSeconds: 60 }))
    return { ok: false, error: "Too many verification attempts. Please wait." };

  try {
    if (method === "backup") {
      await auth.api.verifyBackupCode({ body: { code }, headers: await headers() });
    } else {
      await auth.api.verifyTOTP({ body: { code }, headers: await headers() });
    }
  } catch (e: unknown) {
    return errMsg(e);
  }

  revalidatePath("/", "layout");
  redirect(callbackURL);
}

export async function actionEnableMfa(
  password: string
): Promise<{ ok: true; totpURI: string; backupCodes: string[] } | ActionError> {
  await requireSession();
  try {
    const res = await auth.api.enableTwoFactor({
      body: { password },
      headers: await headers(),
    });
    return { ok: true, totpURI: (res as Record<string, unknown>).totpURI as string, backupCodes: (res as Record<string, unknown>).backupCodes as string[] };
  } catch (e: unknown) {
    return errMsg(e);
  }
}

export async function actionActivateMfa(code: string): Promise<ActionResult> {
  if (!code) return { ok: false, error: "Code is required." };
  try {
    await auth.api.verifyTOTP({ body: { code }, headers: await headers() });
  } catch (e: unknown) {
    return errMsg(e);
  }
  revalidatePath("/settings/security");
  return { ok: true };
}

export async function actionDisableMfa(password: string): Promise<ActionResult> {
  try {
    await auth.api.disableTwoFactor({ body: { password }, headers: await headers() });
  } catch (e: unknown) {
    return errMsg(e);
  }
  revalidatePath("/settings/security");
  return { ok: true };
}

export async function actionRegenerateBackupCodes(password: string): Promise<ActionResult & { backupCodes?: string[] }> {
  try {
    const res = await auth.api.generateBackupCodes({ body: { password }, headers: await headers() });
    return { ok: true, backupCodes: (res as Record<string, unknown>).backupCodes as string[] };
  } catch (e: unknown) {
    return errMsg(e);
  }
}

// ─── Session / device management ──────────────────────────────────────────────

export async function actionListSessions() {
  const session = await requireSession();
  return listUserSessions(session.user.id);
}

export async function actionRevokeSession(sessionId: string): Promise<ActionResult> {
  const session = await requireSession();
  await revokeSession(sessionId, session.user.id);
  revalidatePath("/settings/security");
  return { ok: true };
}

export async function actionRevokeAllOther(): Promise<ActionResult> {
  const session = await requireSession();
  await revokeAllOtherSessions(session.user.id, session.session.token);
  revalidatePath("/settings/security");
  return { ok: true };
}

// ─── Sign out (revoke current session and clear cookies) ──────────────────────

export async function actionSignOut() {
  await requireSession();
  await auth.api.signOut({ headers: await headers() });
  revalidatePath("/", "layout");
  redirect("/login");
}