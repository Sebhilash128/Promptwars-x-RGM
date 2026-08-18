import {
  Reel,
  UserInteraction,
  RecommendationResult,
  RecommendationCategory,
  RecommendationCategoryEnum,
} from '@tech-recommender/shared';
import { AIProvider } from './provider.js';
import { AIInterestInference } from './schemas.js';
import { validateAIExplanation } from './validator.js';

export async function generateAIExplanation(
  aiProvider: AIProvider,
  currentReel: Reel,
  aiInterest: AIInterestInference,
  recommendedReel: Reel,
  interactions: UserInteraction[],
  catalog: Reel[]
): Promise<{ why: string; whyThisRecommendation: string }> {
  const explanation = await aiProvider.generateExplanation(
    currentReel,
    aiInterest,
    recommendedReel,
    interactions,
    catalog
  );

  // Validate that all cited supportingReelIds exist in interaction history
  validateAIExplanation(explanation, interactions);

  return {
    why: explanation.why,
    whyThisRecommendation: explanation.whyThisRecommendation,
  };
}
