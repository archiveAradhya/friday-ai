import {
  askGroq,
  checkGroqApiStatus,
  getGroqErrorMessage,
  hasGroqApiKey,
} from '../services/groq'

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
})

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'full',
})

const predefinedReplies = new Map([
  ['hello', 'Hello.'],
  ['hi', 'Hello.'],
  ['hey', 'Good to see you.'],
  ['good morning', 'Good morning.'],
  ['good afternoon', 'Good afternoon.'],
  ['good evening', 'Good evening.'],
  ['who are you', 'I am FRIDAY, your personal AI assistant.'],
  ['what is your name', 'My name is FRIDAY.'],
  [
    'who created you',
    'I was designed and developed by Aradhya, combining artificial intelligence and modern software engineering to serve as your personal AI assistant.',
  ],
  [
    'who made you',
    'I was designed and developed by Aradhya, combining artificial intelligence and modern software engineering to serve as your personal AI assistant.',
  ],
  [
    'who developed you',
    'I was designed and developed by Aradhya, combining artificial intelligence and modern software engineering to serve as your personal AI assistant.',
  ],
  ['how are you', 'All systems operational.'],
  ['are you online', 'Online and ready.'],
  ['are you working', 'Everything is functioning normally.'],
  ['status report', 'All core systems are running normally.'],
  ['what can you do', 'I can assist with information, research, planning, productivity, and voice commands.'],
  ['can you help me', 'Of course. What would you like assistance with?'],
  ['thank you', "You're welcome."],
  ['thanks', 'My pleasure.'],
  ['good job', 'Glad to help.'],
  ['open youtube', 'Opening YouTube.'],
  ['open google', 'Opening Google.'],
  ['search for something', 'Searching now.'],
  ['goodbye', 'Goodbye.'],
  ['bye', 'See you later.'],
  ['good night', 'Good night.'],
  ['tell me a joke', 'Why do programmers prefer dark mode? Because light attracts bugs.'],
  ['do you know tony stark', 'Only from the movies.'],
  ['are you jarvis', 'No. I am FRIDAY.'],
  ['are you intelligent', 'I do my best to be useful.'],
])

const groqStatusCommands = new Set([
  'check api status',
  'check groq status',
  'is groq working',
  'api key status',
  'check ai status',
])

function normalizeForMatch(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\ba p i\b/g, 'api')
    .replace(/\ba i\b/g, 'ai')
    .replace(/\s+/g, ' ')
    .trim()
}

function getDateReply() {
  return `Today is ${dateFormatter.format(new Date())}.`
}

function getTimeReply() {
  return `The current time is ${timeFormatter.format(new Date())}.`
}

function getGroqUnavailableReply(errorMessage) {
  if (errorMessage === 'Groq Key Missing' || errorMessage === 'Invalid API Key') {
    return 'Operating in local mode.'
  }

  if (errorMessage === 'Quota Exceeded') {
    return 'AI services are temporarily unavailable.'
  }

  return 'Some advanced features are currently unavailable.'
}

function isGroqStatusCommand(transcript) {
  return groqStatusCommands.has(normalizeForMatch(transcript))
}

function getGroqStatusSpokenReply(errorMessage, status) {
  if (errorMessage === 'Groq Key Missing') {
    return 'Groq key is missing.'
  }

  if (errorMessage === 'Quota Exceeded' || status === 429) {
    return 'Groq quota is currently exceeded. Local mode is active.'
  }

  if (errorMessage === 'Invalid API Key' || status === 401) {
    return 'Groq authentication failed. Please replace the API key.'
  }

  return 'Groq service is unreachable at the moment.'
}

async function getGroqStatusReply() {
  try {
    console.log('[FRIDAY] Running Groq status check.')
    const result = await checkGroqApiStatus()
    console.log('[FRIDAY] Groq status check passed.', {
      model: result.model,
      status: result.status,
    })

    return {
      apiStatus: 'Working',
      developerError: '',
      error: '',
      groqError: '',
      groqHttpStatus: result.status,
      groqModel: result.model,
      groqRawError: '',
      groqRawResponse: result.raw,
      keyFound: result.keyFound,
      keyFormatValid: true,
      reply: 'Groq is online and working.',
      source: 'groq-status',
    }
  } catch (error) {
    const groqError = getGroqErrorMessage(error)
    console.error('[FRIDAY] Groq status check failed:', groqError, error)

    return {
      apiStatus: groqError === 'Quota Exceeded' ? 'Local Mode' : 'Error',
      developerError: groqError,
      error: '',
      groqError,
      groqHttpStatus: error.status || 0,
      groqModel: error.model || '',
      groqRawError: error.raw || '',
      groqRawResponse: '',
      keyFound: Boolean(error.keyFound),
      keyFormatValid: Boolean(error.keyFormatValid),
      reply: getGroqStatusSpokenReply(groqError, error.status || 0),
      source: 'groq-status',
    }
  }
}

export function getPredefinedFridayReply(transcript) {
  const normalizedTranscript = normalizeForMatch(transcript)

  if (!normalizedTranscript) {
    return ''
  }

  if (normalizedTranscript === 'what time is it') {
    return getTimeReply()
  }

  if (
    normalizedTranscript === 'whats todays date' ||
    normalizedTranscript === 'what is todays date'
  ) {
    return getDateReply()
  }

  if (normalizedTranscript.startsWith('search for ') && normalizedTranscript.length > 11) {
    return 'Searching now.'
  }

  return predefinedReplies.get(normalizedTranscript) || ''
}

export async function getFridayReply(transcript) {
  const keyFound = hasGroqApiKey()

  if (isGroqStatusCommand(transcript)) {
    return getGroqStatusReply()
  }

  const predefinedReply = getPredefinedFridayReply(transcript)

  if (predefinedReply) {
    return {
      apiStatus: 'Untested',
      developerError: '',
      error: '',
      groqError: '',
      keyFound,
      reply: predefinedReply,
      source: 'predefined',
    }
  }

  try {
    console.log('[FRIDAY] Sending transcript to Groq.')
    const result = await askGroq(transcript)
    const groqReply = result.reply
    console.log('[FRIDAY] Groq reply received.')

    return {
      apiStatus: 'Working',
      error: '',
      groqError: '',
      groqHttpStatus: result.status,
      groqModel: result.model,
      groqRawError: '',
      groqRawResponse: result.raw,
      keyFound,
      reply: groqReply || 'I am ready.',
      source: groqReply ? 'groq' : 'local',
    }
  } catch (error) {
    const groqError = getGroqErrorMessage(error)
    console.error('[FRIDAY] Groq error:', groqError, error)
    console.log('[FRIDAY] Using production-safe local response.')

    return {
      apiStatus: 'Error',
      developerError: groqError,
      error: '',
      groqError,
      groqHttpStatus: error.status || 0,
      groqModel: error.model || '',
      groqRawError: error.raw || '',
      groqRawResponse: '',
      keyFound,
      reply: getGroqUnavailableReply(groqError),
      source: 'local',
    }
  }
}
