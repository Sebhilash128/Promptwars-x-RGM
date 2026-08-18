import {
  Reel,
  UserInteraction,
  RecommendationResult,
  RecommendationResultSchema,
  RecommendationCategoryEnum,
  RecommendationCategory,
  RecommendationCandidate,
  SEED_REELS,
} from '@tech-recommender/shared';
import { inferUserInterest, InferredProfile } from './inference.js';
import { rankCandidates, ScoredCandidate } from './ranking.js';
import { buildRecommendationResult } from './explanation.js';
import { AIProvider, MockAIProvider, OpenAIProvider, createDefaultAIProvider } from '../ai/provider.js';
import { performSemanticAugmentation } from '../ai/semantic.js';
import { generateAIExplanation } from '../ai/explanation.js';
import { AIInterestInference } from '../ai/schemas.js';

export const HYBRID_WEIGHTS = {
  deterministicWeight: 0.60,
  semanticWeight: 0.40,
} as const;

export interface HybridScoredCandidate {
  reelId: string;
  deterministicScore: number;
  aiSemanticScore: number;
  hybridScore: number;
  title: string;
}

export interface HybridRecommendationOutput {
  recommendation: RecommendationResult;
  debug: {
    mode: 'hybrid' | 'deterministic';
    deterministicInterest: InferredProfile['userInterest'];
    aiInterest?: AIInterestInference;
    hybridScores: HybridScoredCandidate[];
    candidateScores: RecommendationCandidate[];
    fallbackUsed: boolean;
    fallbackReason?: string;
    aiLatencyMs?: number;
  };
}

export interface HybridRecommendOptions {
  mode?: 'hybrid' | 'deterministic';
  provider?: AIProvider;
}

// Default provider instance dynamically selected via createDefaultAIProvider
let defaultProvider: AIProvider = createDefaultAIProvider();

export function setDefaultAIProvider(provider: AIProvider) {
  defaultProvider = provider;
}

export function getDefaultAIProvider(): AIProvider {
  return defaultProvider;
}

/**
 * Stage 3 Hybrid Recommendation Engine.
 * Combines Stage 2 deterministic safety & ranking with Stage 3 open-vocabulary AI semantic reasoning.
 */
export async function recommendHybrid(
  currentReelId: string,
  interactions: UserInteraction[],
  allReels: Reel[] = SEED_REELS,
  options?: HybridRecommendOptions
): Promise<HybridRecommendationOutput> {
  const mode = options?.mode || 'hybrid';
  const provider = options?.provider || defaultProvider;

  const reelsMap = new Map<string, Reel>();
  allReels.forEach((r) => reelsMap.set(r.id, r));

  const currentReel = reelsMap.get(currentReelId);
  if (!currentReel) {
    throw new Error(`Current reel with ID "${currentReelId}" was not found in catalog.`);
  }

  // 1. Stage 2 Deterministic Baseline Analysis & Hard Safety Filtering
  const inferred = inferUserInterest(interactions, reelsMap);
  const deterministicCandidates = rankCandidates(currentReelId, inferred, interactions, allReels);

  if (deterministicCandidates.length === 0) {
    throw new Error('No valid recommendation candidates found after deterministic filtering.');
  }

  // Collect interacted reels for explanation grounding
  const interactedReels: Reel[] = [];
  const seenIds = new Set<string>();
  interactions.forEach((int) => {
    if (!seenIds.has(int.reelId)) {
      seenIds.add(int.reelId);
      const r = reelsMap.get(int.reelId);
      if (r) interactedReels.push(r);
    }
  });

  // Stage 2 Deterministic baseline result (our guaranteed safety fallback)
  const deterministicTopCandidate = deterministicCandidates[0];
  const deterministicResult = buildRecommendationResult(
    currentReel,
    inferred,
    deterministicTopCandidate,
    interactedReels
  );

  // If deterministic mode requested, return Stage 2 result directly
  if (mode === 'deterministic') {
    return {
      recommendation: RecommendationResultSchema.parse(deterministicResult),
      debug: {
        mode: 'deterministic',
        deterministicInterest: inferred.userInterest,
        hybridScores: deterministicCandidates.map((c) => ({
          reelId: c.reel.id,
          deterministicScore: c.candidate.finalScore,
          aiSemanticScore: c.candidate.semanticRelevance,
          hybridScore: c.candidate.finalScore,
          title: c.reel.title,
        })),
        candidateScores: deterministicCandidates.map((c) => c.candidate),
        fallbackUsed: false,
      },
    };
  }

  // 2. Stage 3 AI Semantic Augmentation Layer with Automatic Safety Fallback
  const startTime = Date.now();
  let fallbackUsed = false;
  let fallbackReason: string | undefined = undefined;
  let aiInterest: AIInterestInference | undefined = undefined;

  try {
    const candidateReels = deterministicCandidates.map((c) => c.reel);

    // AI Semantic Analysis & Candidate Scoring
    const semanticResult = await performSemanticAugmentation(
      provider,
      interactions,
      candidateReels,
      allReels
    );
    aiInterest = semanticResult.aiInterest;

    // 3. Compute Hybrid Ranking Scores
    const hybridScoredCandidates: {
      scored: ScoredCandidate;
      hybridScore: number;
      aiSemanticScore: number;
    }[] = deterministicCandidates.map((c) => {
      const aiScore = semanticResult.candidateScoresMap.get(c.reel.id) ?? c.candidate.semanticRelevance;
      // Modulate AI semantic score by difficulty fit to strictly preserve difficulty safety constraint
      const effectiveAiScore = aiScore * (0.3 + 0.7 * c.candidate.difficultyFit);
      const rawHybrid =
        HYBRID_WEIGHTS.deterministicWeight * c.candidate.finalScore +
        HYBRID_WEIGHTS.semanticWeight * effectiveAiScore;
      const clampedHybrid = Number(Math.max(0, Math.min(1, rawHybrid)).toFixed(3));

      return {
        scored: {
          candidate: {
            ...c.candidate,
            finalScore: clampedHybrid,
          },
          reel: c.reel,
        },
        hybridScore: clampedHybrid,
        aiSemanticScore: aiScore,
      };
    });

    // Sort descending by hybridScore (tiebreak by educationalValue and qualityScore)
    hybridScoredCandidates.sort((a, b) => {
      if (b.hybridScore !== a.hybridScore) {
        return b.hybridScore - a.hybridScore;
      }
      if (b.scored.reel.educationalValue !== a.scored.reel.educationalValue) {
        return b.scored.reel.educationalValue - a.scored.reel.educationalValue;
      }
      return b.scored.reel.qualityScore - a.scored.reel.qualityScore;
    });

    const topHybridCandidate = hybridScoredCandidates[0].scored;

    // 4. Generate AI Grounded Explanation
    let why = deterministicResult.why;
    let whyThisRecommendation = deterministicResult.whyThisRecommendation;

    try {
      const explanationOutput = await generateAIExplanation(
        provider,
        currentReel,
        aiInterest,
        topHybridCandidate.reel,
        interactions,
        allReels
      );
      why = explanationOutput.why;
      whyThisRecommendation = explanationOutput.whyThisRecommendation;
    } catch (expErr: unknown) {
      // Explanation generation failure falls back to deterministic explanation safely
      console.warn('[HybridRecommender] AI explanation validation failed, using deterministic explanation:', expErr);
    }

    // Determine category
    let category: RecommendationCategory = 'Other';
    const parsedCat = RecommendationCategoryEnum.safeParse(topHybridCandidate.reel.category);
    if (parsedCat.success) {
      category = parsedCat.data;
    } else {
      category = inferred.cluster.category;
    }

    const hybridResult: RecommendationResult = {
      currentReel: `${currentReel.title} (${currentReel.id})`,
      interestDetected: aiInterest?.primaryInterest || inferred.userInterest.interest,
      why,
      recommendedTechReel: topHybridCandidate.reel.title,
      category,
      whyThisRecommendation,
      difficulty: topHybridCandidate.reel.difficulty,
      confidence: aiInterest?.confidence || inferred.userInterest.confidence,
    };

    const validatedResult = RecommendationResultSchema.parse(hybridResult);
    const aiLatencyMs = Date.now() - startTime;

    return {
      recommendation: validatedResult,
      debug: {
        mode: 'hybrid',
        deterministicInterest: inferred.userInterest,
        aiInterest,
        hybridScores: hybridScoredCandidates.map((c) => ({
          reelId: c.scored.reel.id,
          deterministicScore: c.scored.candidate.interestMatch,
          aiSemanticScore: c.aiSemanticScore,
          hybridScore: c.hybridScore,
          title: c.scored.reel.title,
        })),
        candidateScores: hybridScoredCandidates.map((c) => c.scored.candidate),
        fallbackUsed: false,
        aiLatencyMs,
      },
    };
  } catch (err: unknown) {
    // Automatic fallback to Stage 2 deterministic recommendation
    fallbackUsed = true;
    fallbackReason = err instanceof Error ? err.message : String(err);

    return {
      recommendation: RecommendationResultSchema.parse(deterministicResult),
      debug: {
        mode: 'hybrid',
        deterministicInterest: inferred.userInterest,
        hybridScores: deterministicCandidates.map((c) => ({
          reelId: c.reel.id,
          deterministicScore: c.candidate.finalScore,
          aiSemanticScore: c.candidate.semanticRelevance,
          hybridScore: c.candidate.finalScore,
          title: c.reel.title,
        })),
        candidateScores: deterministicCandidates.map((c) => c.candidate),
        fallbackUsed: true,
        fallbackReason,
        aiLatencyMs: Date.now() - startTime,
      },
    };
  }
}
