import { TestTube2 } from 'lucide-react'

function formatPanelValue(value) {
  if (!value) {
    return 'None'
  }

  if (typeof value === 'string') {
    return value
  }

  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

function DeveloperPanel({ isProcessing, onTestGroq, onClose, voiceState }) {
  return (
    <aside className="developer-panel" aria-label="Developer diagnostics">
      <div className="developer-panel__header">
        <div>
          <p>Developer Panel</p>
          <span>Ctrl + Shift + D</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close developer panel">
          Close
        </button>
      </div>

      <div className="developer-panel__grid">
        <section>
          <h2>Groq</h2>
          <p className="developer-panel__mode">AI Mode: {voiceState.aiMode || 'Groq'}</p>
          <dl>
            <div>
              <dt>Key Status</dt>
              <dd>{voiceState.groqKeyStatus || (voiceState.groqKeyFound ? 'Found' : 'Missing')}</dd>
            </div>
            <div>
              <dt>Key Config</dt>
              <dd>
                {voiceState.groqKeyFound
                  ? (voiceState.groqKeyFormatValid ? 'Configured' : 'Invalid')
                  : 'Missing'}
              </dd>
            </div>
            <div>
              <dt>API Status</dt>
              <dd>{voiceState.groqApiStatus || 'Untested'}</dd>
            </div>
            <div>
              <dt>HTTP Status</dt>
              <dd>{voiceState.groqHttpStatus || 'None'}</dd>
            </div>
            <div>
              <dt>Model</dt>
              <dd>{voiceState.groqModel || 'None'}</dd>
            </div>
            <div>
              <dt>Error Message</dt>
              <dd>{voiceState.groqError || 'None'}</dd>
            </div>
          </dl>

          <button
            type="button"
            className="developer-panel__test"
            onClick={onTestGroq}
            disabled={isProcessing}
          >
            <TestTube2 size={14} strokeWidth={1.9} />
            {voiceState.isTestingGroq ? 'Testing Groq' : 'Test Groq'}
          </button>
        </section>

        <section>
          <h2>HTTP Response</h2>
          <pre>{formatPanelValue(voiceState.groqRawResponse)}</pre>
        </section>

        <section>
          <h2>Error Payload</h2>
          <pre>{formatPanelValue(voiceState.groqRawError)}</pre>
        </section>

        <section>
          <h2>Console Logs</h2>
          <div className="developer-panel__logs">
            {(voiceState.developerLogs || []).length ? (
              voiceState.developerLogs.map((entry, index) => (
                <p key={`${entry.time}-${entry.message}-${index}`}>
                  <span>{entry.time}</span>
                  {entry.message}
                  {entry.payload ? <em>{entry.payload}</em> : null}
                </p>
              ))
            ) : (
              <p>No logs recorded.</p>
            )}
          </div>
        </section>
      </div>
    </aside>
  )
}

export default DeveloperPanel
