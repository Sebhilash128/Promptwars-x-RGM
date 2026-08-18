import { z } from 'zod';
/**
 * ============================================================================
 * SHARED ENUMS
 * ============================================================================
 */
export declare const DifficultyEnum: z.ZodEnum<["Beginner", "Intermediate", "Advanced"]>;
export type Difficulty = z.infer<typeof DifficultyEnum>;
export declare const ConfidenceEnum: z.ZodEnum<["High", "Medium", "Low"]>;
export type Confidence = z.infer<typeof ConfidenceEnum>;
export declare const RecommendationCategoryEnum: z.ZodEnum<["AI", "DSA", "Java", "HLD", "Cybersecurity", "Cloud", "Hardware", "Career", "Other"]>;
export type RecommendationCategory = z.infer<typeof RecommendationCategoryEnum>;
export declare const InteractionTypeEnum: z.ZodEnum<["viewed", "completed", "liked", "skipped"]>;
export type InteractionType = z.infer<typeof InteractionTypeEnum>;
/**
 * ============================================================================
 * 1. REEL CONTRACT
 * Represents a single video/reel with content attributes, context, and quality metrics.
 * Note: Topic, context, intent, and quality metrics are intrinsic to the Reel.
 * User interest is NOT stored here and must be inferred from multiple interactions.
 * ============================================================================
 */
export declare const ReelSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    description: z.ZodString;
    category: z.ZodString;
    topic: z.ZodString;
    subtopics: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    domain: z.ZodString;
    context: z.ZodString;
    apparentIntent: z.ZodString;
    difficulty: z.ZodEnum<["Beginner", "Intermediate", "Advanced"]>;
    educationalValue: z.ZodNumber;
    technologyRelevance: z.ZodNumber;
    hypeScore: z.ZodNumber;
    qualityScore: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    description: string;
    category: string;
    topic: string;
    subtopics: string[];
    domain: string;
    context: string;
    apparentIntent: string;
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    educationalValue: number;
    technologyRelevance: number;
    hypeScore: number;
    qualityScore: number;
}, {
    id: string;
    title: string;
    description: string;
    category: string;
    topic: string;
    domain: string;
    context: string;
    apparentIntent: string;
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    educationalValue: number;
    technologyRelevance: number;
    hypeScore: number;
    qualityScore: number;
    subtopics?: string[] | undefined;
}>;
export type Reel = z.infer<typeof ReelSchema>;
/**
 * ============================================================================
 * 2. USER INTERACTION CONTRACT
 * Captures a student's engagement event with a specific Reel.
 * ============================================================================
 */
export declare const UserInteractionSchema: z.ZodObject<{
    id: z.ZodString;
    userId: z.ZodString;
    reelId: z.ZodString;
    interactionType: z.ZodEnum<["viewed", "completed", "liked", "skipped"]>;
    timestamp: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
}, "strip", z.ZodTypeAny, {
    id: string;
    userId: string;
    reelId: string;
    interactionType: "viewed" | "completed" | "liked" | "skipped";
    timestamp: string | number;
}, {
    id: string;
    userId: string;
    reelId: string;
    interactionType: "viewed" | "completed" | "liked" | "skipped";
    timestamp: string | number;
}>;
export type UserInteraction = z.infer<typeof UserInteractionSchema>;
/**
 * ============================================================================
 * 3. INTEREST EVIDENCE CONTRACT
 * Stores concrete supporting evidence linking interaction sources to an inferred interest.
 * ============================================================================
 */
export declare const InterestEvidenceSchema: z.ZodObject<{
    sourceReelIds: z.ZodArray<z.ZodString, "many">;
    evidence: z.ZodString;
    relevanceScore: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    sourceReelIds: string[];
    evidence: string;
    relevanceScore: number;
}, {
    sourceReelIds: string[];
    evidence: string;
    relevanceScore: number;
}>;
export type InterestEvidence = z.infer<typeof InterestEvidenceSchema>;
/**
 * ============================================================================
 * 4. USER INTEREST CONTRACT
 * Represents a broader underlying technology interest inferred from multiple Reel interactions.
 * ============================================================================
 */
export declare const UserInterestSchema: z.ZodObject<{
    interest: z.ZodString;
    score: z.ZodNumber;
    confidence: z.ZodEnum<["High", "Medium", "Low"]>;
    supportingEvidence: z.ZodDefault<z.ZodArray<z.ZodObject<{
        sourceReelIds: z.ZodArray<z.ZodString, "many">;
        evidence: z.ZodString;
        relevanceScore: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        sourceReelIds: string[];
        evidence: string;
        relevanceScore: number;
    }, {
        sourceReelIds: string[];
        evidence: string;
        relevanceScore: number;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    interest: string;
    score: number;
    confidence: "High" | "Medium" | "Low";
    supportingEvidence: {
        sourceReelIds: string[];
        evidence: string;
        relevanceScore: number;
    }[];
}, {
    interest: string;
    score: number;
    confidence: "High" | "Medium" | "Low";
    supportingEvidence?: {
        sourceReelIds: string[];
        evidence: string;
        relevanceScore: number;
    }[] | undefined;
}>;
export type UserInterest = z.infer<typeof UserInterestSchema>;
/**
 * ============================================================================
 * 5. RECOMMENDATION CANDIDATE CONTRACT
 * Future ranking and scoring inputs for a candidate Reel evaluated against inferred interests.
 * ============================================================================
 */
export declare const RecommendationCandidateSchema: z.ZodObject<{
    reelId: z.ZodString;
    interestMatch: z.ZodNumber;
    semanticRelevance: z.ZodNumber;
    educationalValue: z.ZodNumber;
    technologyRelevance: z.ZodNumber;
    difficultyFit: z.ZodNumber;
    novelty: z.ZodNumber;
    hypePenalty: z.ZodNumber;
    genericnessPenalty: z.ZodNumber;
    finalScore: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    educationalValue: number;
    technologyRelevance: number;
    reelId: string;
    interestMatch: number;
    semanticRelevance: number;
    difficultyFit: number;
    novelty: number;
    hypePenalty: number;
    genericnessPenalty: number;
    finalScore: number;
}, {
    educationalValue: number;
    technologyRelevance: number;
    reelId: string;
    interestMatch: number;
    semanticRelevance: number;
    difficultyFit: number;
    novelty: number;
    hypePenalty: number;
    genericnessPenalty: number;
    finalScore: number;
}>;
export type RecommendationCandidate = z.infer<typeof RecommendationCandidateSchema>;
/**
 * ============================================================================
 * 6. RECOMMENDATION RESULT CONTRACT
 * Exactly matches the required output structure for the hackathon recommendation output.
 * ============================================================================
 */
export declare const RecommendationResultSchema: z.ZodObject<{
    currentReel: z.ZodString;
    interestDetected: z.ZodString;
    why: z.ZodString;
    recommendedTechReel: z.ZodString;
    category: z.ZodEnum<["AI", "DSA", "Java", "HLD", "Cybersecurity", "Cloud", "Hardware", "Career", "Other"]>;
    whyThisRecommendation: z.ZodString;
    difficulty: z.ZodEnum<["Beginner", "Intermediate", "Advanced"]>;
    confidence: z.ZodEnum<["High", "Medium", "Low"]>;
}, "strip", z.ZodTypeAny, {
    category: "AI" | "DSA" | "Java" | "HLD" | "Cybersecurity" | "Cloud" | "Hardware" | "Career" | "Other";
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    confidence: "High" | "Medium" | "Low";
    currentReel: string;
    interestDetected: string;
    why: string;
    recommendedTechReel: string;
    whyThisRecommendation: string;
}, {
    category: "AI" | "DSA" | "Java" | "HLD" | "Cybersecurity" | "Cloud" | "Hardware" | "Career" | "Other";
    difficulty: "Beginner" | "Intermediate" | "Advanced";
    confidence: "High" | "Medium" | "Low";
    currentReel: string;
    interestDetected: string;
    why: string;
    recommendedTechReel: string;
    whyThisRecommendation: string;
}>;
export type RecommendationResult = z.infer<typeof RecommendationResultSchema>;
//# sourceMappingURL=contracts.d.ts.map