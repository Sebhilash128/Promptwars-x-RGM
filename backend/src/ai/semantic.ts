import { Reel, UserInteraction } from '@tech-recommender/shared';
import { AIProvider } from './provider.js';
import { AIInterestInference, AISemanticCandidateScore } from './schemas.js';
import { validateCandidateScores, validateInferredInterestEvidence } from './validator.js';

export interface SemanticAnalysisResult {
  aiInterest: AIInterestInference;
  candidateScoresMap: Map<string, number>;
}

/**
 * Runs open-vocabulary semantic interest inference and candidate scoring using the configured AIProvider.
 */
export async function performSemanticAugmentation(
  aiProvider: AIProvider,
  interactions: UserInteraction[],
  candidates: Reel[],
  catalog: Reel[]
): Promise<SemanticAnalysisResult> {
  // 1. Infer latent interest via AI
  const aiInterest = await aiProvider.inferInterest(interactions, catalog);
  validateInferredInterestEvidence(aiInterest, interactions);

  // 2. Score pre-filtered candidates via AI
  const aiCandidateScores = await aiProvider.scoreCandidates(aiInterest, candidates);
  validateCandidateScores(aiCandidateScores, candidates);

  const candidateScoresMap = new Map<string, number>();
  aiCandidateScores.forEach((scoreItem) => {
    candidateScoresMap.set(scoreItem.reelId, scoreItem.semanticRelevance);
  });

  return {
    aiInterest,
    candidateScoresMap,
  };
}
