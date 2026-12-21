import { createHash, randomBytes } from "node:crypto";
import nacl from "tweetnacl";

// URL-safe, unambiguous alphabet (no look-alikes o/0, i/l/1) so an ID typed
// off a screenshot is hard to mistranscribe. 12 chars over 55 symbols is about
// 69 bits of entropy: random, non-sequential, not guessable.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";

export function generateCommunicationId(size = 12): string {
  // Rejection sampling keeps every symbol equally likely.
  const limit = 256 - (256 % ALPHABET.length);
  let id = "";
  while (id.length < size) {
    for (const b of randomBytes(size * 2)) {
      if (b < limit) id += ALPHABET[b % ALPHABET.length];
      if (id.length === size) break;
    }
  }
  return id;
}

export interface QrPayload {
  v: 1;
  id: string;
  h: string; // SHA-256 content hash (hex)
  s: string; // Ed25519 signature (base64)
}

function keys(): { secretKey: Uint8Array; publicKey: Uint8Array } {
  const priv = process.env.SIGNING_PRIVATE_KEY;
  const pub = process.env.SIGNING_PUBLIC_KEY;
  if (!priv || !pub) {
    throw new Error("SIGNING_PRIVATE_KEY / SIGNING_PUBLIC_KEY are not set.");
  }
  const secretKey = new Uint8Array(Buffer.from(priv, "base64"));
  const publicKey = new Uint8Array(Buffer.from(pub, "base64"));
  if (secretKey.length !== nacl.sign.secretKeyLength) {
    throw new Error("SIGNING_PRIVATE_KEY is not a valid Ed25519 secret key.");
  }
  return { secretKey, publicKey };
}

// FR-6/FR-7: hash the exact text recipients compare. Any edit breaks it.
export function hashContent(canonicalContent: string): string {
  return createHash("sha256").update(canonicalContent, "utf8").digest("hex");
}

export function sign(contentHash: string): string {
  const msg = new Uint8Array(Buffer.from(contentHash, "hex"));
  return Buffer.from(nacl.sign.detached(msg, keys().secretKey)).toString(
    "base64",
  );
}

export function verifySignature(contentHash: string, signature: string): boolean {
  try {
    return nacl.sign.detached.verify(
      new Uint8Array(Buffer.from(contentHash, "hex")),
      new Uint8Array(Buffer.from(signature, "base64")),
      keys().publicKey,
    );
  } catch {
    return false;
  }
}

export function publicKeyBase64(): string {
  return Buffer.from(keys().publicKey).toString("base64");
}

export function buildQrPayload(id: string, h: string, s: string): string {
  return JSON.stringify({ v: 1, id, h, s } satisfies QrPayload);
}
