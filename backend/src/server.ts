import express, { Request, Response } from 'express';
import cors from 'cors';
import { z } from 'zod';
import {
  ReelSchema,
  UserInteractionSchema,
  RecommendationResultSchema,
  SEED_REELS,
  InteractionTypeEnum,
} from '@tech-recommender/shared';
import { recommendHybrid } from './engine/hybrid-recommender.js';
import { interactionRepository } from './db/repository.js';

export const RecommendRequestSchema = z.object({
  currentReelId: z.string().min(1, 'currentReelId is required'),
  userId: z.string().optional(),
  interactions: z.array(UserInteractionSchema).optional(),
  mode: z.enum(['hybrid', 'deterministic']).default('hybrid'),
});

export const RecordInteractionInputSchema = z.object({
  id: z.string().optional(),
  userId: z.string().min(1, 'userId is required'),
  reelId: z.string().min(1, 'reelId is required'),
  interactionType: InteractionTypeEnum,
  timestamp: z.string().datetime().optional(),
});

export function createServer() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      stage: 4,
      message: 'Stage 4 Persistent Interaction Storage & Recommendation Service operational',
    });
  });

  // Reels endpoint - strictly validates seed data through the shared Zod schema
  app.get('/api/reels', (_req: Request, res: Response) => {
    try {
      const ReelsArraySchema = z.array(ReelSchema);
      const validatedReels = ReelsArraySchema.parse(SEED_REELS);

      res.json({
        success: true,
        count: validatedReels.length,
        reels: validatedReels,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(500).json({
          success: false,
          error: 'Seed data schema validation failed',
          issues: error.issues,
        });
        return;
      }
      res.status(500).json({
        success: false,
        error: 'Internal server error during reel retrieval',
      });
    }
  });

  // Single reel retrieval endpoint
  app.get('/api/reels/:id', (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const reel = SEED_REELS.find((r) => r.id === id);

      if (!reel) {
        res.status(404).json({
          success: false,
          error: `Reel with ID "${id}" was not found`,
        });
        return;
      }

      const validatedReel = ReelSchema.parse(reel);
      res.json({
        success: true,
        reel: validatedReel,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Internal server error retrieving reel',
      });
    }
  });

  // Record a user interaction in SQLite persistent storage
  app.post('/api/interactions', (req: Request, res: Response) => {
    try {
      const parsedInput = RecordInteractionInputSchema.parse(req.body);

      const interactionRecord = {
        id: parsedInput.id || `int-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        userId: parsedInput.userId,
        reelId: parsedInput.reelId,
        interactionType: parsedInput.interactionType,
        timestamp: parsedInput.timestamp || new Date().toISOString(),
      };

      const saved = interactionRepository.save(interactionRecord);

      res.status(201).json({
        success: true,
        interaction: saved,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: 'Invalid interaction payload format',
          issues: error.issues,
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to save interaction',
      });
    }
  });

  // Get all interactions for a specific user ID
  app.get('/api/interactions/:userId', (req: Request, res: Response) => {
    try {
      const { userId } = req.params;
      const userInteractions = interactionRepository.getByUserId(userId);

      res.json({
        success: true,
        count: userInteractions.length,
        interactions: userInteractions,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve user interactions',
      });
    }
  });

  // Recommendation endpoint - runs hybrid engine with Zod schema validation & automatic fallback
  app.post('/api/recommend', async (req: Request, res: Response) => {
    try {
      // 1. Validate request body
      const parsedBody = RecommendRequestSchema.parse(req.body);

      // Determine interactions to use (explicit payload interactions, or stored history for userId)
      let interactions = parsedBody.interactions || [];
      if (interactions.length === 0 && parsedBody.userId) {
        interactions = interactionRepository.getByUserId(parsedBody.userId);
      }

      // 2. Execute hybrid recommendation engine
      const output = await recommendHybrid(
        parsedBody.currentReelId,
        interactions,
        SEED_REELS,
        { mode: parsedBody.mode }
      );

      // 3. Ensure recommendation result matches schema
      const validatedResult = RecommendationResultSchema.parse(output.recommendation);

      res.json({
        success: true,
        recommendation: validatedResult,
        debug: output.debug,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: 'Invalid recommendation request format',
          issues: error.issues,
        });
        return;
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error during recommendation';
      res.status(400).json({
        success: false,
        error: errorMessage,
      });
    }
  });

  return app;
}
