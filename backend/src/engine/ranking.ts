import {
  Reel,
  UserInteraction,
  RecommendationCandidate,
} from '@tech-recommender/shared';
import { RANKING_WEIGHTS, DIFFICULTY_NUMERIC_MAP } from './config.js';
import { InferredProfile } from './inference.js';
import { getClusterRelevance } from './ontology.js';

export interface ScoredCandidate {
  candidate: RecommendationCandidate;
  reel: Reel;
}

/**
 * Generates and ranks recommendation candidates deterministically from candidate reels.
 */
export function rankCandidates(
  currentReelId: string,
  inferred: InferredProfile,
  interactions: UserInteraction[],
  allReels: Reel[]
): ScoredCandidate[] {
  // Map of interaction history by reelId
  const interactionHistoryMap = new Map<string, UserInteraction>();
  interactions.forEach((int) => {
    interactionHistoryMap.set(int.reelId, int);
  });

  // Extract all subtopics from interacted history for semantic context overlap
  const interactedSubtopics = new Set<string>();
  interactions.forEach((int) => {
    const r = allReels.find((reel) => reel.id === int.reelId);
    if (r) {
      r.subtopics.forEach((st) => interactedSubtopics.add(st.toLowerCase()));
    }
  });

  const candidates: ScoredCandidate[] = [];

  for (const reel of allReels) {
    // 1. Filter: Exclude current Reel
    if (reel.id === currentReelId) {
      continue;
    }

    // 2. Filter: Exclude strongly consumed reels (completed or liked in history)
    const existingInteraction = interactionHistoryMap.get(reel.id);
    if (
      existingInteraction &&
      (existingInteraction.interactionType === 'completed' || existingInteraction.interactionType === 'liked')
    ) {
      continue;
    }

    // 3. Filter: Exclude non-technology content when technology interest is detected
    if (inferred.isTechnology && reel.technologyRelevance < 0.3) {
      continue;
    }

    // --- Scoring Feature Computation ---

    // A. Interest Match: overlap with the inferred primary cluster
    const interestMatch = getClusterRelevance(
      inferred.cluster,
      reel.topic,
      reel.subtopics,
      reel.domain
    );

    // B. Semantic Relevance: context and subtopic overlap across user history
    let matchingSubtopics = 0;
    reel.subtopics.forEach((st) => {
      if (interactedSubtopics.has(st.toLowerCase())) {
        matchingSubtopics++;
      }
    });
    const subtopicRatio =
      reel.subtopics.length > 0 ? matchingSubtopics / reel.subtopics.length : 0;
    const semanticRelevance = Math.min(
      1.0,
      interestMatch * 0.6 + subtopicRatio * 0.4
    );

    // C. Educational Value & Technology Relevance
    const educationalValue = reel.educationalValue;
    const technologyRelevance = reel.technologyRelevance;

    // D. Difficulty Fit: distance from user's inferred difficulty level
    const reelDiffNum = DIFFICULTY_NUMERIC_MAP[reel.difficulty];
    const diffDistance = Math.abs(reelDiffNum - inferred.estimatedDifficultyNumeric);
    const difficultyFit = Math.max(0, 1.0 - diffDistance);

    // E. Novelty
    let novelty = 1.0;
    if (existingInteraction) {
      if (existingInteraction.interactionType === 'viewed') {
        novelty = 0.5;
      } else if (existingInteraction.interactionType === 'skipped') {
        novelty = 0.2;
      }
    }

    // F. Hype Penalty: higher hype with lower quality receives harsher penalty
    const hypePenalty = Number(
      Math.min(1.0, reel.hypeScore * (1.0 - reel.qualityScore * 0.5)).toFixed(3)
    );

    // G. Genericness Penalty: penalizes shallow commercial clickbait
    const genericFactor =
      reel.apparentIntent === 'Commercial'
        ? 0.4
        : reel.apparentIntent === 'Entertainment'
        ? 0.2
        : 0.0;
    const genericnessPenalty = Number(
      Math.min(1.0, Math.max(0, (reel.hypeScore - reel.educationalValue) * 0.5 + genericFactor)).toFixed(3)
    );

    // Final Deterministic Ranking Formula
    const rawScore =
      RANKING_WEIGHTS.interestMatch * interestMatch +
      RANKING_WEIGHTS.semanticRelevance * semanticRelevance +
      RANKING_WEIGHTS.educationalValue * educationalValue +
      RANKING_WEIGHTS.technologyRelevance * technologyRelevance +
      RANKING_WEIGHTS.difficultyFit * difficultyFit +
      RANKING_WEIGHTS.novelty * novelty -
      RANKING_WEIGHTS.hypePenalty * hypePenalty -
      RANKING_WEIGHTS.genericnessPenalty * genericnessPenalty;

    const finalScore = Number(Math.max(0, Math.min(1, rawScore)).toFixed(3));

    const candidate: RecommendationCandidate = {
      reelId: reel.id,
      interestMatch: Number(interestMatch.toFixed(3)),
      semanticRelevance: Number(semanticRelevance.toFixed(3)),
      educationalValue: Number(educationalValue.toFixed(3)),
      technologyRelevance: Number(technologyRelevance.toFixed(3)),
      difficultyFit: Number(difficultyFit.toFixed(3)),
      novelty: Number(novelty.toFixed(3)),
      hypePenalty,
      genericnessPenalty,
      finalScore,
    };

    candidates.push({ candidate, reel });
  }

  // Sort descending by finalScore, tiebreak by educationalValue then qualityScore
  candidates.sort((a, b) => {
    if (b.candidate.finalScore !== a.candidate.finalScore) {
      return b.candidate.finalScore - a.candidate.finalScore;
    }
    if (b.reel.educationalValue !== a.reel.educationalValue) {
      return b.reel.educationalValue - a.reel.educationalValue;
    }
    return b.reel.qualityScore - a.reel.qualityScore;
  });

  return candidates;
}
