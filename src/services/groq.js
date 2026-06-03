const API_KEY = import.meta.env.VITE_GROQ_API_KEY?.trim() || ''
const GROQ_MODEL = 'llama-3.3-70b-versatile'
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'
const FRIDAY_SYSTEM_PROMPT = [
  'You are FRIDAY, a professional futuristic AI assistant.',
  '',
  'Rules:',
  '- Concise responses',
  '- Maximum 2 sentences',
  '- Professional',
  '- Calm',
  '- Respectful',
  '- Human-like',
  '- Do not overuse "sir"',
  '',
  'If asked who created you:',
  '',
  '"I was designed and developed by Aradhya, combining artificial intelligence and modern software engineering to serve as your personal AI assistant."',
].join('\n')
const TEST_GROQ_PROMPT = 'Reply with OK only.'
const PLACEHOLDER_KEYS = new Set([
  'YOUR_KEY',
  'PASTE_YOUR_API_KEY_HERE',
  'PASTE_YOUR_GROQ_API_KEY_HERE',
])

function isUsableKey(apiKey) {
  return Boolean(apiKey && !PLACEHOLDER_KEYS.has(apiKey))
}

function buildGroqBody(userText) {
  return {
    model: GROQ_MODEL,
    messages: [
      {
        role: 'system',
        content: FRIDAY_SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: userText,
      },
    ],
    max_tokens: 80,
    temperature: 0.35,
    top_p: 0.8,
  }
}

function parsePayload(text) {
  if (!text) {
    return ''
  }

  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function payloadText(payload) {
  if (!payload) {
    return ''
  }

  if (typeof payload === 'string') {
    return payload
  }

  return JSON.stringify(payload)
}

function formatPayload(payload) {
  if (!payload) {
    return ''
  }

  if (typeof payload === 'string') {
    return payload
  }

  return JSON.stringify(payload, null, 2)
}

function classifyGroqError(status, payload) {
  const text = payloadText(payload).toLowerCase()

  if (status === 429 || text.includes('quota') || text.includes('rate limit')) {
    return 'Quota Exceeded'
  }

  if (
    status === 401 ||
    status === 403 ||
    text.includes('invalid api key') ||
    text.includes('unauthorized') ||
    text.includes('forbidden')
  ) {
    return 'Invalid API Key'
  }

  if (status) {
    return `HTTP ${status}`
  }

  return 'Network Error'
}

function createGroqError(message, payload = {}) {
  const error = new Error(message)
  error.groqMessage = message
  Object.assign(error, payload)
  return error
}

export function hasGroqApiKey() {
  return isUsableKey(API_KEY)
}

export function hasValidGroqApiKeyFormat() {
  return hasGroqApiKey()
}

export function getGroqKeyLabel() {
  return hasGroqApiKey() ? 'Groq Key Found' : 'Groq Key Missing'
}

export function getGroqDiagnostics() {
  const keyFound = hasGroqApiKey()
  const keyFormatValid = hasValidGroqApiKeyFormat()

  return {
    aiMode: 'Groq',
    apiStatus: 'Untested',
    error: keyFound ? 'Test Groq to verify API.' : 'Groq Key Missing',
    keyFound,
    keyFormatValid,
    keyStatus: keyFound ? 'Found' : 'Missing',
    keyStatusLabel: keyFound ? 'Groq Key Found' : 'Groq Key Missing',
    lastResponse: '',
    model: GROQ_MODEL,
  }
}

export function getGroqErrorMessage(error) {
  return error?.groqMessage || error?.message || 'Network Error'
}

export function limitFridayReply(text, maxSentences = 2) {
  const normalized = text.trim().replace(/\s+/g, ' ')

  if (!normalized) {
    return ''
  }

  const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [normalized]
  const reply = sentences.slice(0, maxSentences).join(' ').trim()

  if (reply.length <= 220) {
    return reply
  }

  return `${reply.slice(0, 217).trim()}...`
}

export async function requestGroq(userText) {
  const keyFound = hasGroqApiKey()
  const keyFormatValid = hasValidGroqApiKeyFormat()

  console.log('[FRIDAY Groq] API Key Found', keyFound)
  console.log('[FRIDAY Groq] Model', GROQ_MODEL)
  console.log('[FRIDAY Groq] Request URL', GROQ_ENDPOINT)

  if (!keyFound) {
    console.error('[FRIDAY Groq] Full Error Response', 'Groq Key Missing')
    throw createGroqError('Groq Key Missing', {
      keyFound,
      keyFormatValid,
      status: 0,
    })
  }

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildGroqBody(userText)),
    })

    console.log('[FRIDAY Groq] HTTP Status', response.status)

    const responseText = await response.text()
    const data = parsePayload(responseText)

    if (!response.ok) {
      console.error('[FRIDAY Groq] Full Error Response', formatPayload(data))
      throw createGroqError(classifyGroqError(response.status, data), {
        keyFound,
        keyFormatValid,
        model: GROQ_MODEL,
        raw: data,
        status: response.status,
      })
    }

    const parsedText = data?.choices?.[0]?.message?.content?.trim() || ''
    console.log('[FRIDAY Groq] Parsed Groq Response', parsedText)

    if (!parsedText) {
      throw createGroqError('Groq Empty Response', {
        keyFound,
        keyFormatValid,
        model: GROQ_MODEL,
        raw: data,
        status: response.status,
      })
    }

    return {
      keyFound,
      keyFormatValid,
      model: data?.model || GROQ_MODEL,
      raw: data,
      reply: limitFridayReply(parsedText),
      status: response.status,
    }
  } catch (error) {
    if (error.groqMessage) {
      throw error
    }

    console.log('[FRIDAY Groq] HTTP Status', 'Network Error')
    console.error('[FRIDAY Groq] Full Error Response', error)
    throw createGroqError('Network Error', {
      keyFound,
      keyFormatValid,
      model: GROQ_MODEL,
      raw: error,
      status: 0,
    })
  }
}

export function askGroq(prompt) {
  return requestGroq(prompt)
}

export function testGroqApi() {
  return checkGroqApiStatus()
}

export function checkGroqApiStatus() {
  const keyFound = hasGroqApiKey()
  const keyFormatValid = hasValidGroqApiKeyFormat()

  console.log('[FRIDAY Groq] Status check key found', keyFound)
  console.log('[FRIDAY Groq] Status check key configured', keyFormatValid)

  if (!keyFound) {
    console.error('[FRIDAY Groq] Status check error', 'Groq Key Missing')
    throw createGroqError('Groq Key Missing', {
      keyFound,
      keyFormatValid,
      status: 0,
    })
  }

  return requestGroq(TEST_GROQ_PROMPT)
}
