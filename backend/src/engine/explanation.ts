import {
  Reel,
  RecommendationResult,
  RecommendationCategoryEnum,
  RecommendationCategory,
} from '@tech-recommender/shared';
import { InferredProfile } from './inference.js';
import { ScoredCandidate } from './ranking.js';

/**
 * Builds grounded, evidence-based RecommendationResult.
 */
export function buildRecommendationResult(
  currentReel: Reel,
  inferred: InferredProfile,
  topCandidate: ScoredCandidate,
  allInteractedReels: Reel[]
): RecommendationResult {
  const candidateReel = topCandidate.reel;

  // 1. Current Reel Reference
  const currentReelStr = `${currentReel.title} (${currentReel.id})`;

  // 2. Interest Detected
  const interestDetected = inferred.userInterest.interest;

  // 3. Grounded 'Why' Explanation
  let whyStr = '';
  if (allInteractedReels.length > 1) {
    const reelTitles = allInteractedReels.map((r) => `"${r.title}"`).slice(0, 3).join(', ');
    const extraCount = allInteractedReels.length > 3 ? ` and ${allInteractedReels.length - 3} other reel(s)` : '';
    whyStr = `Interactions across ${reelTitles}${extraCount} (spanning ${inferred.cluster.relatedDomains.join(' and ')}) indicate a broader underlying focus on ${interestDetected} rather than an isolated interest in "${currentReel.topic}".`;
  } else {
    whyStr = `Direct positive engagement with "${currentReel.title}" (topic: ${currentReel.topic}) suggests an initial interest in ${interestDetected}.`;
  }

  // 4. Recommended Tech Reel Title
  const recommendedTechReel = candidateReel.title;

  // 5. Recommendation Category
  let category: RecommendationCategory = 'Other';
  const parsedCat = RecommendationCategoryEnum.safeParse(candidateReel.category);
  if (parsedCat.success) {
    category = parsedCat.data;
  } else {
    category = inferred.cluster.category;
  }

  // 6. 'Why This Recommendation' Explanation
  const whyThisRecommendation = `Extends the student's inferred ${interestDetected} interest with high educational content on ${candidateReel.topic} (${candidateReel.subtopics.slice(0, 3).join(', ')}), featuring high technical depth (quality score: ${(candidateReel.qualityScore * 100).toFixed(0)}%) while avoiding clickbait hype.`;

  return {
    currentReel: currentReelStr,
    interestDetected,
    why: whyStr,
    recommendedTechReel,
    category,
    whyThisRecommendation,
    difficulty: candidateReel.difficulty,
    confidence: inferred.userInterest.confidence,
  };
}
