import React, { useState } from 'react';
import { DebugInfo } from '../api/client.js';

export interface DebugPanelProps {
  debugInfo?: DebugInfo;
}

export const DebugPanel: React.FC<DebugPanelProps> = ({ debugInfo }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!debugInfo) return null;

  return (
    <div className="debug-panel" data-testid="debug-panel">
      <button
        className="debug-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
      >
        <span>🛠️ Engine Diagnostics [{debugInfo.mode}]</span>
        <span>{isOpen ? '▲ Collapse' : '▼ Expand'}</span>
      </button>

      {isOpen && (
        <div className="debug-content" data-testid="debug-content">
          <div className="debug-item">
            <span>Execution Mode:</span>
            <span className="debug-val">{debugInfo.mode}</span>
          </div>

          <div className="debug-item">
            <span>Deterministic Inferred:</span>
            <span className="debug-val">
              {debugInfo.deterministicInterest?.interest || 'N/A'} (
              {debugInfo.deterministicInterest?.confidence || 'N/A'})
            </span>
          </div>

          {debugInfo.aiInterest && (
            <div className="debug-item">
              <span>AI Inferred:</span>
              <span className="debug-val">
                {debugInfo.aiInterest.primaryInterest} ({debugInfo.aiInterest.confidence})
              </span>
            </div>
          )}

          <div className="debug-item">
            <span>Fallback Used:</span>
            <span
              className="debug-val"
              style={{ color: debugInfo.fallbackUsed ? '#f87171' : '#4ade80' }}
            >
              {debugInfo.fallbackUsed ? `TRUE (${debugInfo.fallbackReason || 'Generic'})` : 'FALSE'}
            </span>
          </div>

          {debugInfo.aiLatencyMs !== undefined && (
            <div className="debug-item">
              <span>AI Latency:</span>
              <span className="debug-val">{debugInfo.aiLatencyMs} ms</span>
            </div>
          )}

          {debugInfo.hybridScores && debugInfo.hybridScores.length > 0 && (
            <div style={{ marginTop: '0.4rem' }}>
              <span style={{ color: '#7dd3fc', fontWeight: 600 }}>Top Candidate Scores:</span>
              <ul style={{ listStyle: 'none', marginTop: '0.25rem', paddingLeft: 0 }}>
                {debugInfo.hybridScores.slice(0, 3).map((score, i) => (
                  <li
                    key={score.reelId}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.7rem',
                      padding: '0.1rem 0',
                    }}
                  >
                    <span>
                      #{i + 1} {score.title.substring(0, 24)}...
                    </span>
                    <span className="debug-val">
                      Hybrid: {score.hybridScore.toFixed(2)} (Det: {score.deterministicScore.toFixed(2)}, AI: {score.aiSemanticScore.toFixed(2)})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
