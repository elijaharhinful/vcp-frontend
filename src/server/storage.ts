import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// S3-compatible object storage: MinIO locally; Neon object storage or
// Cloudflare R2 in production. S3_* wins; the AWS_* names that the Vercel Neon
// integration injects are the fallback, so its secrets are not copied twice.
// Objects stay private; downloads go through short-lived signed URLs.
let client: S3Client | null = null;

const env = (primary: string, fallback: string) => process.env[primary] || process.env[fallback];

function s3(): S3Client {
  if (!client) {
    client = new S3Client({
      region: env("S3_REGION", "AWS_REGION") ?? "auto",
      endpoint: env("S3_ENDPOINT", "AWS_ENDPOINT_URL_S3"),
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: {
        accessKeyId: env("S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID") ?? "",
        secretAccessKey: env("S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY") ?? "",
      },
    });
  }
  return client;
}

function bucket(): string {
  const b = process.env.S3_BUCKET;
  if (!b) throw new Error("S3_BUCKET is not set.");
  return b;
}

export async function putObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
  return key;
}

export async function signedDownloadUrl(
  key: string,
  filename: string,
  expiresInSeconds = 600,
): Promise<string> {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      ResponseContentDisposition: `attachment; filename="${filename}"`,
    }),
    { expiresIn: expiresInSeconds },
  );
}
