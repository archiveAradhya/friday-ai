import { Mic2, RotateCcw, Square } from 'lucide-react'

function VoiceControls({
  isListening,
  isProcessing,
  onClearChat,
  onStartListening,
  onStopListening,
}) {
  return (
    <div className="voice-controls" aria-label="FRIDAY voice controls">
      <button
        type="button"
        className="voice-control voice-control--secondary"
        onClick={onStopListening}
        disabled={!isListening}
        aria-label="Stop listening"
        title="Stop listening"
      >
        <Square size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        className="voice-control voice-control--primary"
        onClick={onStartListening}
        disabled={isListening || isProcessing}
        aria-label="Start listening"
        title="Start listening"
      >
        <Mic2 size={24} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        className="voice-control voice-control--ghost"
        onClick={onClearChat}
        aria-label="Clear chat"
        title="Clear chat"
      >
        <RotateCcw size={16} strokeWidth={1.8} />
      </button>
    </div>
  )
}

export default VoiceControls
