import {
  UserInteraction,
  Reel,
  RecommendationResult,
  RecommendationCandidate,
  UserInterest,
  SEED_REELS,
} from '@tech-recommender/shared';
import { inferUserInterest, InferredProfile } from './inference.js';
import { rankCandidates, ScoredCandidate } from './ranking.js';
import { buildRecommendationResult } from './explanation.js';

export interface RecommendationEngineOutput {
  recommendation: RecommendationResult;
  debug: {
    inferredProfile: {
      interest: UserInterest;
      clusterKey: string;
      estimatedDifficulty: string;
      totalEngagementScore: number;
    };
    candidatesEvaluated: number;
    candidateScores: RecommendationCandidate[];
  };
}

/**
 * Main entry point for the Stage 2 deterministic recommendation engine.
 */
export function recommendReel(
  currentReelId: string,
  interactions: UserInteraction[],
  allReels: Reel[] = SEED_REELS
): RecommendationEngineOutput {
  const reelsMap = new Map<string, Reel>();
  allReels.forEach((r) => reelsMap.set(r.id, r));

  const currentReel = reelsMap.get(currentReelId);
  if (!currentReel) {
    throw new Error(`Current reel with ID "${currentReelId}" was not found in catalog.`);
  }

  // 1. Infer latent user interest and capability profile
  const inferred: InferredProfile = inferUserInterest(interactions, reelsMap);

  // 2. Rank candidates from catalog
  const rankedCandidates: ScoredCandidate[] = rankCandidates(
    currentReelId,
    inferred,
    interactions,
    allReels
  );

  if (rankedCandidates.length === 0) {
    throw new Error('No valid recommendation candidates found after filtering.');
  }

  const topCandidate = rankedCandidates[0];

  // 3. Collect all unique interacted reels for explanation grounding
  const interactedReels: Reel[] = [];
  const seenIds = new Set<string>();
  interactions.forEach((int) => {
    if (!seenIds.has(int.reelId)) {
      seenIds.add(int.reelId);
      const r = reelsMap.get(int.reelId);
      if (r) interactedReels.push(r);
    }
  });

  // 4. Generate structured RecommendationResult
  const recommendation = buildRecommendationResult(
    currentReel,
    inferred,
    topCandidate,
    interactedReels
  );

  return {
    recommendation,
    debug: {
      inferredProfile: {
        interest: inferred.userInterest,
        clusterKey: inferred.clusterKey,
        estimatedDifficulty: inferred.estimatedDifficulty,
        totalEngagementScore: Number(inferred.totalEngagementScore.toFixed(3)),
      },
      candidatesEvaluated: rankedCandidates.length,
      candidateScores: rankedCandidates.map((c) => c.candidate),
    },
  };
}
