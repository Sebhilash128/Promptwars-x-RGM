import { describe, it, expect } from 'vitest';
import request from 'supertest';
import {
  UserInteraction,
  RecommendationResultSchema,
  SEED_REELS,
} from '@tech-recommender/shared';
import { recommendReel } from '../src/engine/recommender.js';
import { inferUserInterest } from '../src/engine/inference.js';
import { calculateEngagementWeight } from '../src/engine/weighting.js';
import { createServer } from '../src/server.js';

describe('Stage 2 - Recommendation Engine & Latent Interest Inference', () => {
  const reelsMap = new Map(SEED_REELS.map((r) => [r.id, r]));

  // Helper to create typed interactions
  const makeInteraction = (
    reelId: string,
    interactionType: 'viewed' | 'completed' | 'liked' | 'skipped',
    timeOffsetMs = 0
  ): UserInteraction => ({
    id: `int-${Math.random().toString(36).substring(7)}`,
    userId: 'student-test-user',
    reelId,
    interactionType,
    timestamp: new Date(Date.now() - timeOffsetMs).toISOString(),
  });

  describe('Step 1: Engagement Weighting & Recency', () => {
    it('should assign correct base weights for interaction types', () => {
      const interactions: UserInteraction[] = [
        makeInteraction('reel-java-meme-01', 'liked'),
        makeInteraction('reel-java-meme-01', 'completed'),
        makeInteraction('reel-java-meme-01', 'viewed'),
        makeInteraction('reel-java-meme-01', 'skipped'),
      ];

      const wLiked = calculateEngagementWeight(interactions[0], 0, interactions);
      const wCompleted = calculateEngagementWeight(interactions[1], 1, interactions);
      const wViewed = calculateEngagementWeight(interactions[2], 2, interactions);
      const wSkipped = calculateEngagementWeight(interactions[3], 3, interactions);

      expect(wLiked).toBeGreaterThan(wCompleted);
      expect(wCompleted).toBeGreaterThan(wViewed);
      expect(wViewed).toBeGreaterThan(0);
      expect(wSkipped).toBeLessThan(0);
    });
  });

  describe('Step 2 & 3: Latent Interest Inference Scenarios', () => {
    // TEST 1: Single Java interaction
    it('TEST 1: should infer Software Engineering / Programming interest from a single Java interaction', () => {
      const interactions = [makeInteraction('reel-java-meme-01', 'completed')];
      const inferred = inferUserInterest(interactions, reelsMap);

      expect(inferred.userInterest.interest).toBe('Software Engineering & System Architecture');
      expect(inferred.userInterest.confidence).toBe('Medium');
      expect(inferred.userInterest.score).toBeGreaterThan(0.2);
    });

    // TEST 2: Multi-reel cluster (Java + Interview + SWE lifestyle + Laptop)
    it('TEST 2: should infer broader Software Engineering interest from multi-topic cluster with High confidence', () => {
      const interactions = [
        makeInteraction('reel-java-meme-01', 'completed', 3600000),
        makeInteraction('reel-interview-humor-02', 'liked', 2700000),
        makeInteraction('reel-swe-lifestyle-03', 'completed', 1800000),
        makeInteraction('reel-dev-laptop-04', 'liked', 900000),
      ];

      const inferred = inferUserInterest(interactions, reelsMap);

      // Must detect broad Software Engineering interest, not narrow "Java" alone
      expect(inferred.userInterest.interest).toBe('Software Engineering & System Architecture');
      expect(inferred.userInterest.confidence).toBe('High');
      expect(inferred.userInterest.score).toBeGreaterThan(0.7);
      expect(inferred.userInterest.supportingEvidence.length).toBeGreaterThan(0);
      expect(inferred.userInterest.supportingEvidence[0].sourceReelIds).toHaveLength(4);
    });

    // TEST 5: Gaming interaction only
    it('TEST 5: should detect gaming interest and NOT invent a technology interest without evidence', () => {
      const interactions = [makeInteraction('reel-gaming-rpg-09', 'liked')];
      const inferred = inferUserInterest(interactions, reelsMap);

      expect(inferred.userInterest.interest).toBe('Gaming & Interactive Entertainment');
      expect(inferred.isTechnology).toBe(false);
    });

    // TEST 6: Mixed unrelated interactions
    it('TEST 6: should decrease confidence when evidence is weak or contradictory', () => {
      const interactions = [
        makeInteraction('reel-gaming-rpg-09', 'viewed', 3600000),
        makeInteraction('reel-ent-cgi-10', 'skipped', 1800000),
      ];

      const inferred = inferUserInterest(interactions, reelsMap);
      expect(inferred.userInterest.confidence).toBe('Low');
    });
  });

  describe('Step 4 - 8: Candidate Generation, Quality Filtering & Ranking', () => {
    // TEST 3: AI Hype Reel penalty
    it('TEST 3: should strongly penalize and reject the sensational AI hype reel', () => {
      const interactions = [
        makeInteraction('reel-ai-transformers-06', 'completed'),
      ];

      const output = recommendReel('reel-ai-transformers-06', interactions, SEED_REELS);

      // The recommended reel must be high quality, NOT the sensational $200k clickbait reel
      expect(output.recommendation.recommendedTechReel).not.toBe(
        '10 AI Tools that will get you a $200k job instantly without coding'
      );

      const hypeCandidate = output.debug.candidateScores.find(
        (c) => c.reelId === 'reel-ai-hype-05'
      );
      expect(hypeCandidate).toBeDefined();
      expect(hypeCandidate!.hypePenalty).toBeGreaterThan(0.7);
      expect(hypeCandidate!.finalScore).toBeLessThan(0.4);
    });

    // TEST 4: High-quality AI Educational Reel
    it('TEST 4: should strongly rank high-quality AI technical content when AI interest is supported', () => {
      const interactions = [
        makeInteraction('reel-ai-hype-05', 'viewed', 3600000), // User engaged with AI content
      ];

      const output = recommendReel('reel-ai-hype-05', interactions, SEED_REELS);

      expect(output.recommendation.category).toBe('AI');
      expect(output.recommendation.recommendedTechReel).toBe(
        'Understanding Multi-Head Attention mechanisms from scratch'
      );
    });

    // TEST 7: Previously consumed content exclusion
    it('TEST 7: should exclude already completed/liked content from recommendations', () => {
      const interactions = [
        makeInteraction('reel-java-meme-01', 'completed'),
        makeInteraction('reel-hld-distributed-cache-07', 'liked'), // Already consumed
      ];

      const output = recommendReel('reel-java-meme-01', interactions, SEED_REELS);

      // reel-hld-distributed-cache-07 was liked, so it must not be recommended again
      expect(output.recommendation.recommendedTechReel).not.toBe(
        'Cache Invalidation Strategies in High-Throughput Distributed Systems'
      );
    });

    // TEST 8: Difficulty Fit
    it('TEST 8: should respect user difficulty profile and avoid forcing Advanced content on Beginner profiles', () => {
      const beginnerInteractions = [
        makeInteraction('reel-java-meme-01', 'completed'), // Beginner
        makeInteraction('reel-swe-lifestyle-03', 'completed'), // Beginner
      ];

      const output = recommendReel('reel-java-meme-01', beginnerInteractions, SEED_REELS);

      expect(output.debug.inferredProfile.estimatedDifficulty).toBe('Beginner');
      // Candidate scores must show a difficulty fit score evaluation
      output.debug.candidateScores.forEach((c) => {
        expect(c.difficultyFit).toBeGreaterThanOrEqual(0);
        expect(c.difficultyFit).toBeLessThanOrEqual(1);
      });
    });

    // TEST 9: Grounded Explanation
    it('TEST 9: should produce evidence-grounded explanations referencing actual reel interactions', () => {
      const interactions = [
        makeInteraction('reel-java-meme-01', 'completed'),
        makeInteraction('reel-interview-humor-02', 'liked'),
        makeInteraction('reel-swe-lifestyle-03', 'completed'),
      ];

      const output = recommendReel('reel-java-meme-01', interactions, SEED_REELS);

      expect(output.recommendation.why).toContain('Software Engineering');
      expect(output.recommendation.why).toContain('When you forget a semicolon in Java vs Python');
      expect(output.recommendation.whyThisRecommendation.length).toBeGreaterThan(20);
    });

    // TEST 10: Determinism
    it('TEST 10: should produce identical recommendation results given identical input', () => {
      const interactions = [
        makeInteraction('reel-java-meme-01', 'completed'),
        makeInteraction('reel-interview-humor-02', 'liked'),
        makeInteraction('reel-swe-lifestyle-03', 'completed'),
        makeInteraction('reel-dev-laptop-04', 'liked'),
      ];

      const output1 = recommendReel('reel-java-meme-01', interactions, SEED_REELS);
      const output2 = recommendReel('reel-java-meme-01', interactions, SEED_REELS);

      expect(output1.recommendation).toEqual(output2.recommendation);
      expect(output1.debug.candidateScores).toEqual(output2.debug.candidateScores);
    });
  });

  describe('Adversarial Test: Broader Latent Interest vs Naive Keyword Matching', () => {
    it('should recommend deep Software Engineering content over narrow keyword repetition', () => {
      /**
       * Scenario:
       * Student interacted with:
       * 1. Java meme
       * 2. Coding interview humor
       * 3. SWE lifestyle
       * 4. Developer laptop benchmarks
       *
       * Current Reel: Java meme
       *
       * Naive keyword matching:
       * Looks strictly for "Java" keywords. If it finds another Java joke or repeats Java,
       * it fails to provide meaningful educational advancement.
       *
       * Our Latent Interest Engine:
       * Infers "Software Engineering & System Architecture", recognizes the student's
       * growing capability, applies hype penalties, and recommends "Cache Invalidation Strategies
       * in High-Throughput Distributed Systems" (HLD) with high educational value (0.90)
       * and quality (0.90).
       */
      const studentHistory = [
        makeInteraction('reel-java-meme-01', 'completed', 3600000),
        makeInteraction('reel-interview-humor-02', 'liked', 2700000),
        makeInteraction('reel-swe-lifestyle-03', 'completed', 1800000),
        makeInteraction('reel-dev-laptop-04', 'liked', 900000),
      ];

      const result = recommendReel('reel-java-meme-01', studentHistory, SEED_REELS);

      // Verify the result matches hackathon contract
      const validated = RecommendationResultSchema.safeParse(result.recommendation);
      expect(validated.success).toBe(true);

      // Verified: Broader Software Engineering interest detected
      expect(result.recommendation.interestDetected).toBe('Software Engineering & System Architecture');

      // Verified: Recommended high-value system design / HLD content rather than generic meme
      expect(result.recommendation.recommendedTechReel).toBe(
        'Cache Invalidation Strategies in High-Throughput Distributed Systems'
      );
      expect(result.recommendation.category).toBe('HLD');
      expect(result.recommendation.confidence).toBe('High');
    });
  });

  describe('Step 10: Backend API Integration Tests', () => {
    const app = createServer();

    it('POST /api/recommend should return validated recommendation for valid payload', async () => {
      const payload = {
        currentReelId: 'reel-java-meme-01',
        interactions: [
          makeInteraction('reel-java-meme-01', 'completed'),
          makeInteraction('reel-interview-humor-02', 'liked'),
          makeInteraction('reel-swe-lifestyle-03', 'completed'),
          makeInteraction('reel-dev-laptop-04', 'liked'),
        ],
      };

      const res = await request(app).post('/api/recommend').send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.recommendation).toBeDefined();

      const validation = RecommendationResultSchema.safeParse(res.body.recommendation);
      expect(validation.success).toBe(true);
      expect(res.body.debug).toBeDefined();
      expect(res.body.debug.candidateScores.length).toBeGreaterThan(0);
    });

    it('POST /api/recommend should reject invalid input payload with 400', async () => {
      const invalidPayload = {
        // missing currentReelId
        interactions: [
          {
            id: 'bad-int',
            userId: 'u1',
            reelId: 'r1',
            interactionType: 'invalid_type', // bad enum
            timestamp: 12345,
          },
        ],
      };

      const res = await request(app).post('/api/recommend').send(invalidPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
    });

    it('POST /api/recommend should reject non-existent currentReelId with 400', async () => {
      const nonExistentPayload = {
        currentReelId: 'non-existent-reel-id-999',
        interactions: [],
      };

      const res = await request(app).post('/api/recommend').send(nonExistentPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('not found in catalog');
    });
  });
});
