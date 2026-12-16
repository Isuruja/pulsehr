import assert from "node:assert/strict"
import test from "node:test"
import {
  cosineSimilarity,
  decryptFaceTemplate,
  encryptFaceTemplate,
  FACE_EMBEDDING_DIMENSIONS,
  FACE_EMBEDDING_VERSION,
  validateEmbeddingVector,
  validateLivenessTelemetry,
} from "../biometrics"

function makeUnitVector(seedOffset = 0): number[] {
  const vec = Array.from({ length: FACE_EMBEDDING_DIMENSIONS }, (_, i) =>
    Math.sin(i + 1 + seedOffset)
  )
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0))
  return vec.map((v) => v / norm)
}

test("encryptFaceTemplate & decryptFaceTemplate roundtrip with employee AAD", () => {
  const vec = makeUnitVector(0)
  const encrypted = encryptFaceTemplate(vec, "emp-123", FACE_EMBEDDING_VERSION)

  assert.ok(encrypted.startsWith("v1:"))

  const decrypted = decryptFaceTemplate(
    encrypted,
    "emp-123",
    FACE_EMBEDDING_VERSION
  )
  assert.ok(decrypted)
  assert.equal(decrypted.length, FACE_EMBEDDING_DIMENSIONS)
  assert.ok(cosineSimilarity(vec, decrypted) > 0.9999)

  // Cross-employee AAD tampering must fail
  assert.equal(
    decryptFaceTemplate(encrypted, "emp-other", FACE_EMBEDDING_VERSION),
    null
  )

  // Version mismatch must fail
  assert.equal(
    decryptFaceTemplate(encrypted, "emp-123", "pulsehr-face-v0"),
    null
  )
})

test("validateEmbeddingVector rejects invalid dimensions and zero vectors", () => {
  assert.equal(validateEmbeddingVector([1, 2, 3]), null)
  assert.equal(
    validateEmbeddingVector(new Array(FACE_EMBEDDING_DIMENSIONS).fill(0)),
    null
  )
  assert.equal(
    validateEmbeddingVector(new Array(FACE_EMBEDDING_DIMENSIONS).fill(NaN)),
    null
  )
  const valid = validateEmbeddingVector(makeUnitVector(2))
  assert.ok(valid)
  assert.equal(valid.length, FACE_EMBEDDING_DIMENSIONS)
})

test("validateLivenessTelemetry enforces quality, frame count, motion, and challenge match", () => {
  assert.equal(
    validateLivenessTelemetry(
      {
        frameCount: 6,
        motionScore: 0.032,
        qualityPassed: true,
        challengePassed: true,
        challengeType: "turn-left",
      },
      "turn-left"
    ).ok,
    true
  )

  // Rejects static image (motionScore too low)
  const staticRes = validateLivenessTelemetry(
    {
      frameCount: 6,
      motionScore: 0.001,
      qualityPassed: true,
      challengePassed: true,
      challengeType: "blink",
    },
    "blink"
  )
  assert.equal(staticRes.ok, false)

  // Rejects challenge mismatch
  const mismatchRes = validateLivenessTelemetry(
    {
      frameCount: 6,
      motionScore: 0.03,
      qualityPassed: true,
      challengePassed: true,
      challengeType: "nod",
    },
    "turn-right"
  )
  assert.equal(mismatchRes.ok, false)
})
