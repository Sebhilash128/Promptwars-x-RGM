import React from 'react';
import { RecommendationResult } from '@tech-recommender/shared';

export interface RecommendationCardProps {
  recommendation: RecommendationResult;
  fallbackUsed?: boolean;
  onSelectRecommendedReel: (reelTitle: string) => void;
  onDismiss: () => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  recommendation,
  fallbackUsed = false,
  onSelectRecommendedReel,
  onDismiss,
}) => {
  return (
    <div className="recommendation-card" data-testid="recommendation-card">
      <div className="rec-header">
        <div className="rec-title-tag">
          <span>✨</span>
          <span>Next Best Learning Reel</span>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
          <span
            className="badge"
            style={{
              background: 'rgba(99, 102, 241, 0.2)',
              color: '#a5b4fc',
              border: '1px solid rgba(99, 102, 241, 0.4)',
            }}
            data-testid="rec-mode-badge"
          >
            Hybrid AI + Deterministic
          </span>
          <span className="rec-confidence" data-testid="rec-confidence">
            {recommendation.confidence} Confidence
          </span>
        </div>
      </div>

      {fallbackUsed && (
        <div
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#fde68a',
            padding: '0.4rem 0.6rem',
            borderRadius: '6px',
            fontSize: '0.75rem',
            marginBottom: '0.75rem',
          }}
          data-testid="fallback-banner"
        >
          ℹ️ AI unavailable. Using deterministic recommendation.
        </div>
      )}

      <h3 className="rec-reel-title" data-testid="rec-title">
        {recommendation.recommendedTechReel}
      </h3>

      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.75rem' }}>
        <span className="badge badge-cat" data-testid="rec-category">
          {recommendation.category}
        </span>
        <span
          className="badge"
          style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
          data-testid="rec-difficulty"
        >
          {recommendation.difficulty}
        </span>
      </div>

      <div className="rec-interest-box">
        <div className="rec-interest-label">Inferred Underlying Interest</div>
        <div data-testid="rec-interest">{recommendation.interestDetected}</div>
      </div>

      <div className="rec-rationale">
        <strong style={{ color: '#93c5fd' }}>Why this matches you: </strong>
        <span data-testid="rec-why">{recommendation.why}</span>
      </div>

      <div className="rec-rationale" style={{ marginTop: '0.4rem' }}>
        <strong style={{ color: '#a5b4fc' }}>Educational depth: </strong>
        <span data-testid="rec-why-this-rec">{recommendation.whyThisRecommendation}</span>
      </div>

      <button
        className="rec-action-btn"
        onClick={() => onSelectRecommendedReel(recommendation.recommendedTechReel)}
        data-testid="btn-watch-recommended"
      >
        Watch Recommended Reel 🎬
      </button>

      <button
        style={{
          width: '100%',
          background: 'none',
          border: 'none',
          color: '#64748b',
          fontSize: '0.75rem',
          marginTop: '0.5rem',
          cursor: 'pointer',
        }}
        onClick={onDismiss}
      >
        Dismiss
      </button>
    </div>
  );
};
