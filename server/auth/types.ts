declare module "@better-auth/core" {
  interface User {
    role?: string;
    banned?: boolean;
    banReason?: string | null;
    banExpires?: Date | null;
    twoFactorEnabled?: boolean;
  }
}

export {};
