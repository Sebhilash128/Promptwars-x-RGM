import { z } from 'zod';

/**
 * ============================================================================
 * SHARED ENUMS
 * ============================================================================
 */

export const DifficultyEnum = z.enum(['Beginner', 'Intermediate', 'Advanced']);
export type Difficulty = z.infer<typeof DifficultyEnum>;

export const ConfidenceEnum = z.enum(['High', 'Medium', 'Low']);
export type Confidence = z.infer<typeof ConfidenceEnum>;

export const RecommendationCategoryEnum = z.enum([
  'AI',
  'DSA',
  'Java',
  'HLD',
  'Cybersecurity',
  'Cloud',
  'Hardware',
  'Career',
  'Other',
]);
export type RecommendationCategory = z.infer<typeof RecommendationCategoryEnum>;

export const InteractionTypeEnum = z.enum(['viewed', 'completed', 'liked', 'skipped']);
export type InteractionType = z.infer<typeof InteractionTypeEnum>;

/**
 * ============================================================================
 * 1. REEL CONTRACT
 * Represents a single video/reel with content attributes, context, and quality metrics.
 * Note: Topic, context, intent, and quality metrics are intrinsic to the Reel.
 * User interest is NOT stored here and must be inferred from multiple interactions.
 * ============================================================================
 */

export const ReelSchema = z.object({
  id: z.string().min(1, 'Reel id is required'),
  title: z.string().min(1, 'Reel title is required'),
  description: z.string(),
  category: z.string().min(1, 'Category is required'),
  topic: z.string().min(1, 'Topic is required'),
  subtopics: z.array(z.string()).default([]),
  domain: z.string().min(1, 'Domain is required'),
  context: z.string().min(1, 'Context is required'),
  apparentIntent: z.string().min(1, 'Apparent intent is required'),
  difficulty: DifficultyEnum,
  educationalValue: z.number().min(0).max(1, 'educationalValue must be between 0 and 1'),
  technologyRelevance: z.number().min(0).max(1, 'technologyRelevance must be between 0 and 1'),
  hypeScore: z.number().min(0).max(1, 'hypeScore must be between 0 and 1'),
  qualityScore: z.number().min(0).max(1, 'qualityScore must be between 0 and 1'),
});

export type Reel = z.infer<typeof ReelSchema>;

/**
 * ============================================================================
 * 2. USER INTERACTION CONTRACT
 * Captures a student's engagement event with a specific Reel.
 * ============================================================================
 */

export const UserInteractionSchema = z.object({
  id: z.string().min(1, 'Interaction id is required'),
  userId: z.string().min(1, 'User id is required'),
  reelId: z.string().min(1, 'Reel id is required'),
  interactionType: InteractionTypeEnum,
  timestamp: z.union([
    z.string().datetime({ message: 'Timestamp must be a valid ISO 8601 string or numeric timestamp' }),
    z.number().int().nonnegative(),
  ]),
});

export type UserInteraction = z.infer<typeof UserInteractionSchema>;

/**
 * ============================================================================
 * 3. INTEREST EVIDENCE CONTRACT
 * Stores concrete supporting evidence linking interaction sources to an inferred interest.
 * ============================================================================
 */

export const InterestEvidenceSchema = z.object({
  sourceReelIds: z.array(z.string().min(1)).min(1, 'At least one source reel ID is required for evidence'),
  evidence: z.string().min(1, 'Evidence description is required'),
  relevanceScore: z.number().min(0).max(1, 'relevanceScore must be between 0 and 1'),
});

export type InterestEvidence = z.infer<typeof InterestEvidenceSchema>;

/**
 * ============================================================================
 * 4. USER INTEREST CONTRACT
 * Represents a broader underlying technology interest inferred from multiple Reel interactions.
 * ============================================================================
 */

export const UserInterestSchema = z.object({
  interest: z.string().min(1, 'Interest name is required'),
  score: z.number().min(0).max(1, 'Interest score must be between 0 and 1'),
  confidence: ConfidenceEnum,
  supportingEvidence: z.array(InterestEvidenceSchema).default([]),
});

export type UserInterest = z.infer<typeof UserInterestSchema>;

/**
 * ============================================================================
 * 5. RECOMMENDATION CANDIDATE CONTRACT
 * Future ranking and scoring inputs for a candidate Reel evaluated against inferred interests.
 * ============================================================================
 */

export const RecommendationCandidateSchema = z.object({
  reelId: z.string().min(1, 'Candidate reel id is required'),
  interestMatch: z.number().min(0).max(1, 'interestMatch must be between 0 and 1'),
  semanticRelevance: z.number().min(0).max(1, 'semanticRelevance must be between 0 and 1'),
  educationalValue: z.number().min(0).max(1, 'educationalValue must be between 0 and 1'),
  technologyRelevance: z.number().min(0).max(1, 'technologyRelevance must be between 0 and 1'),
  difficultyFit: z.number().min(0).max(1, 'difficultyFit must be between 0 and 1'),
  novelty: z.number().min(0).max(1, 'novelty must be between 0 and 1'),
  hypePenalty: z.number().min(0).max(1, 'hypePenalty must be between 0 and 1'),
  genericnessPenalty: z.number().min(0).max(1, 'genericnessPenalty must be between 0 and 1'),
  finalScore: z.number().min(0).max(1, 'finalScore must be between 0 and 1'),
});

export type RecommendationCandidate = z.infer<typeof RecommendationCandidateSchema>;

/**
 * ============================================================================
 * 6. RECOMMENDATION RESULT CONTRACT
 * Exactly matches the required output structure for the hackathon recommendation output.
 * ============================================================================
 */

export const RecommendationResultSchema = z.object({
  currentReel: z.string().min(1, 'Current reel reference is required'),
  interestDetected: z.string().min(1, 'Interest detected is required'),
  why: z.string().min(1, 'Why explanation is required'),
  recommendedTechReel: z.string().min(1, 'Recommended tech reel is required'),
  category: RecommendationCategoryEnum,
  whyThisRecommendation: z.string().min(1, 'Why this recommendation explanation is required'),
  difficulty: DifficultyEnum,
  confidence: ConfidenceEnum,
});

export type RecommendationResult = z.infer<typeof RecommendationResultSchema>;
