import { Reel, UserInteraction } from '@tech-recommender/shared';

export const AI_SYSTEM_PROMPT = `You are an expert educational technology recommender.
Your job is to analyze short-form Reels interacted with by students, infer their broader underlying technical interests, evaluate candidates, and synthesize evidence-grounded explanations.

STRICT RULES:
1. You must understand open-vocabulary technical concepts (e.g. eBPF, vLLM, KV-cache, BOLA, write amplification, kernel observability, microservices, transformers, distributed tracing).
2. Never invent reel IDs or user interactions.
3. Ground all reasoning only in the provided verified interactions and catalog.
4. Distinguish surface keywords (e.g. memes, brand names) from deep technical domain interests.
5. Always output strictly valid JSON conforming to the requested schema.`;

export function buildContentAnalysisPrompt(reel: Reel): string {
  return `Analyze this short-form educational Reel:
Title: "${reel.title}"
Topic: "${reel.topic}"
Subtopics: ${JSON.stringify(reel.subtopics)}
Domain: "${reel.domain}"
Context: "${reel.context}"
Description: "${reel.description}"
Difficulty: "${reel.difficulty}"

Return JSON matching AIContentAnalysisSchema:
{
  "primaryDomain": "string",
  "topics": ["string"],
  "subtopics": ["string"],
  "intent": "string",
  "technologyAreas": ["string"],
  "semanticSummary": "string",
  "confidence": 0.0 to 1.0
}`;
}

export function buildInterestInferencePrompt(
  interactions: UserInteraction[],
  reels: Reel[]
): string {
  const interactionSummary = interactions.map((int) => {
    const r = reels.find((reel) => reel.id === int.reelId);
    return {
      reelId: int.reelId,
      interactionType: int.interactionType,
      title: r?.title || 'Unknown',
      topic: r?.topic || 'Unknown',
      subtopics: r?.subtopics || [],
      domain: r?.domain || 'Unknown',
      context: r?.context || 'Unknown',
    };
  });

  return `Infer the student's broader latent technology interest from their verified interaction history:
Interactions:
${JSON.stringify(interactionSummary, null, 2)}

Instructions:
1. Connect multiple cross-topic signals (e.g., Java meme + CI/CD + Dev laptop + thermal throttling -> Software Engineering & Infrastructure).
2. Distinguish shallow topic repetition from broader latent technology interest.
3. Every item in supportingEvidence must reference actual sourceReelIds present in the history.
4. Output JSON matching AIInterestInferenceSchema:
{
  "primaryInterest": "string",
  "subInterests": ["string"],
  "confidence": "High" | "Medium" | "Low",
  "supportingEvidence": [
    {
      "sourceReelIds": ["valid_reel_id"],
      "evidence": "Concrete description of the student engagement pattern",
      "relevanceScore": 0.0 to 1.0
    }
  ]
}`;
}

export function buildCandidateScoringPrompt(
  primaryInterest: string,
  subInterests: string[],
  candidates: Reel[]
): string {
  const candidateSummaries = candidates.map((c) => ({
    reelId: c.id,
    title: c.title,
    topic: c.topic,
    subtopics: c.subtopics,
    domain: c.domain,
    educationalValue: c.educationalValue,
    technologyRelevance: c.technologyRelevance,
    difficulty: c.difficulty,
  }));

  return `Evaluate these pre-filtered recommendation candidate Reels against the student's inferred interest:
Primary Inferred Interest: "${primaryInterest}"
Sub-interests: ${JSON.stringify(subInterests)}

Candidate Reels:
${JSON.stringify(candidateSummaries, null, 2)}

Score each candidate's semantic relevance [0.0 to 1.0] to the inferred interest.
Return JSON as an array of AISemanticCandidateScore objects:
[
  {
    "reelId": "string",
    "semanticRelevance": 0.0 to 1.0,
    "reason": "Clear explanation of semantic match"
  }
]`;
}

export function buildExplanationPrompt(
  currentReel: Reel,
  inferredInterest: string,
  recommendedReel: Reel,
  interactedReels: Reel[]
): string {
  return `Generate an evidence-grounded explanation for this recommendation:
Current Reel: "${currentReel.title}" (${currentReel.id})
Inferred Student Interest: "${inferredInterest}"
Recommended Tech Reel: "${recommendedReel.title}" (${recommendedReel.id}) - Category: ${recommendedReel.category}, Difficulty: ${recommendedReel.difficulty}
Interacted Reel History:
${interactedReels.map((r) => `- [${r.id}] "${r.title}" (topic: ${r.topic}, domain: ${r.domain})`).join('\n')}

Rules:
1. "why": Explain clearly why the student's interaction pattern reflects the inferred interest rather than just the current reel's surface topic. Cite specific interacted reels.
2. "whyThisRecommendation": Explain how the recommended reel deepens the student's interest with high-value technical learning.
3. "supportingReelIds": Must strictly contain valid IDs from the Interacted Reel History.

Return JSON matching AIExplanationSchema:
{
  "why": "string",
  "whyThisRecommendation": "string",
  "supportingReelIds": ["string"]
}`;
}
