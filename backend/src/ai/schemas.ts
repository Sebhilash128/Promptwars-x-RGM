import { z } from 'zod';
import { ConfidenceEnum, InterestEvidenceSchema } from '@tech-recommender/shared';

/**
 * Zod schema for AI single-reel semantic content analysis.
 */
export const AIContentAnalysisSchema = z.object({
  primaryDomain: z.string().min(1, 'primaryDomain is required'),
  topics: z.array(z.string()).min(1, 'At least one topic is required'),
  subtopics: z.array(z.string()).default([]),
  intent: z.string().min(1, 'intent is required'),
  technologyAreas: z.array(z.string()).default([]),
  semanticSummary: z.string().min(1, 'semanticSummary is required'),
  confidence: z.number().min(0).max(1, 'confidence must be between 0 and 1'),
});

export type AIContentAnalysis = z.infer<typeof AIContentAnalysisSchema>;

/**
 * Zod schema for AI multi-reel latent interest inference.
 */
export const AIInterestInferenceSchema = z.object({
  primaryInterest: z.string().min(1, 'primaryInterest is required'),
  subInterests: z.array(z.string()).default([]),
  confidence: ConfidenceEnum,
  supportingEvidence: z.array(InterestEvidenceSchema).min(1, 'At least one supporting evidence is required'),
});

export type AIInterestInference = z.infer<typeof AIInterestInferenceSchema>;

/**
 * Zod schema for AI candidate semantic scoring.
 */
export const AISemanticCandidateScoreSchema = z.object({
  reelId: z.string().min(1, 'reelId is required'),
  semanticRelevance: z.number().min(0).max(1, 'semanticRelevance must be between 0 and 1'),
  reason: z.string().min(1, 'reason is required'),
});

export type AISemanticCandidateScore = z.infer<typeof AISemanticCandidateScoreSchema>;

/**
 * Zod schema for AI-generated grounded explanation.
 */
export const AIExplanationSchema = z.object({
  why: z.string().min(1, 'why explanation is required'),
  whyThisRecommendation: z.string().min(1, 'whyThisRecommendation is required'),
  supportingReelIds: z.array(z.string().min(1)).min(1, 'At least one supportingReelId is required'),
});

export type AIExplanation = z.infer<typeof AIExplanationSchema>;
