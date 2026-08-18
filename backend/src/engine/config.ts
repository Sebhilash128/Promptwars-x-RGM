/**
 * Centralized configuration constants for Stage 2 recommendation engine.
 * Keeps all weights, thresholds, and decay parameters in one documented place.
 */

export const INTERACTION_WEIGHTS = {
  viewed: 0.25,
  completed: 0.65,
  liked: 1.0,
  skipped: -0.5,
} as const;

export const RECENCY_CONFIG = {
  /** Half-life in hours for exponential recency decay */
  halfLifeHours: 24,
  /** Minimum recency multiplier to prevent older interactions from vanishing completely */
  minRecencyWeight: 0.5,
} as const;

export const RANKING_WEIGHTS = {
  /** Weight for matching the inferred broader latent interest */
  interestMatch: 0.30,
  /** Weight for semantic keyword / context overlap */
  semanticRelevance: 0.20,
  /** Weight for intrinsic educational value */
  educationalValue: 0.15,
  /** Weight for technology relevance */
  technologyRelevance: 0.15,
  /** Weight for matching user inferred difficulty */
  difficultyFit: 0.10,
  /** Weight for novelty (unseen vs previously viewed) */
  novelty: 0.10,
  /** Subtracted penalty multiplier for hype score (higher hype = greater penalty) */
  hypePenalty: 0.40,
  /** Subtracted penalty multiplier for generic / clickbait content */
  genericnessPenalty: 0.20,
} as const;

export const CONFIDENCE_THRESHOLDS = {
  /** Minimum weighted interest score for High confidence */
  highMinScore: 0.65,
  /** Minimum number of supporting reel interactions for High confidence */
  highMinEvidenceCount: 3,
  /** Minimum dominance ratio (top score / total score) for High confidence */
  highMinDominanceRatio: 0.40,
  /** Minimum weighted score for Medium confidence */
  mediumMinScore: 0.25,
  /** Minimum supporting reels for Medium confidence */
  mediumMinEvidenceCount: 1,
} as const;

export const DIFFICULTY_NUMERIC_MAP = {
  Beginner: 0.2,
  Intermediate: 0.6,
  Advanced: 1.0,
} as const;
