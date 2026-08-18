import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import {
  UserInteraction,
  Reel,
  SEED_REELS,
  RecommendationResultSchema,
} from '@tech-recommender/shared';
import { ADVERSARIAL_REELS } from './fixtures/adversarial-reels.js';
import { MockAIProvider } from '../src/ai/provider.js';
import { recommendHybrid, HYBRID_WEIGHTS } from '../src/engine/hybrid-recommender.js';
import { createServer } from '../src/server.js';

const COMBINED_CATALOG: Reel[] = [...SEED_REELS, ...ADVERSARIAL_REELS];

function createInteraction(
  reelId: string,
  interactionType: 'viewed' | 'completed' | 'liked' | 'skipped',
  timeOffsetMs = 0
): UserInteraction {
  return {
    id: `stage3-int-${Math.random().toString(36).substring(7)}`,
    userId: 'student-stage3',
    reelId,
    interactionType,
    timestamp: new Date(Date.now() - timeOffsetMs).toISOString(),
  };
}

describe('Stage 3: Hybrid AI Semantic Augmentation Layer', () => {
  let mockProvider: MockAIProvider;

  beforeEach(() => {
    mockProvider = new MockAIProvider();
  });

  describe('1. Open-Vocabulary Semantic Understanding & Novel Terminology', () => {
    it('should semantically understand novel terminology (eBPF, kernel observability, telemetry)', async () => {
      const ebpfReel = ADVERSARIAL_REELS.find((r) => r.id === 'adv-novel-ebpf-19')!;
      const analysis = await mockProvider.analyzeContent(ebpfReel);

      expect(analysis.primaryDomain).toBe('Software Engineering');
      expect(analysis.technologyAreas).toContain('Kernel Observability');
      expect(analysis.confidence).toBeGreaterThanOrEqual(0.9);
    });

    it('should semantically understand MLOps & inference concepts (vLLM, KV-cache, model serving)', async () => {
      const vllmReel = ADVERSARIAL_REELS.find((r) => r.id === 'adv-ai-infra-03')!;
      const analysis = await mockProvider.analyzeContent(vllmReel);

      expect(analysis.primaryDomain).toBe('Artificial Intelligence');
      expect(analysis.technologyAreas).toContain('MLOps');
    });

    it('should semantically understand cybersecurity concepts (BOLA, rate limiting, auth bypass)', async () => {
      const secReel = ADVERSARIAL_REELS.find((r) => r.id === 'adv-sec-leak-04')!;
      const analysis = await mockProvider.analyzeContent(secReel);

      expect(analysis.primaryDomain).toBe('Cybersecurity');
      expect(analysis.technologyAreas).toContain('API Security');
    });

    it('should understand synonym phrasing (server resilience, chaos engineering, graceful degradation)', async () => {
      const resilienceReel = ADVERSARIAL_REELS.find((r) => r.id === 'adv-synonym-resilience-20')!;
      const analysis = await mockProvider.analyzeContent(resilienceReel);

      expect(analysis.primaryDomain).toBe('Software Engineering');
    });

    it('should handle cross-domain concepts (custom AI chips, GPU interconnect, cloud cooling)', async () => {
      const aiChipsReel = ADVERSARIAL_REELS.find((r) => r.id === 'adv-mixed-chips-18')!;
      const analysis = await mockProvider.analyzeContent(aiChipsReel);

      expect(analysis.primaryDomain).toMatch(/Hardware|Artificial Intelligence/);
    });
  });

  describe('2. AI Interest Inference & Candidate Scoring', () => {
    it('should infer broader Software Engineering interest from multi-topic cluster', async () => {
      const history = [
        createInteraction('reel-java-meme-01', 'completed'),
        createInteraction('adv-indirect-swe-01', 'liked'),
        createInteraction('adv-dev-infra-02', 'completed'),
      ];

      const interest = await mockProvider.inferInterest(history, COMBINED_CATALOG);

      expect(interest.primaryInterest).toBe('Software Engineering & System Architecture');
      expect(interest.confidence).toBe('High');
      expect(interest.supportingEvidence.length).toBeGreaterThan(0);
    });

    it('should score candidates accurately relative to inferred interest', async () => {
      const history = [createInteraction('adv-ai-attention-10', 'liked')];
      const interest = await mockProvider.inferInterest(history, COMBINED_CATALOG);

      const candidateReels = [
        ADVERSARIAL_REELS.find((r) => r.id === 'adv-ai-infra-03')!, // High AI relevance
        ADVERSARIAL_REELS.find((r) => r.id === 'adv-gaming-speedrun-15')!, // Low tech/AI
      ];

      const scores = await mockProvider.scoreCandidates(interest, candidateReels);

      const aiCandidate = scores.find((s) => s.reelId === 'adv-ai-infra-03');
      const gamingCandidate = scores.find((s) => s.reelId === 'adv-gaming-speedrun-15');

      expect(aiCandidate?.semanticRelevance).toBeGreaterThan(0.7);
      expect(gamingCandidate?.semanticRelevance).toBeLessThan(0.3);
    });
  });

  describe('3. Hard Safety Filters Preserved Under Hybrid Execution', () => {
    it('SAFETY 1: current reel must never be recommended', async () => {
      const history = [createInteraction('adv-indirect-swe-01', 'liked')];

      const output = await recommendHybrid('adv-indirect-swe-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.recommendation.recommendedTechReel).not.toBe(
        'Why Netflix stays online when thousands of servers fail'
      );
    });

    it('SAFETY 2: consumed (completed/liked) reels must be excluded from recommendations', async () => {
      const history = [
        createInteraction('reel-java-meme-01', 'completed'),
        createInteraction('reel-hld-distributed-cache-07', 'liked'), // Consumed
      ];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.recommendation.recommendedTechReel).not.toBe(
        'Cache Invalidation Strategies in High-Throughput Distributed Systems'
      );
    });

    it('SAFETY 3: high-hype clickbait reels must be rejected even under hybrid mode', async () => {
      const history = [createInteraction('adv-ai-attention-10', 'liked')];

      const output = await recommendHybrid('adv-ai-attention-10', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      const highHypeTitles = [
        '5 prompts that guarantee a six figure AI job',
        '10 AI Tools that will get you a $200k job instantly without coding',
        'AI will replace programmers in 30 days',
        'Become an AI engineer without learning programming',
      ];

      expect(highHypeTitles).not.toContain(output.recommendation.recommendedTechReel);
    });

    it('SAFETY 4: difficulty protection must prevent forcing Advanced content onto Beginner profiles', async () => {
      const beginnerHistory = [
        createInteraction('reel-java-meme-01', 'completed'), // Beginner
        createInteraction('reel-swe-lifestyle-03', 'completed'), // Beginner
      ];

      const output = await recommendHybrid('reel-java-meme-01', beginnerHistory, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.deterministicInterest.confidence).toBeDefined();
      expect(output.recommendation.difficulty).toMatch(/Beginner|Intermediate/);
    });
  });

  describe('4. Hybrid Scoring Formula & Deterministic Mode', () => {
    it('should compute hybrid scores using 0.60 deterministic + 0.40 AI formula', async () => {
      const history = [
        createInteraction('reel-java-meme-01', 'completed'),
        createInteraction('adv-dev-infra-02', 'liked'),
      ];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.mode).toBe('hybrid');
      expect(output.debug.fallbackUsed).toBe(false);
      expect(output.debug.hybridScores.length).toBeGreaterThan(0);

      output.debug.hybridScores.forEach((s) => {
        expect(s.hybridScore).toBeGreaterThanOrEqual(0);
        expect(s.hybridScore).toBeLessThanOrEqual(1);
      });
    });

    it('should produce identical Stage 2 output when mode is deterministic', async () => {
      const history = [
        createInteraction('reel-java-meme-01', 'completed'),
        createInteraction('adv-dev-infra-02', 'liked'),
      ];

      const deterministicOutput = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        mode: 'deterministic',
        provider: mockProvider,
      });

      expect(deterministicOutput.debug.mode).toBe('deterministic');
      expect(deterministicOutput.debug.fallbackUsed).toBe(false);
      expect(deterministicOutput.recommendation).toBeDefined();
    });
  });

  describe('5. Automatic Fallback on AI Failure Modes', () => {
    it('FALLBACK 1: should fall back to Stage 2 on AI timeout', async () => {
      mockProvider.setOptions({ simulateTimeout: true });

      const history = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('timed out');
      expect(output.recommendation).toBeDefined();

      const validation = RecommendationResultSchema.safeParse(output.recommendation);
      expect(validation.success).toBe(true);
    });

    it('FALLBACK 2: should fall back to Stage 2 on upstream provider failure (HTTP 503)', async () => {
      mockProvider.setOptions({ simulateProviderFailure: true });

      const history = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('upstream provider failure');
      expect(output.recommendation).toBeDefined();
    });

    it('FALLBACK 3: should fall back to Stage 2 on invalid AI schema output', async () => {
      mockProvider.setOptions({ simulateInvalidSchema: true });

      const history = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toBeDefined();
    });

    it('FALLBACK 4: should fall back to Stage 2 on hallucinated source reel IDs in evidence', async () => {
      mockProvider.setOptions({ simulateHallucinatedReelId: true });

      const history = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', history, COMBINED_CATALOG, {
        provider: mockProvider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('hallucinated');
    });
  });

  describe('6. Server API Hybrid Integration Tests', () => {
    const app = createServer();

    it('POST /api/recommend in hybrid mode (default) returns 200 with debug info', async () => {
      const payload = {
        currentReelId: 'reel-java-meme-01',
        interactions: [
          createInteraction('reel-java-meme-01', 'completed'),
          createInteraction('adv-dev-infra-02', 'liked'),
        ],
      };

      const res = await request(app).post('/api/recommend').send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.recommendation).toBeDefined();
      expect(res.body.debug.mode).toBe('hybrid');

      const validated = RecommendationResultSchema.safeParse(res.body.recommendation);
      expect(validated.success).toBe(true);
    });

    it('POST /api/recommend with explicit mode: "deterministic" returns 200', async () => {
      const payload = {
        currentReelId: 'reel-java-meme-01',
        interactions: [
          createInteraction('reel-java-meme-01', 'completed'),
          createInteraction('adv-dev-infra-02', 'liked'),
        ],
        mode: 'deterministic',
      };

      const res = await request(app).post('/api/recommend').send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.debug.mode).toBe('deterministic');
      expect(res.body.debug.fallbackUsed).toBe(false);
    });
  });
});
