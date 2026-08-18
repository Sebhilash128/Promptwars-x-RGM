import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import {
  UserInteraction,
  ReelSchema,
  UserInteractionSchema,
  RecommendationResultSchema,
  SEED_REELS,
} from '@tech-recommender/shared';
import { createServer } from '../src/server.js';
import { InteractionRepository } from '../src/db/repository.js';
import { resetDatabase } from '../src/db/database.js';

describe('Stage 4.1 & 4.2: Persistent Interaction Storage & Reel Retrieval', () => {
  let repository: InteractionRepository;
  const app = createServer();

  beforeEach(() => {
    // Reset SQLite to clean in-memory state before each test
    const db = resetDatabase(':memory:');
    repository = new InteractionRepository(db);
  });

  describe('1. SQLite InteractionRepository Unit Tests', () => {
    it('should save and retrieve an interaction by userId', () => {
      const interaction: UserInteraction = {
        id: 'test-int-01',
        userId: 'student-alex',
        reelId: 'reel-java-meme-01',
        interactionType: 'liked',
        timestamp: new Date().toISOString(),
      };

      const saved = repository.save(interaction);
      expect(saved.id).toBe('test-int-01');

      const results = repository.getByUserId('student-alex');
      expect(results).toHaveLength(1);
      expect(results[0].reelId).toBe('reel-java-meme-01');
      expect(results[0].interactionType).toBe('liked');
    });

    it('should maintain chronological ordering for multiple user interactions', () => {
      const t1 = new Date(Date.now() - 3600000).toISOString();
      const t2 = new Date(Date.now() - 1800000).toISOString();
      const t3 = new Date().toISOString();

      repository.save({
        id: 'int-01',
        userId: 'student-chronology',
        reelId: 'reel-java-meme-01',
        interactionType: 'viewed',
        timestamp: t1,
      });

      repository.save({
        id: 'int-03',
        userId: 'student-chronology',
        reelId: 'reel-swe-lifestyle-03',
        interactionType: 'liked',
        timestamp: t3,
      });

      repository.save({
        id: 'int-02',
        userId: 'student-chronology',
        reelId: 'reel-cs-interview-joke-02',
        interactionType: 'completed',
        timestamp: t2,
      });

      const results = repository.getByUserId('student-chronology');
      expect(results).toHaveLength(3);
      expect(results[0].id).toBe('int-01');
      expect(results[1].id).toBe('int-02');
      expect(results[2].id).toBe('int-03');
    });

    it('should isolate interactions between different users', () => {
      repository.save({
        id: 'userA-1',
        userId: 'user-A',
        reelId: 'reel-java-meme-01',
        interactionType: 'liked',
        timestamp: new Date().toISOString(),
      });

      repository.save({
        id: 'userB-1',
        userId: 'user-B',
        reelId: 'reel-ai-hype-05',
        interactionType: 'skipped',
        timestamp: new Date().toISOString(),
      });

      const userAInteractions = repository.getByUserId('user-A');
      const userBInteractions = repository.getByUserId('user-B');

      expect(userAInteractions).toHaveLength(1);
      expect(userAInteractions[0].userId).toBe('user-A');
      expect(userBInteractions).toHaveLength(1);
      expect(userBInteractions[0].userId).toBe('user-B');
    });

    it('should clear interactions for a specific user', () => {
      repository.save({
        id: 'int-clear-1',
        userId: 'user-to-clear',
        reelId: 'reel-java-meme-01',
        interactionType: 'liked',
        timestamp: new Date().toISOString(),
      });

      repository.clear('user-to-clear');
      expect(repository.getByUserId('user-to-clear')).toHaveLength(0);
    });
  });

  describe('2. POST /api/interactions API Tests', () => {
    it('should record a valid interaction and return 201 Created', async () => {
      const payload = {
        userId: 'student-api-1',
        reelId: 'reel-java-meme-01',
        interactionType: 'completed',
      };

      const res = await request(app).post('/api/interactions').send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.interaction.userId).toBe('student-api-1');
      expect(res.body.interaction.reelId).toBe('reel-java-meme-01');
      expect(res.body.interaction.interactionType).toBe('completed');
      expect(res.body.interaction.id).toBeDefined();
      expect(res.body.interaction.timestamp).toBeDefined();

      const validated = UserInteractionSchema.safeParse(res.body.interaction);
      expect(validated.success).toBe(true);
    });

    it('should reject invalid interaction types with 400 Bad Request', async () => {
      const invalidPayload = {
        userId: 'student-invalid',
        reelId: 'reel-java-meme-01',
        interactionType: 'super-liked', // Invalid enum value
      };

      const res = await request(app).post('/api/interactions').send(invalidPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('Invalid interaction payload');
    });

    it('should reject payload missing userId with 400 Bad Request', async () => {
      const missingUserPayload = {
        reelId: 'reel-java-meme-01',
        interactionType: 'viewed',
      };

      const res = await request(app).post('/api/interactions').send(missingUserPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('3. GET /api/interactions/:userId API Tests', () => {
    it('should retrieve stored interactions for a user with 200 OK', async () => {
      await request(app).post('/api/interactions').send({
        userId: 'student-lookup',
        reelId: 'reel-java-meme-01',
        interactionType: 'liked',
      });

      await request(app).post('/api/interactions').send({
        userId: 'student-lookup',
        reelId: 'reel-cs-interview-joke-02',
        interactionType: 'completed',
      });

      const res = await request(app).get('/api/interactions/student-lookup');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(res.body.interactions).toHaveLength(2);
    });

    it('should return empty list for user with no interactions', async () => {
      const res = await request(app).get('/api/interactions/non-existent-user');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(0);
      expect(res.body.interactions).toEqual([]);
    });
  });

  describe('4. GET /api/reels and GET /api/reels/:id API Tests', () => {
    it('GET /api/reels should return all seed reels conforming to ReelSchema', async () => {
      const res = await request(app).get('/api/reels');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(SEED_REELS.length);
      expect(res.body.reels.length).toBeGreaterThanOrEqual(10);

      res.body.reels.forEach((reel: unknown) => {
        expect(ReelSchema.safeParse(reel).success).toBe(true);
      });
    });

    it('GET /api/reels/:id should return 200 with reel for existing ID', async () => {
      const res = await request(app).get('/api/reels/reel-java-meme-01');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.reel.id).toBe('reel-java-meme-01');
      expect(res.body.reel.title).toBe('When you forget a semicolon in Java vs Python');

      const validated = ReelSchema.safeParse(res.body.reel);
      expect(validated.success).toBe(true);
    });

    it('GET /api/reels/:id should return 404 for unknown reel ID', async () => {
      const res = await request(app).get('/api/reels/unknown-reel-id-999');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain('was not found');
    });
  });

  describe('5. End-to-End Interaction Storage & Recommendation Flow', () => {
    it('should generate recommendations using SQLite-stored user interactions via userId', async () => {
      const userId = 'student-flow-integration';

      // 1. Record 3 interactions via API
      await request(app).post('/api/interactions').send({
        userId,
        reelId: 'reel-java-meme-01',
        interactionType: 'completed',
      });

      await request(app).post('/api/interactions').send({
        userId,
        reelId: 'reel-swe-lifestyle-03',
        interactionType: 'completed',
      });

      await request(app).post('/api/interactions').send({
        userId,
        reelId: 'reel-dev-laptop-04',
        interactionType: 'liked',
      });

      // 2. Request recommendation using userId without providing interactions payload
      const recRes = await request(app).post('/api/recommend').send({
        currentReelId: 'reel-java-meme-01',
        userId,
      });

      expect(recRes.status).toBe(200);
      expect(recRes.body.success).toBe(true);
      expect(recRes.body.recommendation).toBeDefined();

      const validated = RecommendationResultSchema.safeParse(recRes.body.recommendation);
      expect(validated.success).toBe(true);
      expect(recRes.body.recommendation.interestDetected).toBe('Software Engineering & System Architecture');
    });
  });
});
