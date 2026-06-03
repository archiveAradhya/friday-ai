import { useEffect, useRef } from 'react'

const MAX_DPR = 1.5
const TARGET_FRAME_MS = 1000 / 60
const REDUCED_FRAME_MS = 250

const profiles = {
  Idle: {
    arcAlpha: 0.86,
    core: 0.54,
    particleAlpha: 0.82,
    scale: 1,
    speed: 0.46,
  },
  Listening: {
    arcAlpha: 1,
    core: 0.62,
    particleAlpha: 0.86,
    scale: 1.04,
    speed: 0.82,
  },
  Processing: {
    arcAlpha: 1.08,
    core: 0.68,
    particleAlpha: 0.94,
    scale: 1.06,
    speed: 1.04,
  },
  Speaking: {
    arcAlpha: 1.04,
    core: 0.64,
    particleAlpha: 0.92,
    scale: 1.04,
    speed: 0.9,
  },
  Error: {
    arcAlpha: 0.76,
    core: 0.48,
    particleAlpha: 0.7,
    scale: 0.98,
    speed: 0.58,
  },
}

const lerp = (from, to, amount) => from + (to - from) * amount
const randomBetween = (min, max) => min + Math.random() * (max - min)

function createOrbParticle() {
  return {
    accent: Math.random() > 0.64 ? 'cyan' : 'orange',
    angle: Math.random() * Math.PI * 2,
    depth: randomBetween(0.2, 1),
    lane: randomBetween(0.45, 1.62),
    offset: Math.random() * Math.PI * 2,
    size: randomBetween(0.38, 1.42),
    speed: randomBetween(0.0008, 0.0028),
    tilt: randomBetween(0.52, 0.82),
  }
}

function createStream() {
  return {
    angle: Math.random() * Math.PI * 2,
    hue: Math.random() > 0.62 ? 'cyan' : 'orange',
    lane: randomBetween(0.72, 1.52),
    length: randomBetween(0.08, 0.18),
    speed: randomBetween(0.00055, 0.0017),
    width: randomBetween(0.58, 1.22),
  }
}

function createFragment() {
  return {
    accent: Math.random() > 0.62 ? 'cyan' : 'orange',
    angle: Math.random() * Math.PI * 2,
    alpha: randomBetween(0.16, 0.38),
    lane: randomBetween(0.9, 1.74),
    phase: Math.random() * Math.PI * 2,
    size: randomBetween(4.2, 11.2),
    speed: randomBetween(0.00045, 0.0013),
    spin: randomBetween(-0.018, 0.018),
    tilt: randomBetween(0.48, 0.76),
  }
}

function HologramOrb({ status = 'Idle' }) {
  const canvasRef = useRef(null)
  const fragmentsRef = useRef([])
  const particlesRef = useRef([])
  const streamsRef = useRef([])
  const statusRef = useRef(status)
  const targetRef = useRef({ ...profiles.Idle })
  const visualRef = useRef({ ...profiles.Idle })

  useEffect(() => {
    statusRef.current = status
    const nextProfile = profiles[status] || profiles.Idle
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
    let centerX = 0
    let centerY = 0
    let radius = 0
    let pixelRatio = 1
    let lastDrawTime = 0
    let lastStepTime = performance.now()
    let reducedMotion = reduceMotionQuery.matches

    const drawArc = (arcRadius, yScale, rotation, start, span, alpha, lineWidth, color) => {
      context.save()
      context.translate(centerX, centerY)
      context.rotate(rotation)
      context.scale(1, yScale)
      context.beginPath()
      context.arc(0, 0, arcRadius, start, start + span)
      context.lineCap = 'round'
      context.lineWidth = Math.max(1.65, lineWidth * 1.72)
      context.strokeStyle = `rgba(${color}, ${Math.min(0.92, alpha * 1.8)})`
      context.shadowBlur = 7
      context.shadowColor = `rgba(${color}, 0.46)`
      context.stroke()
      context.restore()
    }

    const drawAmbient = (time, visual) => {
      const glowRadius = radius * 1.34
      const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, glowRadius)
      glow.addColorStop(0, `rgba(255, 237, 213, ${0.004 * visual.core})`)
      glow.addColorStop(0.22, `rgba(251, 146, 60, ${0.014 + visual.arcAlpha * 0.028})`)
      glow.addColorStop(0.55, `rgba(251, 146, 60, ${0.01 + visual.arcAlpha * 0.018})`)
      glow.addColorStop(0.76, `rgba(34, 211, 238, ${0.008 + visual.arcAlpha * 0.014})`)
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      context.fillStyle = glow
      context.fillRect(centerX - glowRadius, centerY - glowRadius, glowRadius * 2, glowRadius * 2)

      const orangeX = centerX + Math.cos(time * 0.38) * radius * 0.36
      const orangeY = centerY + Math.sin(time * 0.31) * radius * 0.24
      const smallGlowRadius = radius * 0.82
      const smallGlow = context.createRadialGradient(orangeX, orangeY, 0, orangeX, orangeY, smallGlowRadius)
      smallGlow.addColorStop(0, `rgba(251, 146, 60, ${0.016 + visual.arcAlpha * 0.032})`)
      smallGlow.addColorStop(0.54, `rgba(34, 211, 238, ${0.008 + visual.arcAlpha * 0.018})`)
      smallGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      context.fillStyle = smallGlow
      context.fillRect(
        orangeX - smallGlowRadius,
        orangeY - smallGlowRadius,
        smallGlowRadius * 2,
        smallGlowRadius * 2,
      )
    }

    const drawShells = (time, visual) => {
      for (let index = 0; index < 18; index += 1) {
        const direction = index % 2 ? -1 : 1
        const shellRadius = radius * visual.scale * (0.58 + index * 0.078)
        const yScale = 0.48 + ((index * 13) % 24) / 100
        const rotation = time * visual.speed * direction * (0.08 + index * 0.012) + index * 0.54
        const start = time * visual.speed * direction * 0.46 + index * 0.8
        const span = Math.PI * (0.09 + ((index * 7) % 5) * 0.015)
        const alpha = (0.25 + visual.arcAlpha * 0.34) * (1 - index / 23)
        const color = index % 5 === 2 ? '34, 211, 238' : '251, 178, 84'

        drawArc(shellRadius, yScale, rotation, start, span, alpha, 1.15 + (index % 3) * 0.32, color)
      }
    }

    const drawOrbitLayers = (time, visual) => {
      context.save()
      context.translate(centerX, centerY)
      context.globalCompositeOperation = 'lighter'
      context.lineCap = 'round'

      for (let layer = 0; layer < 3; layer += 1) {
        const direction = layer % 2 ? -1 : 1
        const color = layer === 1 ? '34, 211, 238' : '253, 186, 116'
        const orbitRadius = radius * visual.scale * (0.52 + layer * 0.29)
        const yScale = 0.54 + layer * 0.08
        const rotation = time * visual.speed * direction * (0.16 + layer * 0.045) + layer * 0.84
        const dash = orbitRadius * (0.12 + layer * 0.025)
        const gap = orbitRadius * (0.24 + layer * 0.035)

        context.save()
        context.rotate(rotation)
        context.scale(1, yScale)
        context.setLineDash([dash, gap])
        context.lineDashOffset = -time * visual.speed * direction * 28
        context.beginPath()
        context.arc(0, 0, orbitRadius, 0, Math.PI * 2)
        context.lineWidth = layer === 1 ? 1.85 : 2.05
        context.strokeStyle = `rgba(${color}, ${0.18 + visual.arcAlpha * 0.23})`
        context.shadowBlur = 7
        context.shadowColor = `rgba(${color}, 0.44)`
        context.stroke()
        context.restore()
      }

      context.setLineDash([])
      context.restore()
    }

    const drawStreams = (time, visual, delta) => {
      context.save()
      context.translate(centerX, centerY)
      context.scale(1, 0.68)
      context.globalCompositeOperation = 'lighter'

      for (const stream of streamsRef.current) {
        if (!reducedMotion) {
          stream.angle += stream.speed * visual.speed * delta
        }

        const color = stream.hue === 'cyan' ? '34, 211, 238' : '253, 186, 116'
        const laneRadius = radius * visual.scale * stream.lane
        const start = stream.angle + Math.sin(time + stream.lane) * 0.05
        const end = start + stream.length

        context.beginPath()
        context.arc(0, 0, laneRadius, start, end)
        context.lineWidth = Math.max(1.75, stream.width * 1.86)
        context.lineCap = 'round'
        context.strokeStyle = `rgba(${color}, ${0.34 + visual.arcAlpha * 0.3})`
        context.shadowBlur = 7
        context.shadowColor = `rgba(${color}, 0.44)`
        context.stroke()
      }

      context.restore()
    }

    const drawEnergyStrands = (time, visual) => {
      context.save()
      context.translate(centerX, centerY)
      context.globalCompositeOperation = 'lighter'
      context.lineCap = 'round'

      for (let strand = 0; strand < 12; strand += 1) {
        const direction = strand % 2 ? -1 : 1
        const baseAngle = time * visual.speed * 0.2 * direction + (Math.PI * 2 * strand) / 12
        const color = strand % 3 === 1 ? '34, 211, 238' : '253, 186, 116'
        const inner = radius * visual.scale * (0.16 + (strand % 3) * 0.035)
        const mid = radius * visual.scale * (0.46 + Math.sin(time * 0.8 + strand) * 0.04)
        const outer = radius * visual.scale * (0.92 + (strand % 4) * 0.08)
        const skew = 0.62 + ((strand * 11) % 18) / 100

        const startX = Math.cos(baseAngle) * inner
        const startY = Math.sin(baseAngle) * inner * skew
        const midAngle = baseAngle + direction * (0.46 + Math.sin(time + strand) * 0.08)
        const endAngle = baseAngle + direction * (0.9 + Math.cos(time * 0.7 + strand) * 0.12)

        context.beginPath()
        context.moveTo(startX, startY)
        context.quadraticCurveTo(
          Math.cos(midAngle) * mid,
          Math.sin(midAngle) * mid * skew,
          Math.cos(endAngle) * outer,
          Math.sin(endAngle) * outer * skew,
        )
        context.lineWidth = strand % 3 === 1 ? 1.45 : 1.75
        context.strokeStyle = `rgba(${color}, ${0.13 + visual.arcAlpha * 0.2})`
        context.shadowBlur = 6
        context.shadowColor = `rgba(${color}, 0.34)`
        context.stroke()
      }

      context.restore()
    }

    const drawParticles = (time, visual, delta) => {
      context.globalCompositeOperation = 'lighter'

      for (const particle of particlesRef.current) {
        if (!reducedMotion) {
          particle.angle += particle.speed * visual.speed * delta
          particle.offset += 0.002 * visual.speed * delta
        }

        const drift = Math.sin(time * 0.74 + particle.offset) * radius * 0.025
        const laneRadius = radius * particle.lane * visual.scale + drift
        const x = centerX + Math.cos(particle.angle) * laneRadius
        const y = centerY + Math.sin(particle.angle * particle.tilt + particle.offset) * laneRadius * 0.66
        const depth = 0.54 + particle.depth * 0.76
        const color =
          particle.accent === 'cyan'
            ? `34, ${Math.round(192 + particle.depth * 42)}, 238`
            : `251, ${Math.round(126 + particle.depth * 78)}, 46`
        const alpha = (0.26 + particle.depth * 0.5) * visual.particleAlpha

        context.beginPath()
        context.fillStyle = `rgba(${color}, ${alpha})`
        context.shadowBlur = particle.accent === 'cyan' ? 4 : 5 + particle.depth * 5
        context.shadowColor =
          particle.accent === 'cyan'
            ? 'rgba(34, 211, 238, 0.34)'
            : 'rgba(251, 146, 60, 0.38)'
        context.arc(x, y, particle.size * depth, 0, Math.PI * 2)
        context.fill()
      }
    }

    const drawFragments = (time, visual, delta) => {
      context.save()
      context.translate(centerX, centerY)
      context.scale(1, 0.7)
      context.globalCompositeOperation = 'lighter'

      for (const fragment of fragmentsRef.current) {
        if (!reducedMotion) {
          fragment.angle += fragment.speed * visual.speed * delta
          fragment.phase += fragment.spin * visual.speed * delta
        }

        const laneRadius = radius * fragment.lane * visual.scale
        const x = Math.cos(fragment.angle) * laneRadius
        const y = Math.sin(fragment.angle * fragment.tilt + fragment.phase) * laneRadius
        const color = fragment.accent === 'cyan' ? '34, 211, 238' : '253, 186, 116'
        const alpha = fragment.alpha * visual.particleAlpha
        const fragmentWidth = fragment.size
        const fragmentHeight = fragment.size * 0.38

        context.save()
        context.translate(x, y)
        context.rotate(fragment.phase + fragment.angle * 0.25)
        context.beginPath()
        context.moveTo(-fragmentWidth * 0.5, -fragmentHeight * 0.5)
        context.lineTo(fragmentWidth * 0.5, -fragmentHeight * 0.18)
        context.lineTo(fragmentWidth * 0.18, fragmentHeight * 0.58)
        context.closePath()
        context.fillStyle = `rgba(${color}, ${alpha})`
        context.strokeStyle = `rgba(${color}, ${Math.min(0.88, alpha * 1.35)})`
        context.lineWidth = 0.72
        context.shadowBlur = fragment.accent === 'cyan' ? 5 : 6
        context.shadowColor = `rgba(${color}, 0.38)`
        context.fill()
        context.stroke()
        context.restore()
      }

      context.restore()
    }

    const drawGeometry = (time, visual) => {
      const geometryRadius = radius * visual.scale * 0.45
      context.save()
      context.translate(centerX, centerY)
      context.globalCompositeOperation = 'lighter'

      for (let ring = 0; ring < 4; ring += 1) {
        const sides = ring === 1 ? 3 : ring === 2 ? 8 : 6
        const ringRadius = geometryRadius * (0.34 + ring * 0.2)
        const rotation = time * visual.speed * (ring % 2 ? -0.32 : 0.24) + ring * Math.PI * 0.18
        const color = ring === 1 ? '34, 211, 238' : '253, 186, 116'

        context.beginPath()
        for (let point = 0; point <= sides; point += 1) {
          const angle = rotation + (Math.PI * 2 * point) / sides
          const x = Math.cos(angle) * ringRadius
          const y = Math.sin(angle) * ringRadius

          if (point === 0) {
            context.moveTo(x, y)
          } else {
            context.lineTo(x, y)
          }
        }
        context.lineWidth = ring === 3 ? 2.25 : 1.8
        context.strokeStyle = `rgba(${color}, ${Math.min(0.9, 0.34 + visual.core * 0.58)})`
        context.shadowBlur = 7
        context.shadowColor = `rgba(${color}, 0.46)`
        context.stroke()
      }

      for (let ray = 0; ray < 16; ray += 1) {
        const angle = time * visual.speed * 0.18 + (Math.PI * 2 * ray) / 16
        const inner = geometryRadius * 0.14
        const outer = geometryRadius * (0.98 + Math.sin(time * 0.9 + ray) * 0.08)
        const color = ray % 4 === 0 ? '34, 211, 238' : '253, 186, 116'

        context.beginPath()
        context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
        context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
        context.lineWidth = 1.7
        context.strokeStyle = `rgba(${color}, ${0.16 + visual.core * 0.28})`
        context.shadowBlur = 5
        context.shadowColor = `rgba(${color}, 0.34)`
        context.stroke()
      }

      context.beginPath()
      for (let point = 0; point <= 6; point += 1) {
        const angle = -time * visual.speed * 0.42 + (Math.PI * 2 * point) / 6
        const x = Math.cos(angle) * geometryRadius * 0.18
        const y = Math.sin(angle) * geometryRadius * 0.18

        if (point === 0) {
          context.moveTo(x, y)
        } else {
          context.lineTo(x, y)
        }
      }
      context.strokeStyle = `rgba(34, 211, 238, ${0.28 + visual.core * 0.42})`
      context.lineWidth = 1.9
      context.shadowBlur = 7
      context.shadowColor = 'rgba(34, 211, 238, 0.48)'
      context.stroke()

      context.beginPath()
      context.arc(0, 0, geometryRadius * 0.22, 0, Math.PI * 2)
      context.strokeStyle = `rgba(253, 186, 116, ${0.26 + visual.core * 0.34})`
      context.lineWidth = 1.8
      context.shadowBlur = 6
      context.shadowColor = 'rgba(253, 186, 116, 0.42)'
      context.stroke()

      context.beginPath()
      context.arc(0, 0, geometryRadius * 0.11, 0, Math.PI * 2)
      context.fillStyle = `rgba(255, 244, 222, ${0.18 + visual.core * 0.18})`
      context.shadowBlur = 7
      context.shadowColor = 'rgba(253, 186, 116, 0.42)'
      context.fill()

      context.restore()
    }

    const drawCore = (time, visual) => {
      const coreRadius = radius * visual.scale * 0.58

      for (let index = 0; index < 14; index += 1) {
        const angle = (Math.PI * 2 * index) / 14 + time * visual.speed * 0.24
        const inner = coreRadius * 0.18
        const outer = coreRadius * (0.78 + Math.sin(time * 0.8 + index) * 0.1)

        context.beginPath()
        context.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner * 0.68)
        context.lineTo(centerX + Math.cos(angle) * outer, centerY + Math.sin(angle) * outer * 0.68)
        context.lineWidth = 1.55
        context.strokeStyle = `rgba(253, 186, 116, ${0.1 + visual.core * 0.16})`
        context.shadowBlur = 5
        context.shadowColor = 'rgba(251, 146, 60, 0.36)'
        context.stroke()
      }

      const plasma = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius)
      plasma.addColorStop(0, `rgba(255, 244, 222, ${0.034 * visual.core})`)
      plasma.addColorStop(0.24, `rgba(253, 186, 116, ${0.082 * visual.core})`)
      plasma.addColorStop(0.58, `rgba(251, 146, 60, ${0.064 * visual.core})`)
      plasma.addColorStop(1, 'rgba(0, 0, 0, 0)')
      context.fillStyle = plasma
      context.fillRect(centerX - coreRadius, centerY - coreRadius, coreRadius * 2, coreRadius * 2)

      drawGeometry(time, visual)
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      centerX = width / 2
      centerY = height / 2
      radius = Math.min(width, height) * 0.37
      canvas.width = Math.floor(width * pixelRatio)
      canvas.height = Math.floor(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      fragmentsRef.current = Array.from({ length: reducedMotion ? 8 : 24 }, createFragment)
      particlesRef.current = Array.from({ length: reducedMotion ? 34 : 88 }, createOrbParticle)
      streamsRef.current = Array.from({ length: reducedMotion ? 5 : 12 }, createStream)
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
      const delta = reducedMotion ? 0 : Math.min(2, (now - lastStepTime) / TARGET_FRAME_MS)
      const time = reducedMotion ? 0 : now * 0.001
      lastStepTime = now
      lastDrawTime = now

      if (!reducedMotion) {
        for (const key of Object.keys(visual)) {
          visual[key] = lerp(visual[key], target[key], 0.075)
        }
      }

      context.clearRect(0, 0, width, height)
      context.globalCompositeOperation = 'source-over'

      drawAmbient(time, visual)
      drawOrbitLayers(time, visual)
      drawShells(time, visual)
      drawStreams(time, visual, delta)
      drawEnergyStrands(time, visual)
      drawParticles(time, visual, delta)
      drawFragments(time, visual, delta)
      drawCore(time, visual)

      context.globalCompositeOperation = 'source-over'
      context.shadowBlur = 0
      animationFrame = requestAnimationFrame(render)
    }

    const schedule = () => {
      if (!animationFrame && !document.hidden) {
        lastStepTime = performance.now()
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

  return (
    <div className="hologram-orb" aria-hidden="true">
      <canvas ref={canvasRef} className="hologram-orb__canvas" />
    </div>
  )
}

export default HologramOrb
