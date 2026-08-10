"use client";

import { useState } from "react";
import { X, Loader2, Check } from "lucide-react";
import { updateProfile, getAvatarUploadUrl, getBannerUploadUrl } from "@/actions/profile";
import { AvatarUpload } from "./avatar-upload";
import { BannerUpload } from "./banner-upload";
import type { ProfilePublic } from "@/types";

interface EditProfileDialogProps {
  profile: ProfilePublic;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updates: Partial<ProfilePublic>) => void;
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

export function EditProfileDialog({
  profile,
  isOpen,
  onClose,
  onSaved,
}: EditProfileDialogProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl ?? "");
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");

  if (!isOpen) return null;

  const handleAvatarUpload = (url: string) => {
    setAvatarUrl(url);
  };

  const handleBannerUpload = (url: string) => {
    setBannerUrl(url);
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      setError("Display name is required");
      return;
    }

    setSaving(true);
    setError(null);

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
        onSaved({
          displayName: displayName.trim(),
          bio: bio.trim() || null,
          location: location.trim() || null,
          website: website.trim() || null,
          avatarUrl: avatarUrl || null,
          bannerUrl: bannerUrl || null,
        });
        onClose();
      } else {
        setError(result.error ?? "Failed to save");
      }
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-background shadow-xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border px-4 py-3 bg-background/80 backdrop-blur">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 hover:bg-muted transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          <h2 className="text-base font-semibold">Edit profile</h2>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            Save
          </button>
        </div>

        {/* Banner + Avatar */}
        <div className="relative">
          <BannerUpload
            currentUrl={bannerUrl}
            onUpload={handleBannerUpload}
            getUploadUrl={bannerUploadWrapper}
          />
          <div className="absolute -bottom-12 left-4">
            <AvatarUpload
              currentUrl={avatarUrl}
              onUpload={handleAvatarUpload}
              getUploadUrl={avatarUploadWrapper}
              size="xl"
            />
          </div>
        </div>

        {/* Form */}
        <div className="space-y-4 px-4 pt-16 pb-6">
          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Display name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              maxLength={50}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Bio</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              rows={3}
              maxLength={400}
            />
            <p className="text-xs text-muted-foreground text-right">
              {bio.length}/400
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="City, Country"
              maxLength={100}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">Website</label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="https://example.com"
              maxLength={200}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
