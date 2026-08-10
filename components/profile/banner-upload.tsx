"use client";

import { useState, useRef } from "react";
import { Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface BannerUploadProps {
  currentUrl: string | null;
  onUpload: (url: string) => void;
  getUploadUrl: (contentType: string) => Promise<{ url: string; publicUrl: string } | null>;
  editable?: boolean;
}

export function BannerUpload({
  currentUrl,
  onUpload,
  getUploadUrl,
  editable = true,
}: BannerUploadProps) {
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

    if (file.size > 10 * 1024 * 1024) {
      alert("Image must be less than 10MB");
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
      console.error("[BannerUpload]", error);
      alert("Failed to upload image");
      setPreview(null);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const displayUrl = preview || currentUrl;

  return (
    <div className="relative w-full aspect-[3/1] bg-muted overflow-hidden">
      {displayUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
        <img
          src={displayUrl}
          alt="Profile banner"
          className="h-full w-full object-cover"
        />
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
              "absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity",
              uploading && "opacity-100"
            )}
          >
            {uploading ? (
              <div className="h-6 w-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <ImageIcon className="h-6 w-6 text-white" />
            )}
          </button>
        </>
      )}
    </div>
  );
}
