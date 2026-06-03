import { useMemo } from 'react'

function VoiceWave({ active = false }) {
  const bars = useMemo(
    () =>
      Array.from({ length: 32 }, (_, index) => {
        const center = 1 - Math.abs(index / 31 - 0.5) * 1.45
        return Math.max(0.18, center)
      }),
    [],
  )

  return (
    <div
      className={`voice-wave relative flex h-24 w-full max-w-[28rem] items-center justify-center gap-1 ${
        active ? 'voice-wave--active' : ''
      }`}
      aria-hidden="true"
    >
      <div className="voice-wave__axis" />
      {bars.map((scale, index) => (
        <span
          className="voice-wave__bar block w-1 rounded-full bg-orange-300 shadow-[0_0_10px_rgba(251,146,60,0.36)]"
          key={index}
          style={{
            height: `${Math.round((active ? 58 : 34) * scale)}px`,
            opacity: active ? 0.74 : 0.38,
          }}
        />
      ))}
    </div>
  )
}

export default VoiceWave
