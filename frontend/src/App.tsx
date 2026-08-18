import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Reel, RecommendationResult } from '@tech-recommender/shared';
import { CONFIG } from './config.js';
import {
  getReels,
  recordInteraction,
  getRecommendation,
  DebugInfo,
} from './api/client.js';
import { ReelPlayer } from './components/ReelPlayer.js';
import { RecommendationCard } from './components/RecommendationCard.js';
import { DebugPanel } from './components/DebugPanel.js';

export const App: React.FC = () => {
  const [reels, setReels] = useState<Reel[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackProgress, setPlaybackProgress] = useState(0);

  const [likedReelIds, setLikedReelIds] = useState<Set<string>>(new Set());
  const [completedReelIds, setCompletedReelIds] = useState<Set<string>>(new Set());
  const [viewedReelIds, setViewedReelIds] = useState<Set<string>>(new Set());

  const [recommendation, setRecommendation] = useState<RecommendationResult | null>(null);
  const [debugInfo, setDebugInfo] = useState<DebugInfo | undefined>(undefined);

  const [isLoadingReels, setIsLoadingReels] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingRecommendation, setIsLoadingRecommendation] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const likedReelIdsRef = useRef<Set<string>>(new Set());
  const completedReelIdsRef = useRef<Set<string>>(new Set());
  const viewedReelIdsRef = useRef<Set<string>>(new Set());
  const viewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Initial reels load
  const loadInitialReels = useCallback(async () => {
    setIsLoadingReels(true);
    setErrorMessage(null);
    try {
      const fetched = await getReels();
      setReels(fetched);
      setCurrentIndex(0);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to connect to recommendations server.'
      );
    } finally {
      setIsLoadingReels(false);
    }
  }, []);

  useEffect(() => {
    loadInitialReels();
  }, [loadInitialReels]);

  const currentReel: Reel | undefined = reels[currentIndex];

  // 2. Recommendation fetcher
  const handleFetchRecommendation = async (reelIdToUse?: string) => {
    const targetReelId = reelIdToUse || currentReel?.id;
    if (!targetReelId || isLoadingRecommendation) return;

    setIsLoadingRecommendation(true);
    setErrorMessage(null);
    try {
      const response = await getRecommendation(targetReelId, CONFIG.DEFAULT_USER_ID);
      setRecommendation(response.recommendation);
      setDebugInfo(response.debug);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to generate recommendation.'
      );
    } finally {
      setIsLoadingRecommendation(false);
    }
  };

  // 3. Playback progress & Viewed interaction tracking
  useEffect(() => {
    if (!currentReel) return;

    setPlaybackProgress(0);

    // Simulated progress bar ticker
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    progressIntervalRef.current = setInterval(() => {
      setPlaybackProgress((prev) => (prev >= 100 ? 100 : prev + 5));
    }, 300);

    // Viewed threshold tracking
    if (viewTimerRef.current) clearTimeout(viewTimerRef.current);

    if (!viewedReelIdsRef.current.has(currentReel.id)) {
      viewTimerRef.current = setTimeout(async () => {
        try {
          viewedReelIdsRef.current.add(currentReel.id);
          setViewedReelIds(new Set(viewedReelIdsRef.current));
          await recordInteraction(CONFIG.DEFAULT_USER_ID, currentReel.id, 'viewed');
        } catch {
          // Non-blocking view tracking
        }
      }, CONFIG.VIEW_THRESHOLD_MS);
    }

    return () => {
      if (viewTimerRef.current) clearTimeout(viewTimerRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [currentReel?.id]);

  // 4. Action Handlers (View, Like, Skip, Complete, Next)
  const handleView = async () => {
    if (!currentReel || viewedReelIdsRef.current.has(currentReel.id) || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    viewedReelIdsRef.current.add(currentReel.id);
    setViewedReelIds(new Set(viewedReelIdsRef.current));

    try {
      await recordInteraction(CONFIG.DEFAULT_USER_ID, currentReel.id, 'viewed');
      await handleFetchRecommendation(currentReel.id);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record view.');
      viewedReelIdsRef.current.delete(currentReel.id);
      setViewedReelIds(new Set(viewedReelIdsRef.current));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleLike = async () => {
    if (!currentReel || likedReelIdsRef.current.has(currentReel.id) || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    likedReelIdsRef.current.add(currentReel.id);
    setLikedReelIds(new Set(likedReelIdsRef.current));

    try {
      await recordInteraction(CONFIG.DEFAULT_USER_ID, currentReel.id, 'liked');
      await handleFetchRecommendation(currentReel.id);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record like.');
      likedReelIdsRef.current.delete(currentReel.id);
      setLikedReelIds(new Set(likedReelIdsRef.current));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (!currentReel || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      await recordInteraction(CONFIG.DEFAULT_USER_ID, currentReel.id, 'skipped');
      const nextIdx = (currentIndex + 1) % reels.length;
      setCurrentIndex(nextIdx);
      const nextReel = reels[nextIdx];
      if (nextReel) {
        await handleFetchRecommendation(nextReel.id);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record skip.');
      goToNextReel();
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!currentReel || completedReelIdsRef.current.has(currentReel.id) || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    completedReelIdsRef.current.add(currentReel.id);
    setCompletedReelIds(new Set(completedReelIdsRef.current));

    try {
      await recordInteraction(CONFIG.DEFAULT_USER_ID, currentReel.id, 'completed');
      await handleFetchRecommendation(currentReel.id);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record completion.');
      completedReelIdsRef.current.delete(currentReel.id);
      setCompletedReelIds(new Set(completedReelIdsRef.current));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const goToNextReel = () => {
    if (reels.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % reels.length);
  };

  const handleSelectRecommendedReel = (reelTitle: string) => {
    const targetIdx = reels.findIndex((r) => r.title === reelTitle);
    if (targetIdx !== -1) {
      setCurrentIndex(targetIdx);
      setRecommendation(null);
    } else {
      goToNextReel();
      setRecommendation(null);
    }
  };

  return (
    <>
      <header className="app-header">
        <h1 className="brand-title">
          <span>⚡</span>
          <span>TechReels</span>
        </h1>
        <span className="user-pill">{CONFIG.DEFAULT_USER_ID}</span>
      </header>

      <main className="reel-container">
        {errorMessage && (
          <div className="error-banner" role="alert">
            <span>{errorMessage}</span>
            <button className="btn-retry" onClick={() => setErrorMessage(null)}>
              Dismiss
            </button>
          </div>
        )}

        {isLoadingReels ? (
          <div className="state-center" data-testid="loading-state">
            <div className="spinner" />
            <p>Loading curated technology reels...</p>
          </div>
        ) : currentReel ? (
          <>
            <ReelPlayer
              reel={currentReel}
              currentIndex={currentIndex}
              totalReels={reels.length}
              playbackProgress={playbackProgress}
              isViewed={viewedReelIds.has(currentReel.id)}
              isLiked={likedReelIds.has(currentReel.id)}
              isCompleted={completedReelIds.has(currentReel.id)}
              isSubmitting={isSubmitting}
              onView={handleView}
              onLike={handleLike}
              onSkip={handleSkip}
              onComplete={handleComplete}
              onNext={goToNextReel}
              onRequestRecommendation={() => handleFetchRecommendation(currentReel.id)}
              isLoadingRecommendation={isLoadingRecommendation}
            />

            {recommendation && (
              <RecommendationCard
                recommendation={recommendation}
                fallbackUsed={debugInfo?.fallbackUsed}
                onSelectRecommendedReel={handleSelectRecommendedReel}
                onDismiss={() => setRecommendation(null)}
              />
            )}
          </>
        ) : (
          <div className="state-center">
            <p>No Reels found.</p>
            <button className="btn-retry" onClick={loadInitialReels}>
              Reload
            </button>
          </div>
        )}
      </main>

      <DebugPanel debugInfo={debugInfo} />
    </>
  );
};

export default App;
