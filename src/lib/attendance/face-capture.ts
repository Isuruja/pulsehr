import type {
  FaceChallengeType,
  LivenessTelemetry,
} from "@/lib/attendance/biometrics"

const CAPTURE_SIZE = 64
const GRID_SIZE = 8
const EMBEDDING_DIMS = 128
const BURST_FRAMES = 6
const FRAME_INTERVAL_MS = 220

export interface CapturedFacePayload {
  embedding: number[]
  liveness: LivenessTelemetry
}

export function getChallengeInstruction(challengeType: FaceChallengeType): string {
  switch (challengeType) {
    case "blink":
      return "Blink naturally once or twice while looking at the camera"
    case "turn-left":
      return "Slightly turn your head left, then look back"
    case "turn-right":
      return "Slightly turn your head right, then look back"
    case "nod":
      return "Give a slight nod while facing the camera"
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function extractFrameMetrics(gray: Float32Array) {
  let sum = 0
  let sumSq = 0
  let weightedX = 0
  let weightedY = 0
  let roiCount = 0

  // Center ROI [16..48) x [16..48)
  for (let y = 16; y < 48; y += 1) {
    for (let x = 16; x < 48; x += 1) {
      const val = gray[y * CAPTURE_SIZE + x]
      sum += val
      sumSq += val * val
      weightedX += x * val
      weightedY += y * val
      roiCount += 1
    }
  }

  const mean = sum / roiCount
  const variance = Math.max(0, sumSq / roiCount - mean * mean)
  const stdDev = Math.sqrt(variance)
  const cx = sum > 0 ? weightedX / sum : 32
  const cy = sum > 0 ? weightedY / sum : 32

  return { mean, stdDev, cx, cy }
}

function computeEmbeddingFromGray(gray: Float32Array): number[] {
  const embedding = new Array<number>(EMBEDDING_DIMS).fill(0)
  const roiStart = 16
  const cellSize = 4 // 32 / 8 = 4px per grid cell

  // First 64 dimensions: zero-mean normalized 8x8 block luminance
  let roiMean = 0
  for (let y = roiStart; y < roiStart + 32; y += 1) {
    for (let x = roiStart; x < roiStart + 32; x += 1) {
      roiMean += gray[y * CAPTURE_SIZE + x]
    }
  }
  roiMean /= 32 * 32

  for (let gy = 0; gy < GRID_SIZE; gy += 1) {
    for (let gx = 0; gx < GRID_SIZE; gx += 1) {
      let blockSum = 0
      let gradSum = 0

      for (let dy = 0; dy < cellSize; dy += 1) {
        for (let dx = 0; dx < cellSize; dx += 1) {
          const px = roiStart + gx * cellSize + dx
          const py = roiStart + gy * cellSize + dy
          const idx = py * CAPTURE_SIZE + px

          blockSum += gray[idx] - roiMean

          const gxVal = gray[idx + 1] - gray[idx - 1]
          const gyVal = gray[idx + CAPTURE_SIZE] - gray[idx - CAPTURE_SIZE]
          gradSum += Math.sqrt(gxVal * gxVal + gyVal * gyVal)
        }
      }

      const cellCount = cellSize * cellSize
      const cellIdx = gy * GRID_SIZE + gx
      embedding[cellIdx] = blockSum / (cellCount * 255)
      embedding[64 + cellIdx] = gradSum / (cellCount * 255)
    }
  }

  let normSq = 0
  for (let i = 0; i < EMBEDDING_DIMS; i += 1) {
    normSq += embedding[i] * embedding[i]
  }
  const norm = Math.sqrt(normSq) || 1
  return embedding.map((v) => v / norm)
}

/**
 * Captures a short in-memory burst of frames from the active webcam video element,
 * evaluates liveness motion/quality, and returns a normalized 128-D face descriptor.
 * Never persists raw images or data URLs.
 */
export async function captureFaceBurst(
  video: HTMLVideoElement,
  challengeType: FaceChallengeType = "blink"
): Promise<CapturedFacePayload> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error("Camera feed is not ready yet. Wait a moment and try again.")
  }

  const canvas = document.createElement("canvas")
  canvas.width = CAPTURE_SIZE
  canvas.height = CAPTURE_SIZE
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) {
    throw new Error("Unable to initialize in-memory frame processor.")
  }

  const frames: Float32Array[] = []
  const cxs: number[] = []
  const cys: number[] = []
  let goodQualityFrames = 0

  try {
    for (let i = 0; i < BURST_FRAMES; i += 1) {
      ctx.drawImage(video, 0, 0, CAPTURE_SIZE, CAPTURE_SIZE)
      const imgData = ctx.getImageData(0, 0, CAPTURE_SIZE, CAPTURE_SIZE).data
      const gray = new Float32Array(CAPTURE_SIZE * CAPTURE_SIZE)

      for (let p = 0; p < gray.length; p += 1) {
        const offset = p * 4
        gray[p] =
          0.299 * imgData[offset] +
          0.587 * imgData[offset + 1] +
          0.114 * imgData[offset + 2]
      }

      const metrics = extractFrameMetrics(gray)
      if (
        metrics.mean >= 22 &&
        metrics.mean <= 238 &&
        metrics.stdDev >= 8
      ) {
        goodQualityFrames += 1
      }

      frames.push(gray)
      cxs.push(metrics.cx)
      cys.push(metrics.cy)

      if (i < BURST_FRAMES - 1) {
        await sleep(FRAME_INTERVAL_MS)
      }
    }

    // Compute inter-frame motion score across consecutive frames
    let totalDiff = 0
    for (let f = 1; f < frames.length; f += 1) {
      const prev = frames[f - 1]
      const curr = frames[f]
      let frameDiff = 0
      for (let p = 0; p < curr.length; p += 1) {
        frameDiff += Math.abs(curr[p] - prev[p]) / 255
      }
      totalDiff += frameDiff / curr.length
    }
    const motionScore = frames.length > 1 ? totalDiff / (frames.length - 1) : 0

    // Average grayscale frame for stable descriptor
    const avgGray = new Float32Array(CAPTURE_SIZE * CAPTURE_SIZE)
    for (const frame of frames) {
      for (let p = 0; p < avgGray.length; p += 1) {
        avgGray[p] += frame[p] / frames.length
      }
    }

    const qualityPassed = goodQualityFrames >= Math.ceil(BURST_FRAMES / 2)
    const cxSpan = Math.max(...cxs) - Math.min(...cxs)
    const cySpan = Math.max(...cys) - Math.min(...cys)

    let challengePassed = motionScore >= 0.015
    if (challengeType === "turn-left" || challengeType === "turn-right") {
      challengePassed = motionScore >= 0.015 || cxSpan >= 0.12
    } else if (challengeType === "nod") {
      challengePassed = motionScore >= 0.015 || cySpan >= 0.12
    }

    const embedding = computeEmbeddingFromGray(avgGray)

    return {
      embedding,
      liveness: {
        frameCount: frames.length,
        motionScore: Number(motionScore.toFixed(4)),
        qualityPassed,
        challengePassed,
        challengeType,
      },
    }
  } finally {
    ctx.clearRect(0, 0, CAPTURE_SIZE, CAPTURE_SIZE)
  }
}
