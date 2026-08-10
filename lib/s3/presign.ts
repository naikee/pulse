import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.S3_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  },
});

const BUCKET = process.env.S3_BUCKET ?? "";
const EXPIRES = Number(process.env.S3_PRESIGNED_EXPIRES_SECONDS ?? 900);

export interface PresignedUpload {
  url: string;
  key: string;
}

export async function getPresignedUploadUrl(
  contentType: string,
  folder: string,
  userId: string
): Promise<PresignedUpload> {
  const ext = contentType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
  const key = `${folder}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
    ACL: "public-read",
  });

  const url = await getSignedUrl(s3, command, { expiresIn: EXPIRES });

  const publicBase = process.env.S3_PUBLIC_BASE_URL ?? "";
  const publicUrl = `${publicBase}/${key}`;

  return { url, key: publicUrl };
}
