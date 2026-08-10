import Link from "next/link";
import { BadgeCheck, Crown, Shield, ShieldOff, UserCircle, UserRound } from "lucide-react";

const tabs = [
  { href: "/settings/profile", label: "Profile", icon: UserCircle },
  { href: "/settings/security", label: "Security", icon: Shield },
  { href: "/settings/privacy", label: "Privacy", icon: ShieldOff },
  { href: "/settings/verification", label: "Verification", icon: BadgeCheck },
  { href: "/settings/premium", label: "Premium", icon: Crown },
  { href: "/settings/account", label: "Account", icon: UserRound },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <nav aria-label="Settings" className="mt-6 flex gap-1 border-b border-border">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
          >
            <tab.icon className="h-4 w-4" aria-hidden="true" />
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
