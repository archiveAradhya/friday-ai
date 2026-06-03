import { useEffect, useMemo, useState } from 'react'
import DeveloperPanel from './DeveloperPanel'
import HologramOrb from '../HologramOrb'
import VoiceWaveform from '../VoiceWaveform'
import VoiceControls from './VoiceControls'

const statusText = {
  Idle: 'Idle',
  Listening: 'Listening',
  Processing: 'Processing',
  Speaking: 'Speaking',
  Error: 'Idle',
}

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
})

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: 'short',
  weekday: 'short',
})

function formatDate(date) {
  const parts = dateFormatter.formatToParts(date)
  const weekday = parts.find((part) => part.type === 'weekday')?.value || ''
  const day = parts.find((part) => part.type === 'day')?.value || ''
  const month = parts.find((part) => part.type === 'month')?.value || ''

  return [weekday, day, month].filter(Boolean).join(' ')
}

function StatusDot({ tone = 'warm' }) {
  return <span className={`friday-dot friday-dot--${tone}`} aria-hidden="true" />
}

function RingMode({
  isListening,
  isProcessing,
  onClearChat,
  onStartListening,
  onStopListening,
  onTestGroq,
  voiceState,
}) {
  const [clock, setClock] = useState(() => new Date())
  const [developerPanelOpen, setDeveloperPanelOpen] = useState(false)
  const currentStatus = statusText[voiceState.status] || voiceState.status
  const transcript = voiceState.transcript || 'Waiting for voice input.'
  const response = voiceState.response || 'Ready.'

  useEffect(() => {
    const interval = window.setInterval(() => {
      setClock(new Date())
    }, 1000)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault()
        setDeveloperPanelOpen((open) => !open)
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const systemItems = useMemo(
    () => [
      {
        label: 'Status',
        tone: voiceState.status === 'Listening' || voiceState.status === 'Speaking' ? 'cyan' : 'warm',
        value: currentStatus,
      },
    ],
    [currentStatus, voiceState.status],
  )

  return (
    <section className="friday-interface" aria-label="FRIDAY voice interface">
      <header className="friday-topbar" aria-label="System telemetry">
        <div className="friday-clock" aria-label="Current time and date">
          <time className="friday-clock__time" dateTime={clock.toISOString()}>
            {timeFormatter.format(clock)}
          </time>
          <span className="friday-clock__date">{formatDate(clock)}</span>
        </div>

        <div className="friday-system" aria-label="System status">
          {systemItems.map((item) => (
            <div className="friday-system__item" key={item.label}>
              <StatusDot tone={item.tone} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </header>

      <div className="friday-core" aria-label="Living AI core">
        <p className="friday-brand">friday</p>
        <div className="friday-orb-stage">
          <HologramOrb status={voiceState.status} />
        </div>
      </div>

      <div className="friday-voice-console" aria-label="Voice console">
        <div className="friday-copy-stack">
          <p className="friday-transcript">{transcript}</p>
          <p className="friday-response">{response}</p>
        </div>

        <VoiceWaveform status={voiceState.status} />
      </div>

      <div className="friday-voice-dock">
        <VoiceControls
          isListening={isListening}
          isProcessing={isProcessing}
          onClearChat={onClearChat}
          onStartListening={onStartListening}
          onStopListening={onStopListening}
        />
      </div>

      {developerPanelOpen && (
        <DeveloperPanel
          isProcessing={isProcessing}
          onClose={() => setDeveloperPanelOpen(false)}
          onTestGroq={onTestGroq}
          voiceState={voiceState}
        />
      )}
    </section>
  )
}

export default RingMode
