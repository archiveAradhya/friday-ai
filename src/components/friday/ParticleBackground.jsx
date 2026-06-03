import { useEffect, useRef } from 'react'

const MAX_DPR = 1.5

function ParticleBackground({ active = false }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')

    if (!canvas || !context) {
      return undefined
    }

    const particles = []
    let width = 0
    let height = 0

    const resetParticle = (particle) => {
      particle.x = Math.random() * width
      particle.y = Math.random() * height
      particle.size = Math.random() * 1.2 + 0.35
      particle.depth = Math.random()
      particle.accent = Math.random() > 0.88 ? '34, 211, 238' : '251, 146, 60'
    }

    const draw = () => {
      context.clearRect(0, 0, width, height)

      const glow = context.createLinearGradient(0, 0, width, height)
      glow.addColorStop(0, active ? 'rgba(251, 146, 60, 0.08)' : 'rgba(251, 146, 60, 0.045)')
      glow.addColorStop(0.54, 'rgba(0, 0, 0, 0)')
      glow.addColorStop(1, active ? 'rgba(34, 211, 238, 0.045)' : 'rgba(34, 211, 238, 0.025)')
      context.fillStyle = glow
      context.fillRect(0, 0, width, height)

      context.globalCompositeOperation = 'lighter'

      for (const particle of particles) {
        context.beginPath()
        context.fillStyle = `rgba(${particle.accent}, ${0.18 + particle.depth * 0.36})`
        context.shadowBlur = 5
        context.shadowColor = `rgba(${particle.accent}, 0.32)`
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
        context.fill()
      }

      context.globalCompositeOperation = 'source-over'
      context.shadowBlur = 0
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.floor(width * pixelRatio)
      canvas.height = Math.floor(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)

      particles.length = 0

      for (let index = 0; index < 80; index += 1) {
        const particle = {}
        resetParticle(particle)
        particles.push(particle)
      }

      draw()
    }

    resize()
    window.addEventListener('resize', resize)

    return () => {
      window.removeEventListener('resize', resize)
    }
  }, [active])

  return <canvas ref={canvasRef} className="particle-background absolute inset-0 h-full w-full" aria-hidden="true" />
}

export default ParticleBackground
