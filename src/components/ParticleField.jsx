import { useEffect, useRef } from 'react'

const MAX_DPR = 1.5
const TARGET_FRAME_MS = 1000 / 60
const PARTICLE_MIN = 72
const PARTICLE_MAX = 96
const ENERGY_LINE_COUNT = 5

const stateVelocity = {
  Idle: 0.42,
  Listening: 0.76,
  Processing: 0.92,
  Speaking: 0.82,
  Error: 0.58,
}

const randomBetween = (min, max) => min + Math.random() * (max - min)

function getParticleCount(width, height, reducedMotion) {
  if (reducedMotion) {
    return PARTICLE_MIN
  }

  const areaCount = Math.round((width * height) / 12800)
  return Math.min(PARTICLE_MAX, Math.max(PARTICLE_MIN, areaCount))
}

function resetParticle(particle, width, height, fromEdge = false) {
  particle.x = Math.random() * width
  particle.y = fromEdge ? height + randomBetween(12, 72) : Math.random() * height
  particle.z = Math.random()
  particle.size = randomBetween(0.28, 0.96) + particle.z * 0.58
  particle.alpha = randomBetween(0.14, 0.48)
  particle.vx = randomBetween(-0.08, 0.08) * (0.5 + particle.z)
  particle.vy = -randomBetween(0.05, 0.22) * (0.38 + particle.z)
  particle.twinkle = Math.random() * Math.PI * 2
  particle.accent = Math.random() > 0.64 ? 'cyan' : 'orange'
}

function resetEnergyLine(line, width, height, fromEdge = false) {
  line.x = fromEdge ? randomBetween(-420, -120) : Math.random() * width
  line.y = randomBetween(height * 0.16, height * 0.82)
  line.length = randomBetween(220, 430)
  line.speed = randomBetween(0.035, 0.095)
  line.slope = randomBetween(-0.1, 0.1)
  line.alpha = randomBetween(0.055, 0.13)
  line.hue = Math.random() > 0.55 ? 'cyan' : 'orange'
}

function ParticleField({ status = 'Idle' }) {
  const canvasRef = useRef(null)
  const energyLinesRef = useRef([])
  const particlesRef = useRef([])
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 })
  const statusRef = useRef(status)

  useEffect(() => {
    statusRef.current = status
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
    let lastStepTime = performance.now()
    let reducedMotion = reduceMotionQuery.matches

    const drawBackgroundBase = () => {
      const base = context.createLinearGradient(0, 0, width, height)
      base.addColorStop(0, '#081321')
      base.addColorStop(0.36, '#040a15')
      base.addColorStop(0.72, '#020511')
      base.addColorStop(1, '#010309')
      context.fillStyle = base
      context.fillRect(0, 0, width, height)
    }

    const drawBackgroundGlow = (time, boost) => {
      const glows = [
        {
          alpha: 0.118 + boost * 0.018,
          color: '251, 146, 60',
          radius: Math.max(width, height) * 0.78,
          x: width * (0.43 + Math.sin(time * 0.11) * 0.018),
          y: height * 0.47,
        },
        {
          alpha: 0.072 + boost * 0.012,
          color: '245, 158, 11',
          radius: Math.max(width, height) * 0.58,
          x: width * 0.24,
          y: height * 0.7,
        },
        {
          alpha: 0.078,
          color: '34, 211, 238',
          radius: Math.max(width, height) * 0.66,
          x: width * (0.68 + Math.sin(time * 0.14) * 0.018),
          y: height * 0.38,
        },
      ]

      for (const glowSource of glows) {
        const glow = context.createRadialGradient(
          glowSource.x,
          glowSource.y,
          0,
          glowSource.x,
          glowSource.y,
          glowSource.radius,
        )
        glow.addColorStop(0, `rgba(${glowSource.color}, ${glowSource.alpha})`)
        glow.addColorStop(0.44, `rgba(${glowSource.color}, ${glowSource.alpha * 0.38})`)
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
        context.fillStyle = glow
        context.fillRect(0, 0, width, height)
      }
    }

    const drawConstellationLinks = (time, boost) => {
      const particles = particlesRef.current
      const sampleCount = Math.min(30, particles.length)
      const threshold = Math.min(150, Math.max(72, Math.min(width, height) * 0.11))
      let links = 0

      context.save()
      context.globalCompositeOperation = 'screen'
      context.lineWidth = 0.42

      for (let index = 0; index < sampleCount && links < 18; index += 1) {
        const first = particles[index]

        for (let next = index + 1; next < sampleCount && links < 18; next += 1) {
          const second = particles[next]
          const dx = first.x - second.x
          const dy = first.y - second.y
          const distance = Math.hypot(dx, dy)

          if (distance > threshold) {
            continue
          }

          const alpha = (1 - distance / threshold) * (0.024 + boost * 0.014)
          const color =
            first.accent === 'cyan' || second.accent === 'cyan'
              ? '34, 211, 238'
              : '251, 146, 60'

          context.beginPath()
          context.moveTo(first.x, first.y)
          context.lineTo(second.x, second.y)
          context.strokeStyle = `rgba(${color}, ${alpha * (0.8 + Math.sin(time + links) * 0.2)})`
          context.stroke()
          links += 1
        }
      }

      context.restore()
    }

    const drawEnergyLines = (time, boost, delta) => {
      context.save()
      context.globalCompositeOperation = 'lighter'
      context.lineCap = 'round'

      for (const line of energyLinesRef.current) {
        if (!reducedMotion) {
          line.x += line.speed * boost * delta
          line.y += Math.sin(time * 0.45 + line.x * 0.01) * 0.02 * boost * delta

          if (line.x > width + line.length + 80) {
            resetEnergyLine(line, width, height, true)
          }
        }

        const color = line.hue === 'cyan' ? '34, 211, 238' : '251, 146, 60'
        const endX = line.x + line.length
        const endY = line.y + line.length * line.slope
        const gradient = context.createLinearGradient(line.x, line.y, endX, endY)
        gradient.addColorStop(0, `rgba(${color}, 0)`)
        gradient.addColorStop(0.42, `rgba(${color}, ${line.alpha})`)
        gradient.addColorStop(1, `rgba(${color}, 0)`)

        context.beginPath()
        context.moveTo(line.x, line.y)
        context.lineTo(endX, endY)
        context.lineWidth = line.hue === 'cyan' ? 0.65 : 0.82
        context.strokeStyle = gradient
        context.shadowBlur = 4
        context.shadowColor = `rgba(${color}, 0.24)`
        context.stroke()
      }

      context.restore()
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.floor(width * pixelRatio)
      canvas.height = Math.floor(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      const count = getParticleCount(width, height, reducedMotion)
      particlesRef.current = Array.from({ length: count }, () => {
        const particle = {}
        resetParticle(particle, width, height)
        return particle
      })

      energyLinesRef.current = Array.from(
        { length: reducedMotion ? 4 : ENERGY_LINE_COUNT },
        () => {
          const line = {}
          resetEnergyLine(line, width, height)
          return line
        },
      )
    }

    const render = (now) => {
      if (document.hidden) {
        animationFrame = 0
        return
      }

      if (!reducedMotion && now - lastDrawTime < TARGET_FRAME_MS) {
        animationFrame = requestAnimationFrame(render)
        return
      }

      const delta = reducedMotion ? 0 : Math.min(2, (now - lastStepTime) / TARGET_FRAME_MS)
      const time = now * 0.001
      const boost = stateVelocity[statusRef.current] || stateVelocity.Idle
      const pointer = pointerRef.current
      lastStepTime = now
      lastDrawTime = now

      pointer.x += (pointer.tx - pointer.x) * 0.035
      pointer.y += (pointer.ty - pointer.y) * 0.035

      context.clearRect(0, 0, width, height)
      drawBackgroundBase()
      drawBackgroundGlow(time, boost)
      drawEnergyLines(time, boost, delta)
      drawConstellationLinks(time, boost)

      context.globalCompositeOperation = 'lighter'

      for (const particle of particlesRef.current) {
        if (!reducedMotion) {
          particle.twinkle += (0.006 + particle.z * 0.012) * delta
          particle.x += (particle.vx + pointer.x * particle.z * 0.05) * boost * delta
          particle.y += (particle.vy + pointer.y * particle.z * 0.012) * boost * delta

          if (particle.y < -56 || particle.x < -64 || particle.x > width + 64) {
            resetParticle(particle, width, height, true)
          }
        }

        const twinkle = 0.72 + Math.sin(particle.twinkle + time * (0.3 + particle.z)) * 0.28
        const alpha = particle.alpha * twinkle * (0.76 + boost * 0.22)
        const size = particle.size * (0.86 + particle.z * 1.2)
        const color =
          particle.accent === 'cyan'
            ? `34, ${Math.round(190 + particle.z * 48)}, 238`
            : `251, ${Math.round(118 + particle.z * 84)}, 36`

        context.beginPath()
        context.fillStyle = `rgba(${color}, ${alpha})`
        context.shadowBlur = particle.accent === 'cyan' ? 6 : 7 + particle.z * 8
        context.shadowColor =
          particle.accent === 'cyan'
            ? 'rgba(34, 211, 238, 0.42)'
            : 'rgba(251, 146, 60, 0.42)'
        context.arc(particle.x, particle.y, size, 0, Math.PI * 2)
        context.fill()
      }

      context.globalCompositeOperation = 'source-over'
      context.shadowBlur = 0

      if (!reducedMotion) {
        animationFrame = requestAnimationFrame(render)
      }
    }

    const schedule = () => {
      if (!animationFrame && !document.hidden) {
        lastStepTime = performance.now()
        animationFrame = requestAnimationFrame(render)
      }
    }

    const onPointerMove = (event) => {
      if (reducedMotion) {
        return
      }

      pointerRef.current.tx = (event.clientX / Math.max(1, width) - 0.5) * 2
      pointerRef.current.ty = (event.clientY / Math.max(1, height) - 0.5) * 2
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
      resize()

      if (reducedMotion) {
        cancelAnimationFrame(animationFrame)
        animationFrame = 0
        render(performance.now())
      } else {
        schedule()
      }
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
    reduceMotionQuery.addEventListener('change', onMotionPreferenceChange)

    if (reducedMotion) {
      render(performance.now())
    } else {
      schedule()
    }

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      reduceMotionQuery.removeEventListener('change', onMotionPreferenceChange)
      cancelAnimationFrame(animationFrame)
    }
  }, [])

  return <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />
}

export default ParticleField
