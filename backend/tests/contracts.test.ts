import { describe, it, expect } from 'vitest';
import request from 'supertest';
import {
  ReelSchema,
  UserInteractionSchema,
  InterestEvidenceSchema,
  UserInterestSchema,
  RecommendationCandidateSchema,
  RecommendationResultSchema,
  SEED_REELS,
  DifficultyEnum,
  ConfidenceEnum,
  RecommendationCategoryEnum,
  InteractionTypeEnum,
} from '@tech-recommender/shared';
import { createServer } from '../src/server.js';

describe('Stage 1 - Core Data Contracts & Validation Tests', () => {
  describe('1. Reel Contract Validation', () => {
    it('should validate a valid Reel successfully', () => {
      const validReel = {
        id: 'reel-test-01',
        title: 'Understanding Docker Containers',
        description: 'A clear guide to Linux cgroups and namespaces.',
        category: 'Cloud',
        topic: 'Docker',
        subtopics: ['cgroups', 'containers', 'virtualization'],
        domain: 'Software Engineering',
        context: 'DevOps tutorial',
        apparentIntent: 'Educational',
        difficulty: 'Intermediate',
        educationalValue: 0.85,
        technologyRelevance: 0.90,
        hypeScore: 0.10,
        qualityScore: 0.90,
      };

      const result = ReelSchema.safeParse(validReel);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe('reel-test-01');
        expect(result.data.difficulty).toBe('Intermediate');
      }
    });

    it('should fail validation when a required field is missing', () => {
      const invalidReel = {
        id: 'reel-test-invalid',
        title: 'Missing Topic Reel',
        description: 'Some description',
        category: 'DSA',
        // topic missing
        subtopics: [],
        domain: 'Software Engineering',
        context: 'Interview prep',
        apparentIntent: 'Educational',
        difficulty: 'Beginner',
        educationalValue: 0.5,
        technologyRelevance: 0.5,
        hypeScore: 0.1,
        qualityScore: 0.5,
      };

      const result = ReelSchema.safeParse(invalidReel);
      expect(result.success).toBe(false);
    });

    it('should fail validation when numeric scores exceed bounds [0, 1]', () => {
      const outOfBoundsReel = {
        id: 'reel-test-oob',
        title: 'Over 9000 Hype',
        description: 'Clickbait video',
        category: 'AI',
        topic: 'Generative AI',
        subtopics: ['hype'],
        domain: 'Artificial Intelligence',
        context: 'Social media promo',
        apparentIntent: 'Commercial',
        difficulty: 'Beginner',
        educationalValue: 1.5, // > 1
        technologyRelevance: -0.1, // < 0
        hypeScore: 2.0, // > 1
        qualityScore: 0.5,
      };

      const result = ReelSchema.safeParse(outOfBoundsReel);
      expect(result.success).toBe(false);
      if (!result.success) {
        const errorFields = result.error.issues.map((i) => i.path.join('.'));
        expect(errorFields).toContain('educationalValue');
        expect(errorFields).toContain('technologyRelevance');
        expect(errorFields).toContain('hypeScore');
      }
    });

    it('should fail validation for an invalid difficulty enum', () => {
      const invalidDifficultyReel = {
        id: 'reel-diff-err',
        title: 'Difficulty Error Reel',
        description: 'Test description',
        category: 'Java',
        topic: 'Java',
        subtopics: [],
        domain: 'Software Engineering',
        context: 'Learning',
        apparentIntent: 'Educational',
        difficulty: 'SuperHard', // Not in ['Beginner', 'Intermediate', 'Advanced']
        educationalValue: 0.5,
        technologyRelevance: 0.5,
        hypeScore: 0.1,
        qualityScore: 0.5,
      };

      const result = ReelSchema.safeParse(invalidDifficultyReel);
      expect(result.success).toBe(false);
    });
  });

  describe('2. User Interaction Contract Validation', () => {
    it('should validate a valid UserInteraction with ISO string timestamp', () => {
      const validInteraction = {
        id: 'int-001',
        userId: 'user-42',
        reelId: 'reel-java-meme-01',
        interactionType: 'liked',
        timestamp: '2026-08-18T10:00:00.000Z',
      };

      const result = UserInteractionSchema.safeParse(validInteraction);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.interactionType).toBe('liked');
      }
    });

    it('should validate a valid UserInteraction with numeric timestamp', () => {
      const validInteraction = {
        id: 'int-002',
        userId: 'user-42',
        reelId: 'reel-dev-laptop-04',
        interactionType: 'completed',
        timestamp: 1787047200000,
      };

      const result = UserInteractionSchema.safeParse(validInteraction);
      expect(result.success).toBe(true);
    });

    it('should fail validation for an unrecognized interactionType', () => {
      const invalidInteraction = {
        id: 'int-003',
        userId: 'user-42',
        reelId: 'reel-java-meme-01',
        interactionType: 'bookmarked', // not in ['viewed', 'completed', 'liked', 'skipped']
        timestamp: '2026-08-18T10:00:00.000Z',
      };

      const result = UserInteractionSchema.safeParse(invalidInteraction);
      expect(result.success).toBe(false);
    });
  });

  describe('3. Interest Evidence & User Interest Contract Validation', () => {
    it('should validate valid InterestEvidence', () => {
      const validEvidence = {
        sourceReelIds: ['reel-java-meme-01', 'reel-interview-humor-02'],
        evidence: 'User engaged positively with multiple software engineering humor and interview reels.',
        relevanceScore: 0.85,
      };

      const result = InterestEvidenceSchema.safeParse(validEvidence);
      expect(result.success).toBe(true);
    });

    it('should fail InterestEvidence when sourceReelIds is empty', () => {
      const invalidEvidence = {
        sourceReelIds: [],
        evidence: 'No source reels',
        relevanceScore: 0.5,
      };

      const result = InterestEvidenceSchema.safeParse(invalidEvidence);
      expect(result.success).toBe(false);
    });

    it('should validate a valid UserInterest with supporting evidence', () => {
      const validInterest = {
        interest: 'Software Engineering & System Architecture',
        score: 0.88,
        confidence: 'High',
        supportingEvidence: [
          {
            sourceReelIds: ['reel-java-meme-01', 'reel-interview-humor-02', 'reel-swe-lifestyle-03'],
            evidence: 'Interactions across Java programming, technical interview comedy, and remote engineering lifestyle.',
            relevanceScore: 0.90,
          },
        ],
      };

      const result = UserInterestSchema.safeParse(validInterest);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.confidence).toBe('High');
        expect(result.data.supportingEvidence.length).toBe(1);
      }
    });

    it('should fail UserInterest if score exceeds 1 or confidence is invalid', () => {
      const invalidInterest = {
        interest: 'AI',
        score: 1.25,
        confidence: 'Certain', // invalid enum
        supportingEvidence: [],
      };

      const result = UserInterestSchema.safeParse(invalidInterest);
      expect(result.success).toBe(false);
    });
  });

  describe('4. Recommendation Candidate Contract Validation', () => {
    it('should validate a valid RecommendationCandidate with all bounded inputs', () => {
      const validCandidate = {
        reelId: 'reel-hld-distributed-cache-07',
        interestMatch: 0.92,
        semanticRelevance: 0.88,
        educationalValue: 0.90,
        technologyRelevance: 0.95,
        difficultyFit: 0.85,
        novelty: 0.70,
        hypePenalty: 0.05,
        genericnessPenalty: 0.10,
        finalScore: 0.89,
      };

      const result = RecommendationCandidateSchema.safeParse(validCandidate);
      expect(result.success).toBe(true);
    });

    it('should fail RecommendationCandidate if any scoring component is outside [0, 1]', () => {
      const invalidCandidate = {
        reelId: 'reel-ai-hype-05',
        interestMatch: 0.5,
        semanticRelevance: 0.4,
        educationalValue: 0.1,
        technologyRelevance: 0.4,
        difficultyFit: 0.5,
        novelty: 0.5,
        hypePenalty: 1.5, // > 1
        genericnessPenalty: 0.5,
        finalScore: 0.2,
      };

      const result = RecommendationCandidateSchema.safeParse(invalidCandidate);
      expect(result.success).toBe(false);
    });
  });

  describe('5. Recommendation Result Contract Validation', () => {
    it('should validate a valid RecommendationResult matching hackathon specifications', () => {
      const validResult = {
        currentReel: 'When you forget a semicolon in Java vs Python (reel-java-meme-01)',
        interestDetected: 'Software Engineering & Backend Architecture',
        why: 'Repeated engagement with developer lifestyle, interview comedy, and programming syntax indicates broader engineering focus rather than isolated Java syntax curiosity.',
        recommendedTechReel: 'Cache Invalidation Strategies in High-Throughput Distributed Systems',
        category: 'HLD',
        whyThisRecommendation: 'Connects backend development interest with practical, high-impact distributed architecture concepts while avoiding shallow hype.',
        difficulty: 'Advanced',
        confidence: 'High',
      };

      const result = RecommendationResultSchema.safeParse(validResult);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.category).toBe('HLD');
        expect(result.data.difficulty).toBe('Advanced');
        expect(result.data.confidence).toBe('High');
      }
    });

    it('should fail RecommendationResult with invalid category or difficulty', () => {
      const invalidResult = {
        currentReel: 'Sample Reel',
        interestDetected: 'AI',
        why: 'Sample why',
        recommendedTechReel: 'Sample Recommended Reel',
        category: 'UnrecognizedCategory', // Not in enum
        whyThisRecommendation: 'Sample reason',
        difficulty: 'Expert', // Not in ['Beginner', 'Intermediate', 'Advanced']
        confidence: 'High',
      };

      const result = RecommendationResultSchema.safeParse(invalidResult);
      expect(result.success).toBe(false);
    });
  });

  describe('6. Seed Dataset Integrity & Semantic Coverage', () => {
    it('should successfully validate all 10 seed reels through ReelSchema', () => {
      expect(SEED_REELS.length).toBeGreaterThanOrEqual(8);
      expect(SEED_REELS.length).toBeLessThanOrEqual(12);

      SEED_REELS.forEach((reel) => {
        const parseResult = ReelSchema.safeParse(reel);
        expect(parseResult.success).toBe(true);
      });
    });

    it('should include the Java + Interview + SWE lifestyle + Laptop scenario', () => {
      const ids = SEED_REELS.map((r) => r.id);
      expect(ids).toContain('reel-java-meme-01');
      expect(ids).toContain('reel-interview-humor-02');
      expect(ids).toContain('reel-swe-lifestyle-03');
      expect(ids).toContain('reel-dev-laptop-04');
    });

    it('should include AI scenario and high-hype low-quality Reel', () => {
      const hypeReel = SEED_REELS.find((r) => r.id === 'reel-ai-hype-05');
      expect(hypeReel).toBeDefined();
      expect(hypeReel?.hypeScore).toBeGreaterThanOrEqual(0.9);
      expect(hypeReel?.educationalValue).toBeLessThanOrEqual(0.2);

      const educationalAiReel = SEED_REELS.find((r) => r.id === 'reel-ai-transformers-06');
      expect(educationalAiReel).toBeDefined();
      expect(educationalAiReel?.educationalValue).toBeGreaterThanOrEqual(0.9);
      expect(educationalAiReel?.hypeScore).toBeLessThanOrEqual(0.2);
    });

    it('should include unrelated gaming and entertainment scenarios', () => {
      const gamingReel = SEED_REELS.find((r) => r.domain === 'Gaming');
      expect(gamingReel).toBeDefined();
      expect(gamingReel?.technologyRelevance).toBeLessThanOrEqual(0.1);

      const entReel = SEED_REELS.find((r) => r.domain === 'Entertainment');
      expect(entReel).toBeDefined();
    });
  });

  describe('7. Backend API Validation & Schema Enforcement', () => {
    const app = createServer();

    it('GET /api/health should return ok status and stage 1 confirmation', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.stage).toBeGreaterThanOrEqual(1);
    });

    it('GET /api/reels should return schema-validated seed reels', async () => {
      const res = await request(app).get('/api/reels');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(10);
      expect(Array.isArray(res.body.reels)).toBe(true);

      // Verify each returned reel passes ReelSchema
      res.body.reels.forEach((reel: unknown) => {
        const validation = ReelSchema.safeParse(reel);
        expect(validation.success).toBe(true);
      });
    });
  });
});
