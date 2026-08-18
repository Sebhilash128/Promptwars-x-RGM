import {
  UserInteraction,
  Reel,
  UserInterest,
  Confidence,
  Difficulty,
  InterestEvidence,
} from '@tech-recommender/shared';
import { CONFIDENCE_THRESHOLDS, DIFFICULTY_NUMERIC_MAP } from './config.js';
import { SEMANTIC_CLUSTERS, SemanticCluster, getClusterRelevance } from './ontology.js';
import { calculateEngagementWeight } from './weighting.js';

export interface InferredProfile {
  userInterest: UserInterest;
  clusterKey: string;
  cluster: SemanticCluster;
  estimatedDifficulty: Difficulty;
  estimatedDifficultyNumeric: number;
  totalEngagementScore: number;
  isTechnology: boolean;
}

/**
 * Infers broader latent technology interest from multiple Reel interactions.
 */
export function inferUserInterest(
  interactions: UserInteraction[],
  reelsMap: Map<string, Reel>
): InferredProfile {
  if (interactions.length === 0) {
    return {
      userInterest: {
        interest: 'General Technology & Software Engineering',
        score: 0.3,
        confidence: 'Low',
        supportingEvidence: [],
      },
      clusterKey: 'softwareEngineering',
      cluster: SEMANTIC_CLUSTERS.softwareEngineering,
      estimatedDifficulty: 'Beginner',
      estimatedDifficultyNumeric: 0.2,
      totalEngagementScore: 0,
      isTechnology: true,
    };
  }

  // Accumulate weighted scores and evidence for each semantic cluster
  const clusterScores: Record<string, number> = {};
  const clusterEvidence: Record<string, { reelId: string; evidence: string; weight: number }[]> = {};

  for (const key of Object.keys(SEMANTIC_CLUSTERS)) {
    clusterScores[key] = 0;
    clusterEvidence[key] = [];
  }

  let totalDifficultyWeight = 0;
  let weightedDifficultySum = 0;

  interactions.forEach((interaction, index) => {
    const reel = reelsMap.get(interaction.reelId);
    if (!reel) return;

    const engagement = calculateEngagementWeight(interaction, index, interactions);

    // Track user difficulty profile from consumed/viewed content
    if (engagement > 0) {
      const diffVal = DIFFICULTY_NUMERIC_MAP[reel.difficulty];
      weightedDifficultySum += diffVal * engagement;
      totalDifficultyWeight += engagement;
    }

    // Evaluate relevance against each semantic cluster
    for (const [clusterKey, cluster] of Object.entries(SEMANTIC_CLUSTERS)) {
      const relevance = getClusterRelevance(cluster, reel.topic, reel.subtopics, reel.domain);
      if (relevance > 0) {
        const signalStrength = engagement * relevance * (reel.qualityScore || 0.5);
        clusterScores[clusterKey] += signalStrength;

        if (engagement > 0) {
          clusterEvidence[clusterKey].push({
            reelId: reel.id,
            evidence: `${interaction.interactionType.toUpperCase()} "${reel.title}" (topic: ${reel.topic}, domain: ${reel.domain})`,
            weight: signalStrength,
          });
        }
      }
    }
  });

  // Find top semantic cluster
  let topClusterKey = 'softwareEngineering';
  let maxScore = -Infinity;
  let totalPositiveScore = 0;

  for (const [key, score] of Object.entries(clusterScores)) {
    if (score > 0) {
      totalPositiveScore += score;
    }
    if (score > maxScore) {
      maxScore = score;
      topClusterKey = key;
    }
  }

  const topCluster = SEMANTIC_CLUSTERS[topClusterKey];
  const supportingItems = clusterEvidence[topClusterKey] || [];
  const uniqueSourceReelIds = Array.from(new Set(supportingItems.map((e) => e.reelId)));

  // Normalize score between [0, 1]
  const normalizedScore = Math.min(1, Math.max(0, 1 - Math.exp(-Math.max(0, maxScore) / 1.0)));

  // Dominance ratio = topClusterScore / totalPositiveScores
  const dominanceRatio = totalPositiveScore > 0 ? Math.max(0, maxScore) / totalPositiveScore : 0;

  // Determine deterministic confidence
  let confidence: Confidence = 'Low';
  if (
    uniqueSourceReelIds.length >= CONFIDENCE_THRESHOLDS.highMinEvidenceCount &&
    normalizedScore >= CONFIDENCE_THRESHOLDS.highMinScore &&
    dominanceRatio >= CONFIDENCE_THRESHOLDS.highMinDominanceRatio
  ) {
    confidence = 'High';
  } else if (
    uniqueSourceReelIds.length >= CONFIDENCE_THRESHOLDS.mediumMinEvidenceCount &&
    normalizedScore >= CONFIDENCE_THRESHOLDS.mediumMinScore
  ) {
    confidence = 'Medium';
  } else {
    confidence = 'Low';
  }

  // Format supporting evidence records
  const supportingEvidence: InterestEvidence[] = [];
  if (uniqueSourceReelIds.length > 0) {
    const evidenceSummary = `Consistent positive engagement across ${uniqueSourceReelIds.length} related reel(s): ${supportingItems
      .slice(0, 4)
      .map((s) => s.evidence)
      .join('; ')}.`;

    supportingEvidence.push({
      sourceReelIds: uniqueSourceReelIds,
      evidence: evidenceSummary,
      relevanceScore: Number(normalizedScore.toFixed(3)),
    });
  }

  // Determine estimated user difficulty
  const rawDiff = totalDifficultyWeight > 0 ? weightedDifficultySum / totalDifficultyWeight : 0.2;
  let estimatedDifficulty: Difficulty = 'Beginner';
  if (rawDiff >= 0.75) {
    estimatedDifficulty = 'Advanced';
  } else if (rawDiff >= 0.4) {
    estimatedDifficulty = 'Intermediate';
  } else {
    estimatedDifficulty = 'Beginner';
  }

  const userInterest: UserInterest = {
    interest: topCluster.interestName,
    score: Number(normalizedScore.toFixed(3)),
    confidence,
    supportingEvidence,
  };

  return {
    userInterest,
    clusterKey: topClusterKey,
    cluster: topCluster,
    estimatedDifficulty,
    estimatedDifficultyNumeric: rawDiff,
    totalEngagementScore: maxScore,
    isTechnology: topCluster.isTechnology,
  };
}
