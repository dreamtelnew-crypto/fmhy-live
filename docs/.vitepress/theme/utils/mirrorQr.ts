// Dependency-free ISO/IEC 18004 QR Code generator (Byte mode, ECC Level L, Versions 1-20)
// Produces clean SVG paths scannable by mobile cameras without external requests.

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) {
    EXP[i] = EXP[i - 255]
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return EXP[LOG[a] + LOG[b]]
}

function rsGeneratorPoly(ecCount: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < ecCount; i++) {
    const next = new Uint8Array(poly.length + 1)
    const factor = EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], factor)
    }
    poly = next
  }
  return poly
}

function rsComputeEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount)
  const buffer = new Uint8Array(data.length + ecCount)
  buffer.set(data)
  for (let i = 0; i < data.length; i++) {
    const coef = buffer[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buffer[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return buffer.slice(data.length)
}

interface QrVersionSpec {
  version: number
  totalCodewords: number
  ecPerBlock: number
  blocksG1: number
  dataG1: number
  blocksG2: number
  dataG2: number
  alignments: number[]
}

// ISO/IEC 18004 ECC Level L specs for Versions 1..20 (supports up to 858 UTF-8 bytes)
const QR_VERSIONS: QrVersionSpec[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 7, blocksG1: 1, dataG1: 19, blocksG2: 0, dataG2: 0, alignments: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 10, blocksG1: 1, dataG1: 34, blocksG2: 0, dataG2: 0, alignments: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 15, blocksG1: 1, dataG1: 55, blocksG2: 0, dataG2: 0, alignments: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 20, blocksG1: 1, dataG1: 80, blocksG2: 0, dataG2: 0, alignments: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 26, blocksG1: 1, dataG1: 108, blocksG2: 0, dataG2: 0, alignments: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 18, blocksG1: 2, dataG1: 68, blocksG2: 0, dataG2: 0, alignments: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 20, blocksG1: 2, dataG1: 78, blocksG2: 0, dataG2: 0, alignments: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 24, blocksG1: 2, dataG1: 97, blocksG2: 0, dataG2: 0, alignments: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecPerBlock: 30, blocksG1: 2, dataG1: 116, blocksG2: 0, dataG2: 0, alignments: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecPerBlock: 18, blocksG1: 2, dataG1: 68, blocksG2: 2, dataG2: 69, alignments: [6, 28, 50] },
  { version: 11, totalCodewords: 404, ecPerBlock: 20, blocksG1: 4, dataG1: 81, blocksG2: 0, dataG2: 0, alignments: [6, 30, 54] },
  { version: 12, totalCodewords: 466, ecPerBlock: 24, blocksG1: 2, dataG1: 92, blocksG2: 2, dataG2: 93, alignments: [6, 32, 58] },
  { version: 13, totalCodewords: 532, ecPerBlock: 26, blocksG1: 4, dataG1: 107, blocksG2: 0, dataG2: 0, alignments: [6, 34, 62] },
  { version: 14, totalCodewords: 581, ecPerBlock: 30, blocksG1: 3, dataG1: 115, blocksG2: 1, dataG2: 116, alignments: [6, 26, 46, 66] },
  { version: 15, totalCodewords: 655, ecPerBlock: 22, blocksG1: 5, dataG1: 87, blocksG2: 1, dataG2: 88, alignments: [6, 26, 48, 70] },
  { version: 16, totalCodewords: 733, ecPerBlock: 24, blocksG1: 5, dataG1: 98, blocksG2: 1, dataG2: 99, alignments: [6, 26, 50, 74] },
  { version: 17, totalCodewords: 815, ecPerBlock: 28, blocksG1: 1, dataG1: 107, blocksG2: 5, dataG2: 108, alignments: [6, 30, 54, 78] },
  { version: 18, totalCodewords: 901, ecPerBlock: 30, blocksG1: 5, dataG1: 120, blocksG2: 1, dataG2: 121, alignments: [6, 30, 56, 82] },
  { version: 19, totalCodewords: 991, ecPerBlock: 28, blocksG1: 3, dataG1: 113, blocksG2: 4, dataG2: 114, alignments: [6, 30, 58, 86] },
  { version: 20, totalCodewords: 1085, ecPerBlock: 28, blocksG1: 3, dataG1: 107, blocksG2: 5, dataG2: 108, alignments: [6, 34, 62, 90] }
]

function dataCapacityBytes(spec: QrVersionSpec): number {
  const totalDataCw = spec.blocksG1 * spec.dataG1 + spec.blocksG2 * spec.dataG2
  const headerBits = 4 + (spec.version >= 10 ? 16 : 8)
  return Math.floor((totalDataCw * 8 - headerBits) / 8)
}

function chooseVersion(byteLen: number): QrVersionSpec | null {
  for (const spec of QR_VERSIONS) {
    if (byteLen <= dataCapacityBytes(spec)) return spec
  }
  return null
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const totalDataCw = spec.blocksG1 * spec.dataG1 + spec.blocksG2 * spec.dataG2
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1)
    }
  }

  // Mode indicator 0100 (Byte)
  pushBits(0b0100, 4)
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8)
  for (const b of bytes) pushBits(b, 8)

  const maxBits = totalDataCw * 8
  const term = Math.min(4, maxBits - bits.length)
  for (let i = 0; i < term; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const padBytes = [0xec, 0x11]
  let padIdx = 0
  while (bits.length < maxBits) {
    pushBits(padBytes[padIdx % 2], 8)
    padIdx++
  }

  const out = new Uint8Array(totalDataCw)
  for (let i = 0; i < totalDataCw; i++) {
    let val = 0
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b]
    }
    out[i] = val
  }
  return out
}

function interleaveBlocks(data: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  let offset = 0

  for (let i = 0; i < spec.blocksG1; i++) {
    const block = data.slice(offset, offset + spec.dataG1)
    offset += spec.dataG1
    dataBlocks.push(block)
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock))
  }
  for (let i = 0; i < spec.blocksG2; i++) {
    const block = data.slice(offset, offset + spec.dataG2)
    offset += spec.dataG2
    dataBlocks.push(block)
    ecBlocks.push(rsComputeEc(block, spec.ecPerBlock))
  }

  const out: number[] = []
  const maxDataLen = Math.max(spec.dataG1, spec.dataG2)
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) out.push(block[i])
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) {
      out.push(block[i])
    }
  }
  return new Uint8Array(out)
}

function drawFinder(
  modules: Uint8Array,
  reserved: Uint8Array,
  size: number,
  top: number,
  left: number
) {
  for (let dr = -1; dr <= 7; dr++) {
    for (let dc = -1; dc <= 7; dc++) {
      const r = top + dr
      const c = left + dc
      if (r < 0 || r >= size || c < 0 || c >= size) continue
      const idx = r * size + c
      reserved[idx] = 1
      const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
      const onRing = dr === 0 || dr === 6 || dc === 0 || dc === 6
      const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
      modules[idx] = inOuter && (onRing || inInner) ? 1 : 0
    }
  }
}

function drawAlignment(
  modules: Uint8Array,
  reserved: Uint8Array,
  size: number,
  centerR: number,
  centerC: number
) {
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const r = centerR + dr
      const c = centerC + dc
      const idx = r * size + c
      if (reserved[idx]) continue
    }
  }
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const idx = (centerR + dr) * size + (centerC + dc)
      reserved[idx] = 1
      const dist = Math.max(Math.abs(dr), Math.abs(dc))
      modules[idx] = dist === 0 || dist === 2 ? 1 : 0
    }
  }
}

function bchFormatBits(maskId: number): number {
  // ECC Level L = 0b01
  const data = (0b01 << 3) | (maskId & 0b111)
  let rem = data << 10
  const poly = 0b10100110111
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10)
  }
  return ((data << 10) | rem) ^ 0b101010000010010
}

function bchVersionBits(version: number): number {
  let rem = version << 12
  const poly = 0b1111100100101
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12)
  }
  return (version << 12) | rem
}

function applyFormatAndVersion(
  modules: Uint8Array,
  reserved: Uint8Array,
  size: number,
  version: number,
  maskId: number
) {
  const fmt = bchFormatBits(maskId)
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> i) & 1
    // Copy 1: around top-left finder (bits 0..5 vertical, 6..7 corner, 8..14 horizontal skipping timing col 6)
    if (i < 6) {
      modules[i * size + 8] = bit
      reserved[i * size + 8] = 1
    } else if (i < 8) {
      modules[(i + 1) * size + 8] = bit
      reserved[(i + 1) * size + 8] = 1
    } else if (i === 8) {
      modules[8 * size + 7] = bit
      reserved[8 * size + 7] = 1
    } else {
      modules[8 * size + (14 - i)] = bit
      reserved[8 * size + (14 - i)] = 1
    }

    // Copy 2: top-right horizontal (bits 0..7) and bottom-left vertical (bits 8..14)
    if (i < 8) {
      modules[8 * size + (size - 1 - i)] = bit
      reserved[8 * size + (size - 1 - i)] = 1
    } else {
      modules[(size + 7 - i) * size + 8] = bit
      reserved[(size + 7 - i) * size + 8] = 1
    }
  }

  // Fixed dark module
  const darkIdx = (size - 8) * size + 8
  modules[darkIdx] = 1
  reserved[darkIdx] = 1

  if (version >= 7) {
    const ver = bchVersionBits(version)
    for (let i = 0; i < 18; i++) {
      const bit = (ver >>> i) & 1
      const a = Math.floor(i / 3)
      const b = i % 3
      modules[a * size + (size - 11 + b)] = bit
      reserved[a * size + (size - 11 + b)] = 1
      modules[(size - 11 + b) * size + a] = bit
      reserved[(size - 11 + b) * size + a] = 1
    }
  }
}

function maskBit(maskId: number, r: number, c: number): boolean {
  switch (maskId) {
    case 0:
      return (r + c) % 2 === 0
    case 1:
      return r % 2 === 0
    case 2:
      return c % 3 === 0
    case 3:
      return (r + c) % 3 === 0
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0
    case 7:
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  }
}

function penaltyScore(modules: Uint8Array, size: number): number {
  let score = 0
  // Horizontal & vertical runs >= 5
  for (let r = 0; r < size; r++) {
    let runH = 1
    let runV = 1
    for (let c = 1; c < size; c++) {
      if (modules[r * size + c] === modules[r * size + c - 1]) runH++
      else {
        if (runH >= 5) score += 3 + (runH - 5)
        runH = 1
      }
      if (modules[c * size + r] === modules[(c - 1) * size + r]) runV++
      else {
        if (runV >= 5) score += 3 + (runV - 5)
        runV = 1
      }
    }
    if (runH >= 5) score += 3 + (runH - 5)
    if (runV >= 5) score += 3 + (runV - 5)
  }

  // 2x2 uniform blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r * size + c]
      if (
        modules[r * size + c + 1] === v &&
        modules[(r + 1) * size + c] === v &&
        modules[(r + 1) * size + c + 1] === v
      ) {
        score += 3
      }
    }
  }
  return score
}

export interface QrMatrix {
  version: number
  size: number
  modules: Uint8Array
}

export function generateQrMatrix(text: string): QrMatrix | null {
  const bytes = new TextEncoder().encode(text)
  const spec = chooseVersion(bytes.length)
  if (!spec) return null

  const size = spec.version * 4 + 17
  const baseModules = new Uint8Array(size * size)
  const reserved = new Uint8Array(size * size)

  drawFinder(baseModules, reserved, size, 0, 0)
  drawFinder(baseModules, reserved, size, 0, size - 7)
  drawFinder(baseModules, reserved, size, size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0
    if (!reserved[6 * size + i]) {
      baseModules[6 * size + i] = bit
      reserved[6 * size + i] = 1
    }
    if (!reserved[i * size + 6]) {
      baseModules[i * size + 6] = bit
      reserved[i * size + 6] = 1
    }
  }

  // Alignment patterns (skipping finder intersections)
  if (spec.alignments.length > 0) {
    for (const r of spec.alignments) {
      for (const c of spec.alignments) {
        const overlapsTopLeft = r <= 8 && c <= 8
        const overlapsTopRight = r <= 8 && c >= size - 9
        const overlapsBottomLeft = r >= size - 9 && c <= 8
        if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) continue
        drawAlignment(baseModules, reserved, size, r, c)
      }
    }
  }

  // Reserve format/version positions before placing data
  applyFormatAndVersion(baseModules, reserved, size, spec.version, 0)

  const dataCw = encodeDataCodewords(bytes, spec)
  const finalCw = interleaveBlocks(dataCw, spec)

  // Zigzag upward/downward placement skipping column 6
  let bitIndex = 0
  const totalBits = finalCw.length * 8
  let upward = true
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step
      for (const c of [col, col - 1]) {
        const idx = r * size + c
        if (reserved[idx]) continue
        let bit = 0
        if (bitIndex < totalBits) {
          bit = (finalCw[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1
          bitIndex++
        }
        baseModules[idx] = bit
      }
    }
    upward = !upward
  }

  let bestMask = 0
  let bestScore = Number.POSITIVE_INFINITY
  let bestModules = baseModules

  for (let mask = 0; mask < 8; mask++) {
    const candidate = new Uint8Array(baseModules)
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c
        if (!reserved[idx] && maskBit(mask, r, c)) {
          candidate[idx] ^= 1
        }
      }
    }
    applyFormatAndVersion(candidate, reserved, size, spec.version, mask)
    const score = penaltyScore(candidate, size)
    if (score < bestScore) {
      bestScore = score
      bestMask = mask
      bestModules = candidate
    }
  }

  // Keep bestMask referenced cleanly
  if (bestMask < 0) return null

  return {
    version: spec.version,
    size,
    modules: bestModules
  }
}

export function generateQrSvg(text: string, quietZone = 4): string | null {
  const qr = generateQrMatrix(text)
  if (!qr) return null
  const dim = qr.size + quietZone * 2
  const parts: string[] = []

  for (let r = 0; r < qr.size; r++) {
    let c = 0
    while (c < qr.size) {
      if (qr.modules[r * qr.size + c]) {
        const start = c
        while (c < qr.size && qr.modules[r * qr.size + c]) c++
        parts.push(`M${start + quietZone},${r + quietZone}h${c - start}v1h-${c - start}z`)
      } else {
        c++
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${parts.join('')}" fill="#000000"/></svg>`
}
