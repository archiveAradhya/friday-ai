import { useEffect, useRef } from 'react'

const MAX_DPR = 1.5
const TARGET_FRAME_MS = 1000 / 60
const REDUCED_FRAME_MS = 250

const waveformProfiles = {
  Idle: {
    amplitude: 0.16,
    glow: 0.24,
    speed: 0.42,
  },
  Listening: {
    amplitude: 0.62,
    glow: 0.5,
    speed: 0.9,
  },
  Processing: {
    amplitude: 0.42,
    glow: 0.46,
    speed: 1.2,
  },
  Speaking: {
    amplitude: 0.76,
    glow: 0.55,
    speed: 1.05,
  },
  Error: {
    amplitude: 0.3,
    glow: 0.36,
    speed: 0.64,
  },
}

const lerp = (from, to, amount) => from + (to - from) * amount

function VoiceWaveform({ status = 'Idle' }) {
  const canvasRef = useRef(null)
  const statusRef = useRef(status)
  const targetRef = useRef({ ...waveformProfiles.Idle })
  const visualRef = useRef({ ...waveformProfiles.Idle })

  useEffect(() => {
    statusRef.current = status
    const nextProfile = waveformProfiles[status] || waveformProfiles.Idle
    targetRef.current = nextProfile

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      visualRef.current = { ...nextProfile }
    }
  }, [status])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (!canvas || !context) {
      return undefined
    }

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let animationFrame = 0
    let width = 0
    let height = 0
    let pixelRatio = 1
    let lastDrawTime = 0
    let reducedMotion = reduceMotionQuery.matches

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.floor(width * pixelRatio)
      canvas.height = Math.floor(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    }

    const render = (now) => {
      if (document.hidden) {
        animationFrame = 0
        return
      }

      const frameMs = reducedMotion ? REDUCED_FRAME_MS : TARGET_FRAME_MS

      if (now - lastDrawTime < frameMs) {
        animationFrame = requestAnimationFrame(render)
        return
      }

      const visual = visualRef.current
      const target = targetRef.current
      const time = reducedMotion ? 0 : now * 0.001
      const bars = Math.max(28, Math.min(48, Math.floor(width / 10)))
      const centerY = height / 2
      const barGap = width / bars
      lastDrawTime = now

      if (!reducedMotion) {
        for (const key of Object.keys(visual)) {
          visual[key] = lerp(visual[key], target[key], 0.095)
        }
      }

      context.clearRect(0, 0, width, height)
      context.globalCompositeOperation = 'lighter'

      const axis = context.createLinearGradient(0, centerY, width, centerY)
      axis.addColorStop(0, 'rgba(251, 146, 60, 0)')
      axis.addColorStop(0.5, `rgba(34, 211, 238, ${0.05 + visual.glow * 0.12})`)
      axis.addColorStop(1, 'rgba(251, 146, 60, 0)')
      context.fillStyle = axis
      context.fillRect(0, centerY - 0.5, width, 1)

      for (let index = 0; index < bars; index += 1) {
        const progress = index / Math.max(1, bars - 1)
        const centerFalloff = Math.max(0.14, 1 - Math.abs(progress - 0.5) * 1.45)
        const waveA = Math.sin(time * visual.speed * 4 + index * 0.38)
        const waveB = Math.sin(time * visual.speed * 6.2 + index * 0.17)
        const heightScale = Math.max(0.08, (0.18 + Math.abs(waveA * 0.62 + waveB * 0.28)) * visual.amplitude)
        const barHeight = height * heightScale * centerFalloff
        const x = index * barGap + barGap * 0.5
        const alpha = 0.18 + visual.glow * 0.42 * centerFalloff
        const color = index % 11 === 0 ? '34, 211, 238' : `251, ${Math.round(144 + visual.glow * 70)}, 82`

        context.beginPath()
        context.moveTo(x, centerY - barHeight / 2)
        context.lineTo(x, centerY + barHeight / 2)
        context.lineWidth = Math.max(1, barGap * 0.16)
        context.lineCap = 'round'
        context.strokeStyle = `rgba(${color}, ${alpha})`
        context.shadowBlur = 5 + visual.glow * 10
        context.shadowColor = `rgba(${color}, 0.36)`
        context.stroke()
      }

      context.globalCompositeOperation = 'source-over'
      context.shadowBlur = 0
      animationFrame = requestAnimationFrame(render)
    }

    const schedule = () => {
      if (!animationFrame && !document.hidden) {
        animationFrame = requestAnimationFrame(render)
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(animationFrame)
        animationFrame = 0
      } else {
        schedule()
      }
    }

    const onMotionPreferenceChange = (event) => {
      reducedMotion = event.matches
      visualRef.current = { ...targetRef.current }
      resize()
      schedule()
    }

    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibilityChange)
    reduceMotionQuery.addEventListener('change', onMotionPreferenceChange)
    schedule()

    return () => {
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reduceMotionQuery.removeEventListener('change', onMotionPreferenceChange)
      cancelAnimationFrame(animationFrame)
    }
  }, [])

  return <canvas ref={canvasRef} className="voice-waveform" aria-hidden="true" />
}

export default VoiceWaveform
