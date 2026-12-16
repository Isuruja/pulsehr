import crypto from "node:crypto"

export const FACE_EMBEDDING_VERSION = "pulsehr-face-v1"
export const FACE_EMBEDDING_DIMENSIONS = 128
export const FACE_SIMILARITY_THRESHOLD = 0.82
export const MIN_LIVENESS_FRAMES = 4
export const MIN_LIVENESS_MOTION_SCORE = 0.015
export const MAX_PIN_FAILED_ATTEMPTS = 5
export const PIN_LOCKOUT_MINUTES = 15

export type FaceChallengeType = "blink" | "turn-left" | "turn-right" | "nod"

export interface LivenessTelemetry {
  frameCount: number
  motionScore: number
  qualityPassed: boolean
  challengePassed: boolean
  challengeType: FaceChallengeType
}

function resolveEncryptionKey(): Buffer {
  const configured = process.env.FACE_TEMPLATE_ENCRYPTION_KEY?.trim()
  if (configured) {
    if (/^[0-9a-fA-F]{64}$/.test(configured)) {
      return Buffer.from(configured, "hex")
    }
    return crypto.createHash("sha256").update(configured).digest()
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FACE_TEMPLATE_ENCRYPTION_KEY must be configured in production."
    )
  }

  const devSeed =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "pulsehr-local-dev-biometric-key"

  return crypto
    .createHash("sha256")
    .update(`pulsehr-dev-face-key:${devSeed}`)
    .digest()
}

export function validateEmbeddingVector(input: unknown): number[] | null {
  if (!Array.isArray(input) || input.length !== FACE_EMBEDDING_DIMENSIONS) {
    return null
  }

  const cleaned: number[] = []
  let sumSq = 0

  for (const val of input) {
    if (typeof val !== "number" || !Number.isFinite(val)) {
      return null
    }
    cleaned.push(val)
    sumSq += val * val
  }

  const norm = Math.sqrt(sumSq)
  if (!Number.isFinite(norm) || norm < 1e-6) {
    return null
  }

  return cleaned.map((v) => v / norm)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) {
    return 0
  }

  let dot = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  if (!Number.isFinite(denom) || denom < 1e-9) {
    return 0
  }

  return dot / denom
}

export function encryptFaceTemplate(
  embedding: number[],
  employeeId: string,
  version: string = FACE_EMBEDDING_VERSION
): string {
  const normalized = validateEmbeddingVector(embedding)
  if (!normalized) {
    throw new Error("Invalid face embedding vector.")
  }

  const key = resolveEncryptionKey()
  const iv = crypto.randomBytes(12)
  const aad = Buffer.from(`${employeeId}:${version}`, "utf8")
  const payload = Buffer.from(new Float32Array(normalized).buffer)

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  cipher.setAAD(aad)

  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()])
  const tag = cipher.getAuthTag()

  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`
}

export function decryptFaceTemplate(
  encryptedValue: string,
  employeeId: string,
  version: string = FACE_EMBEDDING_VERSION
): number[] | null {
  try {
    const parts = encryptedValue.split(":")
    if (parts.length !== 4 || parts[0] !== "v1") {
      return null
    }

    const [, ivHex, tagHex, dataHex] = parts
    const key = resolveEncryptionKey()
    const iv = Buffer.from(ivHex, "hex")
    const tag = Buffer.from(tagHex, "hex")
    const data = Buffer.from(dataHex, "hex")
    const aad = Buffer.from(`${employeeId}:${version}`, "utf8")

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
    decipher.setAAD(aad)
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
    if (decrypted.byteLength !== FACE_EMBEDDING_DIMENSIONS * 4) {
      return null
    }

    const floats = new Float32Array(
      decrypted.buffer,
      decrypted.byteOffset,
      FACE_EMBEDDING_DIMENSIONS
    )
    return validateEmbeddingVector(Array.from(floats))
  } catch {
    return null
  }
}

export function validateLivenessTelemetry(
  telemetry: LivenessTelemetry | undefined,
  expectedChallenge?: FaceChallengeType
): { ok: true } | { ok: false; reason: string } {
  if (!telemetry) {
    return {
      ok: false,
      reason: "Liveness telemetry is required for webcam verification.",
    }
  }

  if (!telemetry.qualityPassed) {
    return {
      ok: false,
      reason:
        "Face framing or lighting quality check failed. Ensure your face is centered and well-lit, or use PIN fallback.",
    }
  }

  if (
    !Number.isFinite(telemetry.frameCount) ||
    telemetry.frameCount < MIN_LIVENESS_FRAMES
  ) {
    return {
      ok: false,
      reason:
        "Insufficient live video frames captured. Keep the camera steady for 2 seconds and try again.",
    }
  }

  if (
    !Number.isFinite(telemetry.motionScore) ||
    telemetry.motionScore < MIN_LIVENESS_MOTION_SCORE
  ) {
    return {
      ok: false,
      reason:
        "No natural live motion detected (static image or frozen feed rejected). Try again or use PIN fallback.",
    }
  }

  if (expectedChallenge && telemetry.challengeType !== expectedChallenge) {
    return {
      ok: false,
      reason: "Liveness challenge mismatch. Request a fresh challenge and retry.",
    }
  }

  if (!telemetry.challengePassed) {
    return {
      ok: false,
      reason:
        "Liveness prompt was not completed in time. Follow the on-screen prompt or use PIN fallback.",
    }
  }

  return { ok: true }
}
