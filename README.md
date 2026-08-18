# ⚡ TechReels — AI-Powered Latent Interest Recommendation Agent

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://reactjs.org/)
[![NodeJS](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Tests](https://img.shields.io/badge/Tests-111%2F111%20Passing-brightgreen.svg)]()
[![License](https://img.shields.io/badge/License-MIT-purple.svg)]()

> **Hackathon Submission**: An intelligent recommendation system that infers a student's underlying, latent engineering interest from short-form video interactions rather than shallow keyword matching, steering them toward high-value educational content while strictly filtering out commercial hype.

---

## 🎯 The Core Problem

When a student watches short-form technology videos (Reels/Shorts/TikToks), traditional algorithmic feeds optimize for immediate watch time and surface-level topic repetition:
- If a student watches a **Java semicolon meme**, conventional algorithms flood their feed with more programming jokes and compiler memes.
- If a student watches **Docker benchmark comparisons**, conventional feeds recommend gadget unboxings or commercial laptop reviews.
- High-production commercial hype and sensational clickbait (*"Get a $200k AI job in 10 minutes without coding"*) hijack feeds, drowning out foundational educational material.

### 💡 Our Solution
**TechReels** infers the student's **broader latent technology interest** across multiple interaction signals (views, likes, completions, skips). It combines a **deterministic 8-factor safety & ranking engine** with an **open-vocabulary AI semantic reasoning layer (OpenAI Responses API)** to recommend actionable, high-quality technical learning content.

---

## 🏗️ Architecture & Engineering Stages

```
                       ┌────────────────────────────────────────────────────────┐
                       │             Student Interaction Frontend               │
                       │     (React + TypeScript + Vite + Mobile-First UI)      │
                       └───────────┬────────────────────────────────┬───────────┘
                                   │                                │
                    1. POST /api/interactions          2. POST /api/recommend
                                   │                                │
                                   ▼                                ▼
                       ┌──────────────────────┐        ┌────────────────────────┐
                       │  Persistent Storage  │        │   Backend REST API     │
                       │  (Native node:sqlite)│◄───────┤ (Express + Zod Router) │
                       └──────────────────────┘        └────────────┬───────────┘
                                                                    │
                                   ┌────────────────────────────────┴────────────────────────────────┐
                                   ▼                                                                 ▼
                    ┌─────────────────────────────┐                                   ┌─────────────────────────────┐
                    │  Stage 2 Deterministic      │                                   │   Stage 3 Hybrid AI Layer   │
                    │  Safety & Ranking Engine    │                                   │  (OpenAI / MockAI Provider) │
                    └──────────────┬──────────────┘                                   └──────────────┬──────────────┘
                                   │                                                                 │
                                   │  • Hard safety filters (Hype, Consumed, Difficulty)             │  • Open-vocabulary terminology
                                   │  • 8-factor deterministic scoring                               │  • Semantic relevance modulation
                                   │                                                                 │  • Grounded explanation synthesis
                                   └────────────────────────────────┬────────────────────────────────┘
                                                                    │
                                                                    ▼
                                                    ┌───────────────────────────────┐
                                                    │ Hybrid Score:                 │
                                                    │ 0.60 * Det + 0.40 * Semantic  │
                                                    │ + Deterministic Safety Net    │
                                                    └───────────────────────────────┘
```

### Stage 1: Type-Safe Foundation & Shared Contracts
- **100% Zod validated schemas** shared across backend, frontend, and tests via `@tech-recommender/shared`.
- Strict enum re-use (`Difficulty`, `Confidence`, `RecommendationCategory`, `InteractionType`).
- Range validation (`[0, 1]`) on all scores (`educationalValue`, `hypeScore`, `qualityScore`, `relevanceScore`).

### Stage 2: Deterministic Latent Interest Inference & Multi-Factor Ranking
- **Multi-Signal Engagement Weighting**: Completed (1.0), Liked (0.85), Viewed (0.40), Skipped (-0.30).
- **Recency Decay**: Half-life temporal decay weighting recent interactions higher.
- **8-Factor Candidate Scoring**:
  1. Interest Match
  2. Semantic Context Overlap
  3. Educational Value
  4. Technology Relevance
  5. Difficulty Fit (difficulty bump protection)
  6. Novelty
  7. Hype Penalty
  8. Genericness / Commercial Penalty

### Stage 2.5: Adversarial Audit & Generalization
- Stress-tested with **22 adversarial Reel fixtures** across 4 challenge categories (Indirect SWE, Developer Infrastructure, Security Foundations, Clickbait/Hype).
- **100% Determinism** verified across repeated runs with zero drift.
- **100% Hype Rejection** on clickbait and commercial fluff.

### Stage 3: Hybrid AI Semantic Augmentation Layer
- Augments the deterministic engine with open-vocabulary semantic comprehension (e.g. recognizing *eBPF, vLLM, KV-cache, BOLA, write amplification*).
- **Hybrid Score Formula**: `hybridScore = clamp(0.60 * deterministicScore + 0.40 * aiSemanticScore, 0, 1)`.
- **Hard Safety Guardrails**: AI cannot bypass current reel exclusion, consumed reel exclusion, hype rejection, or difficulty progression limits.
- **Zero-Latency Fallback**: Any upstream provider error or timeout automatically and safely falls back to the deterministic Stage 2 baseline.

### Stage 4: Persistent SQLite Storage & Complete REST APIs
- Zero external native binary dependencies using Node's built-in `node:sqlite` (`DatabaseSync`).
- Complete REST APIs: `GET /api/reels`, `GET /api/reels/:id`, `POST /api/interactions`, `GET /api/interactions/:userId`, `POST /api/recommend`.

### Stage 4.3 & 4.4: Reactive Student Experience & Grounded AI Reasoning
- Mobile-first interactive Reel stream with view threshold tracking, heart likes, skips, completions, and progress tickers.
- Real-time grounded recommendations displaying:
  - `interestDetected` (inferred latent interest)
  - `why` (cross-interaction evidence explanation)
  - `whyThisRecommendation` (educational depth explanation)
  - `confidence` & `difficulty`
  - Mode badge (`Hybrid AI + Deterministic`)
  - Fallback notification banner if AI is unavailable.
- Developer HUD Diagnostics Panel.

### Production Readiness & Security
- `OPENAI_API_KEY` is isolated strictly to the backend environment with zero frontend exposure.
- 2500ms timeout guardrail via `AbortController`.
- Anti-hallucination validation verifying that all source citations in AI explanations exist in actual user history.

---

## 📁 Monorepo Layout

```
tech-reel-recommender/
├── shared/                         # @tech-recommender/shared
│   └── src/
│       ├── contracts.ts            # Zod contracts & shared TypeScript types
│       ├── seed-data.ts            # Curated catalog of technical & adversarial reels
│       └── index.ts
├── backend/                        # @tech-recommender/backend
│   ├── src/
│   │   ├── ai/                     # AI Semantic Reasoning Layer
│   │   │   ├── schemas.ts          # AI response Zod schemas
│   │   │   ├── provider.ts         # OpenAIProvider & MockAIProvider
│   │   │   ├── prompts.ts          # Structured zero-shot prompts
│   │   │   ├── semantic.ts         # Semantic candidate scoring
│   │   │   ├── validator.ts        # Hallucination & candidate validation
│   │   │   └── explanation.ts      # Grounded explanation synthesizer
│   │   ├── db/                     # Native SQLite Storage Layer
│   │   │   ├── database.ts         # Schema migrations & database initialization
│   │   │   └── repository.ts       # Interaction repository
│   │   ├── engine/                 # Stage 2 & Stage 3 Recommendation Engine
│   │   │   ├── inference.ts        # Multi-signal latent interest inference
│   │   │   ├── ranking.ts          # 8-factor candidate ranking
│   │   │   ├── hybrid-recommender.ts # Hybrid AI + Deterministic engine
│   │   │   └── ontology.ts         # Technical taxonomy & domain clusters
│   │   └── server.ts               # Express application & REST routes
│   └── tests/                      # 100 backend unit & integration tests
├── frontend/                       # @tech-recommender/frontend
│   ├── src/
│   │   ├── api/client.ts           # Typed API client with Zod response validation
│   │   ├── components/
│   │   │   ├── ReelPlayer.tsx      # Video stage & interaction controls
│   │   │   ├── RecommendationCard.tsx # Grounded recommendation card
│   │   │   └── DebugPanel.tsx      # Developer HUD diagnostics
│   │   ├── App.tsx                 # Main orchestration component
│   │   └── index.css               # Mobile-first dark theme design system
│   └── src/__tests__/              # 11 frontend component & flow tests
├── .env.example                    # Environment variable template
└── package.json                    # Monorepo workspace configuration
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Installation
Clone the repository and install dependencies:
```bash
git clone <your-repo-url>
cd tech-reel-recommender
npm install
```

### 3. Configure Environment Variables
Copy the environment template:
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

*(Optional)* To enable live OpenAI semantic reasoning in production/demo mode, add your OpenAI API key in `backend/.env`:
```env
OPENAI_API_KEY=sk-...
```
> **Note**: If `OPENAI_API_KEY` is not provided, the engine automatically uses the high-fidelity offline `MockAIProvider` / Stage 2 deterministic baseline.

### 4. Running Tests
Run the complete 111-test suite across all workspaces:
```bash
npm test --workspaces
```

### 5. Typechecking & Building
```bash
# Typecheck all packages
npm run typecheck --workspaces

# Build production bundles
npm run build --workspaces
```

### 6. Starting Development Servers
```bash
# Run both backend API server and frontend development server
npm run dev
```
- **Frontend UI**: `http://localhost:5173`
- **Backend API**: `http://localhost:3001`

---

## 🧪 Comprehensive Test Coverage (111 / 111 Passing)

```
Test Files  7 passed (7)
Tests       111 passed (111)

✓ backend/tests/contracts.test.ts          (21 tests) — Shared Contracts, Enums & Numeric Ranges
✓ backend/tests/engine.test.ts             (15 tests) — Stage 2 Deterministic Engine & 8-Factor Ranking
✓ backend/tests/adversarial-audit.test.ts  (20 tests) — Stage 2.5 Adversarial Audit & Hype Rejection
✓ backend/tests/stage3-ai.test.ts          (19 tests) — Stage 3 Hybrid AI Semantic Augmentation
✓ backend/tests/stage4-storage.test.ts     (13 tests) — Stage 4.1 & 4.2 SQLite Persistence & APIs
✓ backend/tests/openai-provider.test.ts    (12 tests) — OpenAI Provider, Timeouts & Error Fallbacks
✓ frontend/src/__tests__/App.test.tsx      (11 tests) — Stage 4.3 & 4.4 Student Interaction & Recommendation Flow
```

---

## 📡 API Reference

### `GET /api/reels`
Returns the list of curated technical Reels.

### `GET /api/reels/:id`
Returns details for a specific Reel.

### `POST /api/interactions`
Records a student interaction event.
**Request Body**:
```json
{
  "userId": "demo-user",
  "reelId": "reel-java-meme-01",
  "interactionType": "liked"
}
```

### `GET /api/interactions/:userId`
Returns interaction history for a given user.

### `POST /api/recommend`
Generates a personalized recommendation with grounded reasoning.
**Request Body**:
```json
{
  "currentReelId": "reel-java-meme-01",
  "userId": "demo-user"
}
```
**Response**:
```json
{
  "success": true,
  "recommendation": {
    "currentReel": "When you forget a semicolon in Java vs Python (reel-java-meme-01)",
    "interestDetected": "Software Engineering & System Architecture",
    "why": "The student's consistent engagement across verified interactions indicates a strong, latent interest in Software Engineering & System Architecture rather than a shallow interest in Java syntax memes.",
    "recommendedTechReel": "Cache Invalidation Strategies in High-Throughput Distributed Systems",
    "category": "HLD",
    "whyThisRecommendation": "Provides deep architectural understanding of Redis caching strategies, expanding foundational software engineering skills.",
    "difficulty": "Advanced",
    "confidence": "High"
  },
  "debug": {
    "mode": "hybrid",
    "fallbackUsed": false,
    "aiLatencyMs": 115
  }
}
```

---

## 🛡️ Hackathon Evaluation Checklist

- [x] **No Shallow Keyword Matching**: Infers underlying software engineering / systems / architecture interest from memes and developer lifestyle content.
- [x] **Strict Hype Rejection**: Clickbait and get-rich-quick content is penalized and filtered out.
- [x] **Type Safety**: End-to-end Zod contract validation across all layers.
- [x] **Security**: Server-side API key isolation with zero frontend exposure.
- [x] **Offline Reliability**: Completely functional without external network dependencies via `MockAIProvider`.
- [x] **Zero Flakiness**: 111 / 111 deterministic tests passing cleanly.

---

## 📜 License
MIT License. Built for the Hackathon.
