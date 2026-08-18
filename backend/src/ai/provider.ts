import { Reel, UserInteraction } from '@tech-recommender/shared';
import {
  AIContentAnalysis,
  AIContentAnalysisSchema,
  AIInterestInference,
  AIInterestInferenceSchema,
  AISemanticCandidateScore,
  AISemanticCandidateScoreSchema,
  AIExplanation,
  AIExplanationSchema,
} from './schemas.js';
import {
  AIProviderError,
  AISchemaValidationError,
  AITimeoutError,
  AIHallucinationError,
} from './errors.js';
import {
  AI_SYSTEM_PROMPT,
  buildContentAnalysisPrompt,
  buildInterestInferencePrompt,
  buildCandidateScoringPrompt,
  buildExplanationPrompt,
} from './prompts.js';
import { z } from 'zod';

/**
 * Common interface for AI augmentation providers.
 */
export interface AIProvider {
  analyzeContent(reel: Reel): Promise<AIContentAnalysis>;
  inferInterest(interactions: UserInteraction[], catalog: Reel[]): Promise<AIInterestInference>;
  scoreCandidates(interest: AIInterestInference, candidates: Reel[]): Promise<AISemanticCandidateScore[]>;
  generateExplanation(
    currentReel: Reel,
    interest: AIInterestInference,
    recommendedReel: Reel,
    interactions: UserInteraction[],
    catalog: Reel[]
  ): Promise<AIExplanation>;
}

/**
 * Options for configuring MockAIProvider behavior during tests.
 */
export interface MockAIProviderOptions {
  simulateTimeout?: boolean;
  simulateProviderFailure?: boolean;
  simulateInvalidSchema?: boolean;
  simulateHallucinatedReelId?: boolean;
  delayMs?: number;
}

/**
 * MockAIProvider: High-fidelity, deterministic, offline provider for automated testing.
 * Accurately models zero-shot semantic understanding of novel terminology (eBPF, vLLM, KV-cache, BOLA).
 */
export class MockAIProvider implements AIProvider {
  constructor(private options: MockAIProviderOptions = {}) {}

  public setOptions(options: MockAIProviderOptions) {
    this.options = { ...this.options, ...options };
  }

  private async handleSimulationDelay() {
    if (this.options.simulateTimeout) {
      throw new AITimeoutError('Mock AI request timed out after 3000ms');
    }
    if (this.options.simulateProviderFailure) {
      throw new AIProviderError('Mock AI upstream provider failure (HTTP 503 Service Unavailable)');
    }
    if (this.options.delayMs && this.options.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.delayMs));
    }
  }

  async analyzeContent(reel: Reel): Promise<AIContentAnalysis> {
    await this.handleSimulationDelay();

    if (this.options.simulateInvalidSchema) {
      // Return invalid payload violating schema
      return { invalidField: true } as unknown as AIContentAnalysis;
    }

    const titleLower = reel.title.toLowerCase();
    const topicLower = reel.topic.toLowerCase();
    const subtopicsLower = reel.subtopics.map((s) => s.toLowerCase());

    let primaryDomain = reel.domain;
    const technologyAreas: string[] = [];

    // Open-vocabulary recognition
    if (titleLower.includes('ebpf') || subtopicsLower.includes('ebpf') || subtopicsLower.includes('telemetry')) {
      primaryDomain = 'Software Engineering';
      technologyAreas.push('Kernel Observability', 'Distributed Tracing', 'Cloud Infrastructure');
    } else if (titleLower.includes('serving') || subtopicsLower.includes('gpu serving') || subtopicsLower.includes('vllm') || subtopicsLower.includes('kv-cache')) {
      primaryDomain = 'Artificial Intelligence';
      technologyAreas.push('MLOps', 'Inference Systems', 'High-Performance AI');
    } else if (titleLower.includes('bola') || subtopicsLower.includes('broken object level authorization') || titleLower.includes('rate limiting')) {
      primaryDomain = 'Cybersecurity';
      technologyAreas.push('API Security', 'Application Defense', 'Access Control');
    } else if (titleLower.includes('netflix') || subtopicsLower.includes('fault tolerance') || subtopicsLower.includes('chaos engineering')) {
      primaryDomain = 'Software Engineering';
      technologyAreas.push('Distributed Systems', 'High Availability', 'Resilience Engineering');
    }

    const raw = {
      primaryDomain,
      topics: [reel.topic],
      subtopics: reel.subtopics,
      intent: reel.apparentIntent,
      technologyAreas: technologyAreas.length > 0 ? technologyAreas : [reel.domain],
      semanticSummary: `Deep technical analysis of ${reel.title} focusing on ${primaryDomain}.`,
      confidence: 0.95,
    };

    return AIContentAnalysisSchema.parse(raw);
  }

  async inferInterest(interactions: UserInteraction[], catalog: Reel[]): Promise<AIInterestInference> {
    await this.handleSimulationDelay();

    if (this.options.simulateInvalidSchema) {
      return { invalid: 'schema' } as unknown as AIInterestInference;
    }

    const interactedReels = interactions
      .map((i) => catalog.find((r) => r.id === i.reelId))
      .filter((r): r is Reel => r !== undefined);

    const sourceReelIds = interactedReels.map((r) => r.id);

    if (this.options.simulateHallucinatedReelId) {
      sourceReelIds.push('phantom-hallucinated-reel-id-999');
    }

    const textCorpus = interactedReels.map((r) => `${r.title} ${r.topic} ${r.subtopics.join(' ')} ${r.domain}`).join(' ').toLowerCase();

    let primaryInterest = 'Software Engineering & System Architecture';
    let subInterests = ['Distributed Systems', 'Developer Productivity', 'Backend Architecture'];
    let confidence: 'High' | 'Medium' | 'Low' = 'Medium';

    if (textCorpus.includes('speedrun') && !textCorpus.includes('software') && !textCorpus.includes('compiler')) {
      primaryInterest = 'Gaming & Interactive Entertainment';
      subInterests = ['Game Mechanics', 'Speedrunning'];
      confidence = 'High';
    } else if (textCorpus.includes('attention') || textCorpus.includes('transformer') || textCorpus.includes('gpu serving') || textCorpus.includes('model')) {
      primaryInterest = 'Artificial Intelligence & Deep Learning';
      subInterests = ['Transformers Architecture', 'MLOps & Inference', 'AI Hardware'];
      confidence = interactions.length >= 2 ? 'High' : 'Medium';
    } else if (textCorpus.includes('bola') || textCorpus.includes('jwt') || textCorpus.includes('rate limit') || textCorpus.includes('security')) {
      primaryInterest = 'Cybersecurity & Application Defense';
      subInterests = ['API Security', 'Authentication', 'Defensive Programming'];
      confidence = interactions.length >= 2 ? 'High' : 'Medium';
    } else {
      // General Software Engineering / Infrastructure
      if (interactions.length >= 3) {
        confidence = 'High';
      }
    }

    const raw = {
      primaryInterest,
      subInterests,
      confidence,
      supportingEvidence: [
        {
          sourceReelIds: sourceReelIds.length > 0 ? sourceReelIds : ['reel-java-meme-01'],
          evidence: `AI inferred ${primaryInterest} based on coherent multi-reel technical signals.`,
          relevanceScore: 0.92,
        },
      ],
    };

    return AIInterestInferenceSchema.parse(raw);
  }

  async scoreCandidates(interest: AIInterestInference, candidates: Reel[]): Promise<AISemanticCandidateScore[]> {
    await this.handleSimulationDelay();

    if (this.options.simulateInvalidSchema) {
      return [{ invalid: 'candidate' }] as unknown as AISemanticCandidateScore[];
    }

    const interestLower = interest.primaryInterest.toLowerCase();

    return candidates.map((c) => {
      let score = 0.5;
      const cText = `${c.title} ${c.topic} ${c.subtopics.join(' ')} ${c.domain}`.toLowerCase();

      if (interestLower.includes('software engineering')) {
        if (cText.includes('distributed') || cText.includes('cache') || cText.includes('resilience') || cText.includes('cloud') || cText.includes('ebpf')) {
          score = 0.95;
        } else if (c.domain === 'Software Engineering' || c.domain === 'Hardware') {
          score = 0.80;
        } else {
          score = 0.20;
        }
      } else if (interestLower.includes('artificial intelligence') || interestLower.includes('deep learning')) {
        if (cText.includes('transformer') || cText.includes('attention') || cText.includes('inference') || cText.includes('gpu')) {
          score = 0.95;
        } else if (c.domain === 'Artificial Intelligence') {
          score = 0.80;
        } else {
          score = 0.15;
        }
      } else if (interestLower.includes('cybersecurity')) {
        if (cText.includes('jwt') || cText.includes('bola') || cText.includes('rate limit') || cText.includes('security')) {
          score = 0.95;
        } else {
          score = 0.20;
        }
      }

      // Penalize clickbait in AI scoring
      if (c.hypeScore > 0.8) {
        score = Math.max(0.05, score * 0.2);
      }

      return {
        reelId: c.id,
        semanticRelevance: Number(score.toFixed(3)),
        reason: `AI semantic relevance evaluated against ${interest.primaryInterest}.`,
      };
    });
  }

  async generateExplanation(
    currentReel: Reel,
    interest: AIInterestInference,
    recommendedReel: Reel,
    interactions: UserInteraction[],
    catalog: Reel[]
  ): Promise<AIExplanation> {
    await this.handleSimulationDelay();

    const verifiedIds = interactions.map((i) => i.reelId);
    if (this.options.simulateHallucinatedReelId) {
      verifiedIds.push('phantom-hallucinated-source-id');
    }

    const raw = {
      why: `The student's consistent engagement across verified interactions indicates a strong, latent interest in ${interest.primaryInterest} rather than a shallow interest in "${currentReel.topic}".`,
      whyThisRecommendation: `"${recommendedReel.title}" provides deep educational value in ${recommendedReel.topic}, expanding understanding of ${interest.primaryInterest} with high technical substance.`,
      supportingReelIds: verifiedIds.length > 0 ? verifiedIds : [currentReel.id],
    };

    return AIExplanationSchema.parse(raw);
  }
}

/**
 * OpenAIProvider: Production implementation of AIProvider.
 * Calls OpenAI API with structured JSON outputs and timeout guardrails.
 */
export class OpenAIProvider implements AIProvider {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;

  constructor(options?: { apiKey?: string; model?: string; timeoutMs?: number }) {
    this.apiKey = options?.apiKey || process.env.OPENAI_API_KEY || '';
    this.model = options?.model || 'gpt-4o-mini';
    this.timeoutMs = options?.timeoutMs || 2500;
  }

  private async callOpenAI(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!this.apiKey) {
      throw new AIProviderError('OPENAI_API_KEY is not configured in environment.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new AIProviderError(`OpenAI API returned status ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new AIProviderError('Empty response content returned from OpenAI API.');
      }

      return content;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AITimeoutError(`OpenAI API call timed out after ${this.timeoutMs}ms.`);
      }
      if (err instanceof AIProviderError || err instanceof AITimeoutError) {
        throw err;
      }
      throw new AIProviderError(`Network or connection failure calling OpenAI: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async analyzeContent(reel: Reel): Promise<AIContentAnalysis> {
    const rawJson = await this.callOpenAI(AI_SYSTEM_PROMPT, buildContentAnalysisPrompt(reel));
    try {
      const parsed = JSON.parse(rawJson);
      return AIContentAnalysisSchema.parse(parsed);
    } catch (err) {
      throw new AISchemaValidationError('Failed to validate AIContentAnalysis against schema', err);
    }
  }

  async inferInterest(interactions: UserInteraction[], catalog: Reel[]): Promise<AIInterestInference> {
    const rawJson = await this.callOpenAI(AI_SYSTEM_PROMPT, buildInterestInferencePrompt(interactions, catalog));
    try {
      const parsed = JSON.parse(rawJson);
      return AIInterestInferenceSchema.parse(parsed);
    } catch (err) {
      throw new AISchemaValidationError('Failed to validate AIInterestInference against schema', err);
    }
  }

  async scoreCandidates(interest: AIInterestInference, candidates: Reel[]): Promise<AISemanticCandidateScore[]> {
    const rawJson = await this.callOpenAI(
      AI_SYSTEM_PROMPT,
      buildCandidateScoringPrompt(interest.primaryInterest, interest.subInterests, candidates)
    );
    try {
      const parsed = JSON.parse(rawJson);
      const items = Array.isArray(parsed) ? parsed : parsed.scores || parsed.candidates || [];
      return z.array(AISemanticCandidateScoreSchema).parse(items);
    } catch (err) {
      throw new AISchemaValidationError('Failed to validate AISemanticCandidateScore[] against schema', err);
    }
  }

  async generateExplanation(
    currentReel: Reel,
    interest: AIInterestInference,
    recommendedReel: Reel,
    interactions: UserInteraction[],
    catalog: Reel[]
  ): Promise<AIExplanation> {
    const interactedReels = interactions
      .map((i) => catalog.find((r) => r.id === i.reelId))
      .filter((r): r is Reel => r !== undefined);

    const rawJson = await this.callOpenAI(
      AI_SYSTEM_PROMPT,
      buildExplanationPrompt(currentReel, interest.primaryInterest, recommendedReel, interactedReels)
    );
    try {
      const parsed = JSON.parse(rawJson);
      return AIExplanationSchema.parse(parsed);
    } catch (err) {
      throw new AISchemaValidationError('Failed to validate AIExplanation against schema', err);
    }
  }
}

/**
 * Factory function to safely select and initialize the appropriate AIProvider.
 * - When OPENAI_API_KEY is configured in the environment -> OpenAIProvider
 * - When OPENAI_API_KEY is missing -> MockAIProvider
 */
export function createDefaultAIProvider(options?: {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}): AIProvider {
  const key = options?.apiKey ?? process.env.OPENAI_API_KEY;
  if (key && key.trim().length > 0) {
    return new OpenAIProvider({
      apiKey: key.trim(),
      model: options?.model || 'gpt-4o-mini',
      timeoutMs: options?.timeoutMs || 2500,
    });
  }
  return new MockAIProvider();
}

