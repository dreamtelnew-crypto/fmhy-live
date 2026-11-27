<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { appearanceSettings } from '../composables/mirrorAppearance'

const canvasRef = ref<HTMLCanvasElement | null>(null)
let rafId = 0
let prefersReduced = false

function readBrandColor(): string {
  if (typeof document === 'undefined') return '#60a5fa'
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue('--vp-c-brand-1')
    .trim()
  return val || '#60a5fa'
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function startLoop() {
  stopLoop()
  if (typeof window === 'undefined' || prefersReduced) return
  const mode = appearanceSettings.value.animatedBg
  if (!mode || mode === 'none' || !appearanceSettings.value.wallpaperEnabled) {
    return
  }

  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  let width = 0
  let height = 0
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  const resize = () => {
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.max(1, Math.floor(width * dpr))
    canvas.height = Math.max(1, Math.floor(height * dpr))
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize, { passive: true })

  const stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.7 + Math.random() * 1.8,
    vx: (Math.random() - 0.5) * 0.25,
    vy: 0.15 + Math.random() * 0.45,
    alpha: 0.25 + Math.random() * 0.65
  }))

  const orbs = Array.from({ length: 18 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 22 + Math.random() * 68,
    vx: (Math.random() - 0.5) * 0.35,
    vy: (Math.random() - 0.5) * 0.35,
    alpha: 0.05 + Math.random() * 0.09
  }))

  const cols = Math.max(16, Math.floor(width / 24))
  const drops = Array.from({ length: cols }, () => Math.random() * height)
  let gridOffset = 0

  const renderFrame = () => {
    if (document.hidden) {
      rafId = requestAnimationFrame(renderFrame)
      return
    }

    const speed = appearanceSettings.value.animatedSpeed || 1
    const color = readBrandColor()
    ctx.clearRect(0, 0, width, height)

    if (mode === 'starfield') {
      ctx.fillStyle = color
      for (const s of stars) {
        s.x = (s.x + s.vx * speed + width) % width
        s.y = (s.y + s.vy * speed) % height
        ctx.globalAlpha = s.alpha
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (mode === 'bokeh') {
      ctx.fillStyle = color
      for (const o of orbs) {
        o.x = (o.x + o.vx * speed + width) % width
        o.y = (o.y + o.vy * speed + height) % height
        ctx.globalAlpha = o.alpha
        ctx.beginPath()
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (mode === 'matrix') {
      ctx.fillStyle = color
      ctx.font = '14px monospace'
      ctx.globalAlpha = 0.22
      const chars = '01FMHYABCDEF★⚡'
      for (let i = 0; i < drops.length; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)]
        ctx.fillText(ch, i * 24, drops[i])
        drops[i] =
          drops[i] > height && Math.random() > 0.94
            ? 0
            : drops[i] + 1.4 * speed
      }
    } else if (mode === 'grid') {
      ctx.strokeStyle = color
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.2
      const horizon = height * 0.42
      const vanishX = width * 0.5
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath()
        ctx.moveTo(vanishX + i * 24, horizon)
        ctx.lineTo(vanishX + i * (width * 0.28), height)
        ctx.stroke()
      }
      gridOffset = (gridOffset + 0.8 * speed) % 36
      for (let y = horizon; y < height; y += 22 + (y - horizon) * 0.14) {
        const lineY = y + gridOffset * ((y - horizon) / Math.max(1, height - horizon))
        ctx.beginPath()
        ctx.moveTo(0, lineY)
        ctx.lineTo(width, lineY)
        ctx.stroke()
      }
    }

    ctx.globalAlpha = 1
    rafId = requestAnimationFrame(renderFrame)
  }

  rafId = requestAnimationFrame(renderFrame)

  const cleanup = () => {
    window.removeEventListener('resize', resize)
  }
  ;(canvas as unknown as { __fmhyCleanup?: () => void }).__fmhyCleanup?.()
  ;(canvas as unknown as { __fmhyCleanup?: () => void }).__fmhyCleanup = cleanup
}

watch(
  () => [
    appearanceSettings.value.animatedBg,
    appearanceSettings.value.wallpaperEnabled
  ],
  () => {
    if (
      appearanceSettings.value.animatedBg === 'none' ||
      !appearanceSettings.value.wallpaperEnabled
    ) {
      stopLoop()
    } else {
      requestAnimationFrame(startLoop)
    }
  }
)

onMounted(() => {
  prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  startLoop()
})

onBeforeUnmount(() => {
  stopLoop()
  const canvas = canvasRef.value as unknown as { __fmhyCleanup?: () => void } | null
  canvas?.__fmhyCleanup?.()
})
</script>

<template>
  <canvas
    v-if="
      appearanceSettings.animatedBg !== 'none' &&
      appearanceSettings.wallpaperEnabled
    "
    ref="canvasRef"
    class="fmhy-live-canvas"
    aria-hidden="true"
  />
</template>

<style scoped>
.fmhy-live-canvas {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
</style>
