"use client";

import { useState, useRef } from "react";
import { Camera } from "lucide-react";
import { cn } from "@/lib/utils";

interface AvatarUploadProps {
  currentUrl: string | null;
  onUpload: (url: string) => void;
  getUploadUrl: (contentType: string) => Promise<{ url: string; publicUrl: string } | null>;
  size?: "sm" | "md" | "lg" | "xl";
  editable?: boolean;
}

const sizeClasses = {
  sm: "h-8 w-8",
  md: "h-12 w-12",
  lg: "h-20 w-20",
  xl: "h-32 w-32",
};

export function AvatarUpload({
  currentUrl,
  onUpload,
  getUploadUrl,
  size = "lg",
  editable = true,
}: AvatarUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be less than 5MB");
      return;
    }

    setUploading(true);
    try {
      const tempPreview = URL.createObjectURL(file);
      setPreview(tempPreview);

      const uploadData = await getUploadUrl(file.type);
      if (!uploadData) {
        throw new Error("Failed to get upload URL");
      }

      const response = await fetch(uploadData.url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      onUpload(uploadData.publicUrl);
      setPreview(null);
    } catch (error) {
      console.error("[AvatarUpload]", error);
      alert("Failed to upload image");
      setPreview(null);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const displayUrl = preview || currentUrl;

  return (
    <div className={cn("relative group", sizeClasses[size])}>
      {displayUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
        <img
          src={displayUrl}
          alt="Avatar"
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <div className="h-full w-full rounded-full bg-muted flex items-center justify-center">
          <span className="text-muted-foreground font-medium">?</span>
        </div>
      )}

      {editable && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className={cn(
              "absolute inset-0 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity",
              uploading && "opacity-100"
            )}
          >
            {uploading ? (
              <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Camera className="h-5 w-5 text-white" />
            )}
          </button>
        </>
      )}
    </div>
  );
}
