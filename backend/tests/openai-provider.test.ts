import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  OpenAIProvider,
  MockAIProvider,
  createDefaultAIProvider,
} from '../src/ai/provider.js';
import {
  AIProviderError,
  AISchemaValidationError,
  AITimeoutError,
  AIHallucinationError,
} from '../src/ai/errors.js';
import { recommendHybrid } from '../src/engine/hybrid-recommender.js';
import { SEED_REELS, UserInteraction, RecommendationResultSchema } from '@tech-recommender/shared';

function createInteraction(
  reelId: string,
  interactionType: 'viewed' | 'completed' | 'liked' | 'skipped'
): UserInteraction {
  return {
    id: `int-${Math.random().toString(36).substring(7)}`,
    userId: 'student-prod-test',
    reelId,
    interactionType,
    timestamp: new Date().toISOString(),
  };
}

describe('Production Readiness: OpenAIProvider & Provider Selection', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('1. Provider Selection Factory', () => {
    it('should select OpenAIProvider when API key is present in options or environment', () => {
      const provider = createDefaultAIProvider({ apiKey: 'sk-test-mock-valid-key' });
      expect(provider).toBeInstanceOf(OpenAIProvider);
    });

    it('should select MockAIProvider when API key is missing or empty', () => {
      const provider = createDefaultAIProvider({ apiKey: '' });
      expect(provider).toBeInstanceOf(MockAIProvider);
    });
  });

  describe('2. OpenAIProvider HTTP Boundary & Structured Output Handling', () => {
    it('should successfully parse analyzeContent from mocked OpenAI API response', async () => {
      const mockResponsePayload = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                primaryDomain: 'Software Engineering',
                topics: ['Java Performance'],
                subtopics: ['garbage collection', 'JIT compilation'],
                intent: 'Educational',
                technologyAreas: ['JVM Internals', 'Runtime Systems'],
                semanticSummary: 'In-depth analysis of Java runtime performance.',
                confidence: 0.95,
              }),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponsePayload,
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const analysis = await provider.analyzeContent(SEED_REELS[0]);

      expect(analysis.primaryDomain).toBe('Software Engineering');
      expect(analysis.topics).toContain('Java Performance');
      expect(analysis.confidence).toBe(0.95);
    });

    it('should successfully parse inferInterest from mocked OpenAI API response', async () => {
      const mockResponsePayload = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                primaryInterest: 'Software Engineering & System Architecture',
                subInterests: ['Distributed Caching', 'Cloud Resilience'],
                confidence: 'High',
                supportingEvidence: [
                  {
                    sourceReelIds: ['reel-java-meme-01'],
                    evidence: 'Consistent engagement with software architecture reels.',
                    relevanceScore: 0.94,
                  },
                ],
              }),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponsePayload,
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const interactions = [createInteraction('reel-java-meme-01', 'completed')];
      const interest = await provider.inferInterest(interactions, SEED_REELS);

      expect(interest.primaryInterest).toBe('Software Engineering & System Architecture');
      expect(interest.confidence).toBe('High');
      expect(interest.supportingEvidence).toHaveLength(1);
    });

    it('should successfully score candidates from mocked OpenAI API response', async () => {
      const mockResponsePayload = {
        choices: [
          {
            message: {
              content: JSON.stringify([
                {
                  reelId: 'reel-hld-distributed-cache-07',
                  semanticRelevance: 0.92,
                  reason: 'Direct architectural continuation of distributed systems.',
                },
              ]),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponsePayload,
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const scores = await provider.scoreCandidates(
        {
          primaryInterest: 'Software Engineering',
          subInterests: ['Distributed Systems'],
          confidence: 'High',
          supportingEvidence: [
            {
              sourceReelIds: ['reel-java-meme-01'],
              evidence: 'Verified history',
              relevanceScore: 0.9,
            },
          ],
        },
        [SEED_REELS[6]]
      );

      expect(scores).toHaveLength(1);
      expect(scores[0].reelId).toBe('reel-hld-distributed-cache-07');
      expect(scores[0].semanticRelevance).toBe(0.92);
    });

    it('should successfully generate explanation from mocked OpenAI API response', async () => {
      const mockResponsePayload = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                why: 'The student consistently engages with software architecture patterns.',
                whyThisRecommendation: 'Provides deep educational mastery of cache invalidation.',
                supportingReelIds: ['reel-java-meme-01'],
              }),
            },
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponsePayload,
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const explanation = await provider.generateExplanation(
        SEED_REELS[0],
        {
          primaryInterest: 'Software Engineering',
          subInterests: ['Distributed Systems'],
          confidence: 'High',
          supportingEvidence: [
            {
              sourceReelIds: ['reel-java-meme-01'],
              evidence: 'History',
              relevanceScore: 0.9,
            },
          ],
        },
        SEED_REELS[6],
        [createInteraction('reel-java-meme-01', 'completed')],
        SEED_REELS
      );

      expect(explanation.why).toContain('consistently engages');
      expect(explanation.supportingReelIds).toContain('reel-java-meme-01');
    });
  });

  describe('3. Production Fallback & Error Resilience', () => {
    it('should throw AIProviderError when API key is empty', async () => {
      const provider = new OpenAIProvider({ apiKey: '' });
      await expect(provider.analyzeContent(SEED_REELS[0])).rejects.toThrow(AIProviderError);
    });

    it('should trigger Stage 2 fallback when OpenAI API returns HTTP 500 error', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const interactions = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', interactions, SEED_REELS, {
        provider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('500');
      expect(output.recommendation).toBeDefined();
      expect(RecommendationResultSchema.safeParse(output.recommendation).success).toBe(true);
    });

    it('should trigger Stage 2 fallback on API timeout (exceeding 2500ms)', async () => {
      global.fetch = vi.fn().mockImplementation(() => {
        const error = new Error('AbortError');
        error.name = 'AbortError';
        throw error;
      });

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key', timeoutMs: 100 });
      const interactions = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', interactions, SEED_REELS, {
        provider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('timed out');
      expect(output.recommendation).toBeDefined();
    });

    it('should trigger Stage 2 fallback on malformed non-JSON or invalid schema response', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '{"unexpected_field": true}' } }],
        }),
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const interactions = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', interactions, SEED_REELS, {
        provider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.recommendation).toBeDefined();
    });

    it('should trigger Stage 2 fallback when AI hallucinates reel IDs not in user history', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  primaryInterest: 'Software Engineering',
                  subInterests: ['Distributed Systems'],
                  confidence: 'High',
                  supportingEvidence: [
                    {
                      sourceReelIds: ['hallucinated-phantom-reel-id-999'], // Invalid source ID
                      evidence: 'Fake evidence',
                      relevanceScore: 0.95,
                    },
                  ],
                }),
              },
            },
          ],
        }),
      } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const interactions = [createInteraction('reel-java-meme-01', 'completed')];

      const output = await recommendHybrid('reel-java-meme-01', interactions, SEED_REELS, {
        provider,
      });

      expect(output.debug.fallbackUsed).toBe(true);
      expect(output.debug.fallbackReason).toContain('hallucinated');
    });

    it('should successfully produce hybrid recommendation with fallbackUsed: false when OpenAI succeeds', async () => {
      // Mock successful inference, candidate scoring, and explanation calls
      global.fetch = vi
        .fn()
        // 1. inferInterest
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    primaryInterest: 'Software Engineering & System Architecture',
                    subInterests: ['Distributed Systems', 'Cloud Resilience'],
                    confidence: 'High',
                    supportingEvidence: [
                      {
                        sourceReelIds: ['reel-java-meme-01'],
                        evidence: 'Demonstrated software architecture interest.',
                        relevanceScore: 0.95,
                      },
                    ],
                  }),
                },
              },
            ],
          }),
        } as Response)
        // 2. scoreCandidates
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify([
                    {
                      reelId: 'reel-hld-distributed-cache-07',
                      semanticRelevance: 0.98,
                      reason: 'Strong system architecture alignment.',
                    },
                    {
                      reelId: 'reel-swe-lifestyle-03',
                      semanticRelevance: 0.1,
                      reason: 'Non-technical lifestyle content.',
                    },
                    {
                      reelId: 'reel-sec-jwt-exploit-08',
                      semanticRelevance: 0.82,
                      reason: 'System security and backend practices.',
                    },
                  ]),
                },
              },
            ],
          }),
        } as Response)
        // 3. generateExplanation
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    why: 'Student shows strong software engineering patterns across Java and architecture reels.',
                    whyThisRecommendation: 'Deepens understanding of distributed caching and cache invalidation.',
                    supportingReelIds: ['reel-java-meme-01'],
                  }),
                },
              },
            ],
          }),
        } as Response);

      const provider = new OpenAIProvider({ apiKey: 'sk-test-valid-key' });
      const interactions = [
        createInteraction('reel-java-meme-01', 'completed'),
        createInteraction('reel-dev-laptop-04', 'completed'),
      ];

      const output = await recommendHybrid('reel-java-meme-01', interactions, SEED_REELS, {
        provider,
      });

      if (output.debug.fallbackUsed) {
        throw new Error(`Hybrid recommendation fell back unexpectedly. Reason: ${output.debug.fallbackReason}`);
      }

      expect(output.debug.fallbackUsed).toBe(false);
      expect(output.recommendation.interestDetected).toBe(
        'Software Engineering & System Architecture'
      );
      expect(output.recommendation.recommendedTechReel).toBe(
        'Cache Invalidation Strategies in High-Throughput Distributed Systems'
      );
      expect(output.recommendation.why).toContain('Student shows strong software engineering');
    });
  });
});
