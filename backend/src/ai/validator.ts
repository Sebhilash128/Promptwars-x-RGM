import { Reel, UserInteraction } from '@tech-recommender/shared';
import { AIInterestInference, AIExplanation, AISemanticCandidateScore } from './schemas.js';
import { AIHallucinationError } from './errors.js';

/**
 * Validates that all supportingReelIds referenced in AIInterestInference exist in the actual user interactions.
 */
export function validateInferredInterestEvidence(
  aiInterest: AIInterestInference,
  interactions: UserInteraction[]
): void {
  const validHistoryIds = new Set(interactions.map((i) => i.reelId));
  const invalidIds: string[] = [];

  aiInterest.supportingEvidence.forEach((evidence) => {
    evidence.sourceReelIds.forEach((id) => {
      if (!validHistoryIds.has(id)) {
        invalidIds.push(id);
      }
    });
  });

  if (invalidIds.length > 0) {
    throw new AIHallucinationError(
      `AI interest inference referenced hallucinated source reel IDs not in user history: ${invalidIds.join(', ')}`,
      invalidIds
    );
  }
}

/**
 * Validates that all candidate reel IDs scored by AI exist in the pre-filtered candidate pool.
 */
export function validateCandidateScores(
  scores: AISemanticCandidateScore[],
  validCandidates: Reel[]
): void {
  const validCandidateIds = new Set(validCandidates.map((c) => c.id));
  const invalidIds = scores.map((s) => s.reelId).filter((id) => !validCandidateIds.has(id));

  if (invalidIds.length > 0) {
    throw new AIHallucinationError(
      `AI candidate scores referenced non-existent candidate reel IDs: ${invalidIds.join(', ')}`,
      invalidIds
    );
  }
}

/**
 * Validates that an AI-generated explanation only references reel IDs that exist in the user's interaction history.
 */
export function validateAIExplanation(
  explanation: AIExplanation,
  interactions: UserInteraction[]
): void {
  const validHistoryIds = new Set(interactions.map((i) => i.reelId));
  const invalidIds = explanation.supportingReelIds.filter((id) => !validHistoryIds.has(id));

  if (invalidIds.length > 0) {
    throw new AIHallucinationError(
      `AI explanation referenced hallucinated reel IDs not in user history: ${invalidIds.join(', ')}`,
      invalidIds
    );
  }
}
