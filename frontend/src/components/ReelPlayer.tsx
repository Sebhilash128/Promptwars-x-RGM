import React from 'react';
import { Reel } from '@tech-recommender/shared';

export interface ReelPlayerProps {
  reel: Reel;
  currentIndex: number;
  totalReels: number;
  playbackProgress: number;
  isViewed: boolean;
  isLiked: boolean;
  isCompleted: boolean;
  isSubmitting: boolean;
  onView: () => void;
  onLike: () => void;
  onSkip: () => void;
  onComplete: () => void;
  onNext: () => void;
  onRequestRecommendation: () => void;
  isLoadingRecommendation: boolean;
}

export const ReelPlayer: React.FC<ReelPlayerProps> = ({
  reel,
  currentIndex,
  totalReels,
  playbackProgress,
  isViewed,
  isLiked,
  isCompleted,
  isSubmitting,
  onView,
  onLike,
  onSkip,
  onComplete,
  onNext,
  onRequestRecommendation,
  isLoadingRecommendation,
}) => {
  const getDifficultyBadgeClass = (diff: string) => {
    switch (diff.toLowerCase()) {
      case 'beginner':
        return 'badge-diff-beginner';
      case 'intermediate':
        return 'badge-diff-intermediate';
      case 'advanced':
        return 'badge-diff-advanced';
      default:
        return '';
    }
  };

  const getDomainIcon = (domain: string) => {
    switch (domain) {
      case 'Artificial Intelligence':
        return '🤖';
      case 'Cybersecurity':
        return '🛡️';
      case 'Hardware':
        return '⚡';
      case 'Software Engineering':
        return '💻';
      default:
        return '🎥';
    }
  };

  const eduPercentage = Math.round(reel.educationalValue * 100);

  return (
    <div className="reel-card" data-testid="reel-player">
      {/* Top Metadata & Position Indicator */}
      <div className="reel-meta-bar">
        <div className="badge-group">
          <span className="badge badge-cat" data-testid="reel-category">
            {reel.category}
          </span>
          <span
            className={`badge ${getDifficultyBadgeClass(reel.difficulty)}`}
            data-testid="reel-difficulty"
          >
            {reel.difficulty}
          </span>
          <span
            className="badge"
            style={{
              background: 'rgba(56, 189, 248, 0.15)',
              color: '#38bdf8',
              border: '1px solid rgba(56, 189, 248, 0.3)',
            }}
            data-testid="reel-edu-score"
          >
            Edu: {eduPercentage}%
          </span>
        </div>
        <span className="duration-tag" data-testid="reel-indicator">
          Reel {currentIndex + 1} of {totalReels} • {reel.apparentIntent}
        </span>
      </div>

      {/* Simulated Video Stage */}
      <div className="video-stage">
        <div className="stage-glow" />
        <div className="stage-icon">{getDomainIcon(reel.domain)}</div>
        <div className="stage-domain">{reel.domain}</div>
        <div className="stage-topic">{reel.topic}</div>
      </div>

      {/* Progress Indicator */}
      <div className="progress-bar-container" aria-label="Reel Progress">
        <div
          className="progress-bar-fill"
          style={{ width: `${Math.min(100, Math.max(0, playbackProgress))}%` }}
        />
      </div>

      {/* Reel Description & Details */}
      <div className="reel-body">
        <h2 className="reel-title" data-testid="reel-title">
          {reel.title}
        </h2>
        <p className="reel-desc" data-testid="reel-description">
          {reel.description}
        </p>

        {reel.subtopics && reel.subtopics.length > 0 && (
          <div className="subtopics-chips">
            {reel.subtopics.map((sub: string, idx: number) => (
              <span key={idx} className="chip">
                #{sub}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Interaction Controls */}
      <div className="control-bar" style={{ padding: '0 1.25rem 1.25rem' }}>
        <button
          className={`btn-action btn-view ${isViewed ? 'active' : ''}`}
          onClick={onView}
          disabled={isSubmitting || isViewed}
          aria-label="View Reel"
          data-testid="btn-view"
        >
          <span>👁️</span>
          <span>{isViewed ? 'Viewed' : 'View'}</span>
        </button>

        <button
          className={`btn-action btn-like ${isLiked ? 'active' : ''}`}
          onClick={onLike}
          disabled={isSubmitting || isLiked}
          aria-label="Like Reel"
          data-testid="btn-like"
        >
          <span>{isLiked ? '❤️' : '🤍'}</span>
          <span>{isLiked ? 'Liked' : 'Like'}</span>
        </button>

        <button
          className="btn-action btn-skip"
          onClick={onSkip}
          disabled={isSubmitting}
          aria-label="Skip Reel"
          data-testid="btn-skip"
        >
          <span>⏭️</span>
          <span>Skip</span>
        </button>

        <button
          className={`btn-action btn-complete ${isCompleted ? 'active' : ''}`}
          onClick={onComplete}
          disabled={isSubmitting || isCompleted}
          aria-label="Complete Reel"
          data-testid="btn-complete"
        >
          <span>✅</span>
          <span>{isCompleted ? 'Done' : 'Complete'}</span>
        </button>

        <button
          className="btn-action btn-next"
          onClick={onNext}
          disabled={isSubmitting}
          aria-label="Next Reel"
          data-testid="btn-next"
        >
          <span>➡️</span>
          <span>Next</span>
        </button>

        <button
          className="btn-recommend"
          onClick={onRequestRecommendation}
          disabled={isLoadingRecommendation || isSubmitting}
          data-testid="btn-get-recommendation"
        >
          <span>✨</span>
          <span>
            {isLoadingRecommendation ? 'Analyzing Interests...' : 'Get Recommendation'}
          </span>
        </button>
      </div>
    </div>
  );
};
