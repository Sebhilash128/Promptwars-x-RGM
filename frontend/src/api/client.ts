import {
  Reel,
  ReelSchema,
  UserInteraction,
  UserInteractionSchema,
  RecommendationResult,
  RecommendationResultSchema,
  InteractionType,
} from '@tech-recommender/shared';
import { CONFIG } from '../config.js';
import { z } from 'zod';

const GetReelsResponseSchema = z.object({
  success: z.boolean(),
  count: z.number(),
  reels: z.array(ReelSchema),
});

const GetReelResponseSchema = z.object({
  success: z.boolean(),
  reel: ReelSchema,
});

const RecordInteractionResponseSchema = z.object({
  success: z.boolean(),
  interaction: UserInteractionSchema,
});

export interface DebugInfo {
  mode: 'hybrid' | 'deterministic';
  deterministicInterest?: {
    interest: string;
    confidence: string;
    score: number;
  };
  aiInterest?: {
    primaryInterest: string;
    subInterests: string[];
    confidence: string;
  };
  hybridScores?: {
    reelId: string;
    deterministicScore: number;
    aiSemanticScore: number;
    hybridScore: number;
    title: string;
  }[];
  fallbackUsed: boolean;
  fallbackReason?: string;
  aiLatencyMs?: number;
}

export interface RecommendationResponse {
  success: boolean;
  recommendation: RecommendationResult;
  debug?: DebugInfo;
}

/**
 * Fetch all available Reels from the backend.
 */
export async function getReels(): Promise<Reel[]> {
  const res = await fetch(`${CONFIG.API_BASE_URL}/reels`);
  if (!res.ok) {
    throw new Error(`Failed to fetch reels (HTTP ${res.status})`);
  }
  const data = await res.json();
  const parsed = GetReelsResponseSchema.parse(data);
  return parsed.reels;
}

/**
 * Fetch a single Reel by ID from the backend.
 */
export async function getReel(id: string): Promise<Reel> {
  const res = await fetch(`${CONFIG.API_BASE_URL}/reels/${id}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch reel "${id}" (HTTP ${res.status})`);
  }
  const data = await res.json();
  const parsed = GetReelResponseSchema.parse(data);
  return parsed.reel;
}

/**
 * Record a user interaction in SQLite via the backend API.
 */
export async function recordInteraction(
  userId: string,
  reelId: string,
  interactionType: InteractionType
): Promise<UserInteraction> {
  const res = await fetch(`${CONFIG.API_BASE_URL}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      reelId,
      interactionType,
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to record interaction (HTTP ${res.status})`);
  }

  const data = await res.json();
  const parsed = RecordInteractionResponseSchema.parse(data);
  return parsed.interaction;
}

/**
 * Request a personalized recommendation based on user interaction history.
 */
export async function getRecommendation(
  currentReelId: string,
  userId: string = CONFIG.DEFAULT_USER_ID,
  mode: 'hybrid' | 'deterministic' = 'hybrid'
): Promise<RecommendationResponse> {
  const res = await fetch(`${CONFIG.API_BASE_URL}/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      currentReelId,
      userId,
      mode,
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Recommendation request failed (HTTP ${res.status}): ${errorBody}`);
  }

  const data = await res.json();
  const validatedRec = RecommendationResultSchema.parse(data.recommendation);

  return {
    success: true,
    recommendation: validatedRec,
    debug: data.debug,
  };
}
