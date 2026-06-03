import ParticleField from './components/ParticleField'
import RingMode from './components/friday/RingMode'
import { useFridayVoice } from './hooks/useFridayVoice'
import './App.css'

function App() {
  const {
    clearChat,
    isListening,
    isProcessing,
    startListening,
    stopListening,
    testGroq,
    voiceState,
  } = useFridayVoice()

  return (
    <main className="friday-shell">
      <ParticleField status={voiceState.status} />

      <div className="cinema-vignette" />
      <div className="volumetric-haze" />

      <div className="friday-stage">
        <RingMode
          isListening={isListening}
          isProcessing={isProcessing}
          onClearChat={clearChat}
          onStartListening={startListening}
          onStopListening={stopListening}
          onTestGroq={testGroq}
          voiceState={voiceState}
        />
      </div>
    </main>
  )
}

export default App
