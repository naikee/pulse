"use client";

import { useState } from "react";
import { updateProfile, getAvatarUploadUrl, getBannerUploadUrl } from "@/actions/profile";
import { AvatarUpload } from "./avatar-upload";
import { BannerUpload } from "./banner-upload";
import type { Profile } from "@prisma/client";

interface ProfileSettingsFormProps {
  profile: Profile;
}

// Wrapper functions that unwrap ActionResponse
async function avatarUploadWrapper(contentType: string) {
  const result = await getAvatarUploadUrl(contentType);
  return result.success && result.data ? result.data : null;
}

async function bannerUploadWrapper(contentType: string) {
  const result = await getBannerUploadUrl(contentType);
  return result.success && result.data ? result.data : null;
}

export function ProfileSettingsForm({ profile }: ProfileSettingsFormProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl ?? "");
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const result = await updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        location: location.trim(),
        website: website.trim(),
        avatarUrl,
        bannerUrl,
      });

      if (result.success) {
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(result.error ?? "Failed to save changes");
      }
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Banner Preview */}
      <div className="relative rounded-lg overflow-hidden bg-muted">
        <BannerUpload
          currentUrl={bannerUrl}
          onUpload={setBannerUrl}
          getUploadUrl={bannerUploadWrapper}
        />
        <div className="absolute -bottom-16 left-4">
          <AvatarUpload
            currentUrl={avatarUrl}
            onUpload={setAvatarUrl}
            getUploadUrl={avatarUploadWrapper}
            size="xl"
          />
        </div>
      </div>

      <div className="pt-16" />

      {/* Status Messages */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          Profile updated successfully!
        </div>
      )}

      {/* Form Fields */}
      <div className="space-y-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Display Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            required
            maxLength={50}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            rows={4}
            maxLength={400}
            placeholder="Tell the world about yourself"
          />
          <p className="text-xs text-muted-foreground text-right">{bio.length}/400</p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Location</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            placeholder="City, Country"
            maxLength={100}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Website</label>
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            placeholder="https://example.com"
            maxLength={200}
          />
        </div>
      </div>

      {/* Submit */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}
