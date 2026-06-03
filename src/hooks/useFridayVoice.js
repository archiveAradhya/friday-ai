import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getFridayReply } from '../lib/fridayVoice'
import {
  getGroqDiagnostics,
  getGroqErrorMessage,
  testGroqApi,
} from '../services/groq'

const UNSUPPORTED_MESSAGE = 'Speech Recognition is not supported in this browser. Try Chrome.'
const MAX_DEVELOPER_LOGS = 40

const getSupport = () => {
  if (typeof window === 'undefined') {
    return {
      recognitionAvailable: false,
      synthesisAvailable: false,
    }
  }

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition

  return {
    recognitionAvailable: Boolean(SpeechRecognition),
    synthesisAvailable: Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance),
  }
}

function createInitialVoiceState() {
  const groq = getGroqDiagnostics()

  return {
    developerLogs: [],
    error: '',
    aiMode: groq.aiMode,
    groqApiStatus: groq.apiStatus,
    groqError: groq.error,
    groqHttpStatus: 0,
    groqKeyFound: groq.keyFound,
    groqKeyFormatValid: groq.keyFormatValid,
    groqKeyStatus: groq.keyStatus,
    groqKeyStatusLabel: groq.keyStatusLabel,
    groqLastResponse: groq.lastResponse,
    groqModel: groq.model,
    groqRawError: '',
    groqRawResponse: '',
    isProcessing: false,
    isTestingGroq: false,
    lastTranscript: '',
    response: '',
    responseSource: '',
    status: 'Idle',
    support: getSupport(),
    transcript: '',
  }
}

function normalizeTranscript(text) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

function formatDeveloperPayload(payload) {
  if (payload === undefined) {
    return ''
  }

  if (typeof payload === 'string') {
    return payload
  }

  try {
    return JSON.stringify(payload)
  } catch {
    return String(payload)
  }
}

function getGroqKeyPatch(result) {
  const keyFound = Boolean(result.keyFound)
  const keyFormatValid = keyFound && result.keyFormatValid !== false
  const groqKeyStatus = keyFound ? 'Found' : 'Missing'

  return {
    groqKeyFormatValid: keyFormatValid,
    groqKeyFound: keyFound,
    groqKeyStatus,
    groqKeyStatusLabel: `Groq Key ${groqKeyStatus}`,
  }
}

export function useFridayVoice() {
  const recognitionRef = useRef(null)
  const speechUtteranceRef = useRef(null)
  const lastSpeechKeyRef = useRef('')
  const lastTranscriptRef = useRef('')
  const isProcessingRef = useRef(false)
  const [voiceState, setVoiceState] = useState(createInitialVoiceState)

  const log = useCallback((message, payload) => {
    if (payload === undefined) {
      console.log(`[FRIDAY] ${message}`)
    } else {
      console.log(`[FRIDAY] ${message}`, payload)
    }

    const entry = {
      message,
      payload: formatDeveloperPayload(payload),
      time: new Date().toLocaleTimeString(),
    }

    setVoiceState((previous) => ({
      ...previous,
      developerLogs: [...(previous.developerLogs || []), entry].slice(-MAX_DEVELOPER_LOGS),
    }))
  }, [])

  const patchVoice = useCallback((patch) => {
    setVoiceState((previous) => ({
      ...previous,
      ...patch,
      support: patch.support || getSupport(),
    }))
  }, [])

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current

    if (!recognition) {
      return
    }

    try {
      recognition.stop()
    } catch (error) {
      log('recognition.stop() failed; aborting instead.', error)
      recognition.abort()
    }
  }, [log])

  const speakOnce = useCallback(
    (reply, speechKey) => {
      if (speechKey && lastSpeechKeyRef.current === speechKey) {
        log('Ignored duplicate speech response.', speechKey)
        isProcessingRef.current = false
        patchVoice({
          isProcessing: false,
          response: reply,
          status: 'Idle',
        })
        return
      }

      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        isProcessingRef.current = false
        patchVoice({
          error: 'Speech synthesis is not supported in this browser.',
          isProcessing: false,
          status: 'Error',
        })
        return
      }

      stopRecognition()
      window.speechSynthesis.cancel()
      log('Cancelled old speech before new response.')

      const utterance = new SpeechSynthesisUtterance(reply)
      speechUtteranceRef.current = utterance
      lastSpeechKeyRef.current = speechKey || reply
      utterance.rate = 0.94
      utterance.pitch = 0.9
      utterance.volume = 1

      utterance.onstart = () => {
        log('speechSynthesis onstart')
        patchVoice({
          response: reply,
          status: 'Speaking',
        })
      }

      utterance.onend = () => {
        log('speechSynthesis onend')
        speechUtteranceRef.current = null
        isProcessingRef.current = false
        patchVoice({
          isProcessing: false,
          status: 'Idle',
        })
      }

      utterance.onerror = (event) => {
        log('speechSynthesis onerror', event.error || event)
        speechUtteranceRef.current = null
        isProcessingRef.current = false
        patchVoice({
          error: `Speech error: ${event.error || 'Could not speak response.'}`,
          isProcessing: false,
          status: 'Error',
        })
      }

      patchVoice({
        response: reply,
        status: 'Speaking',
      })
      log('Calling speechSynthesis.speak().', reply)
      window.speechSynthesis.speak(utterance)
    },
    [log, patchVoice, stopRecognition],
  )

  const handleFinalTranscript = useCallback(
    async (rawTranscript) => {
      const transcript = normalizeTranscript(rawTranscript)

      if (!transcript) {
        patchVoice({
          error: 'No speech was recognized.',
          status: 'Error',
        })
        return
      }

      if (isProcessingRef.current) {
        log('Ignored transcript because FRIDAY is already processing.', transcript)
        return
      }

      if (transcript === lastTranscriptRef.current) {
        log('Ignored duplicate transcript.', transcript)
        patchVoice({
          transcript,
          error: '',
        })
        return
      }

      isProcessingRef.current = true
      lastTranscriptRef.current = transcript
      stopRecognition()

      patchVoice({
        error: '',
        isProcessing: true,
        lastTranscript: transcript,
        response: '',
        responseSource: '',
        status: 'Processing',
        transcript,
      })

      try {
        log('Sending transcript once to AI.', transcript)
        const result = await getFridayReply(transcript)
        log('AI response resolved.', result)
        const groqPatch = result.source === 'predefined'
          ? {}
          : {
              groqApiStatus: result.apiStatus,
              groqError: result.groqError || '',
              groqHttpStatus: result.groqHttpStatus || 0,
              groqLastResponse: result.source === 'groq' ? result.reply : '',
              groqModel: result.groqModel || '',
              groqRawError: result.groqRawError || '',
              groqRawResponse: result.groqRawResponse || '',
              ...getGroqKeyPatch(result),
              aiMode: 'Groq',
            }

        patchVoice({
          ...groqPatch,
          error: result.error || '',
          response: result.reply,
          responseSource: result.source,
        })
        speakOnce(result.reply, `${transcript}:${result.source}:${result.reply}`)
      } catch (error) {
        log('AI processing failed.', error)
        isProcessingRef.current = false
        patchVoice({
          error: error.message || 'AI processing failed.',
          isProcessing: false,
          status: 'Error',
        })
      }
    },
    [log, patchVoice, speakOnce, stopRecognition],
  )

  const startListening = useCallback(() => {
    log('Start Listening clicked.')

    if (isProcessingRef.current) {
      log('Start ignored because FRIDAY is processing or speaking.')
      return
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    log('SpeechRecognition API check.', Boolean(SpeechRecognition))

    if (!SpeechRecognition) {
      patchVoice({
        error: UNSUPPORTED_MESSAGE,
        status: 'Error',
        support: getSupport(),
      })
      return
    }

    window.speechSynthesis?.cancel()
    recognitionRef.current?.abort()

    const recognition = new SpeechRecognition()
    recognitionRef.current = recognition

    recognition.continuous = false
    recognition.interimResults = false
    recognition.lang = 'en-US'

    log('Recognition configured.', {
      continuous: recognition.continuous,
      interimResults: recognition.interimResults,
      lang: recognition.lang,
    })

    recognition.onstart = () => {
      log('onstart')
      patchVoice({
        error: '',
        response: '',
        responseSource: '',
        status: 'Listening',
        transcript: '',
      })
    }

    recognition.onresult = (event) => {
      log('onresult', event.results)
      const resultIndex = event.resultIndex ?? 0
      const result = event.results?.[resultIndex] || event.results?.[event.results.length - 1]

      if (!result || result.isFinal === false) {
        return
      }

      const transcript = normalizeTranscript(result?.[0]?.transcript || '')
      patchVoice({
        transcript,
      })
      handleFinalTranscript(transcript)
    }

    recognition.onerror = (event) => {
      log('onerror', event.error || event)
      recognitionRef.current = null
      isProcessingRef.current = false
      patchVoice({
        error: `Recognition error: ${event.error || 'Microphone recognition failed.'}`,
        isProcessing: false,
        status: 'Error',
      })
    }

    recognition.onend = () => {
      log('onend')
      recognitionRef.current = null

      if (!isProcessingRef.current) {
        patchVoice({
          isProcessing: false,
          status: 'Idle',
        })
      }
    }

    try {
      log('Calling recognition.start() from Start Listening click.')
      recognition.start()
    } catch (error) {
      log('recognition.start() failed.', error)
      recognitionRef.current = null
      patchVoice({
        error: error.message || 'Could not start speech recognition.',
        status: 'Error',
      })
    }
  }, [handleFinalTranscript, log, patchVoice])

  const stopListening = useCallback(() => {
    log('Stop Listening clicked.')
    stopRecognition()

    if (!isProcessingRef.current) {
      patchVoice({
        status: 'Idle',
      })
    }
  }, [log, patchVoice, stopRecognition])

  const testGroq = useCallback(async () => {
    if (isProcessingRef.current) {
      log('Groq test ignored because FRIDAY is processing.')
      return
    }

    log('Test Groq clicked.')
    isProcessingRef.current = true
    stopRecognition()

    patchVoice({
      error: '',
      groqApiStatus: 'Testing',
      groqError: '',
      groqHttpStatus: 0,
      groqRawError: '',
      isProcessing: true,
      isTestingGroq: true,
      status: 'Processing',
    })

    try {
      const result = await testGroqApi()
      log('Groq test resolved.', result.reply)
      isProcessingRef.current = false

      patchVoice({
        error: '',
        groqApiStatus: 'Working',
        groqError: '',
        groqHttpStatus: result.status,
        groqLastResponse: result.reply,
        groqModel: result.model,
        groqRawError: '',
        groqRawResponse: result.raw,
        ...getGroqKeyPatch(result),
        aiMode: 'Groq',
        isProcessing: false,
        isTestingGroq: false,
        status: 'Idle',
      })
    } catch (error) {
      const message = getGroqErrorMessage(error)
      log('Groq test failed.', message)
      isProcessingRef.current = false

      patchVoice({
        error: '',
        groqApiStatus: 'Error',
        groqError: message,
        groqHttpStatus: error.status || 0,
        groqModel: error.model || '',
        groqRawError: error.raw || '',
        ...getGroqKeyPatch(error),
        aiMode: 'Groq',
        isProcessing: false,
        isTestingGroq: false,
        status: 'Idle',
      })
    }
  }, [log, patchVoice, stopRecognition])

  const clearChat = useCallback(() => {
    log('Clear Chat clicked.')
    recognitionRef.current?.abort()
    window.speechSynthesis?.cancel()
    speechUtteranceRef.current = null
    isProcessingRef.current = false
    lastTranscriptRef.current = ''
    lastSpeechKeyRef.current = ''
    setVoiceState(createInitialVoiceState())
  }, [log])

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort()
      window.speechSynthesis?.cancel()
    }
  }, [])

  const isListening = voiceState.status === 'Listening'
  const isSpeaking = voiceState.status === 'Speaking'
  const isProcessing = voiceState.isProcessing || voiceState.status === 'Processing' || isSpeaking

  return useMemo(
    () => ({
      clearChat,
      isListening,
      isProcessing,
      isSpeaking,
      startListening,
      stopListening,
      testGroq,
      voiceState,
    }),
    [
      clearChat,
      isListening,
      isProcessing,
      isSpeaking,
      startListening,
      stopListening,
      testGroq,
      voiceState,
    ],
  )
}
