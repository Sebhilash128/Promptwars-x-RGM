/**
 * Custom error classes for Stage 3 AI layer.
 */

export class AIProviderError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'AIProviderError';
  }
}

export class AISchemaValidationError extends Error {
  constructor(message: string, public readonly zodIssues?: unknown) {
    super(message);
    this.name = 'AISchemaValidationError';
  }
}

export class AITimeoutError extends Error {
  constructor(message: string = 'AI provider operation timed out') {
    super(message);
    this.name = 'AITimeoutError';
  }
}

export class AIHallucinationError extends Error {
  constructor(message: string, public readonly invalidIds?: string[]) {
    super(message);
    this.name = 'AIHallucinationError';
  }
}

export class AIFallbackTriggeredError extends Error {
  constructor(public readonly reason: string, public readonly cause?: unknown) {
    super(`AI fallback triggered: ${reason}`);
    this.name = 'AIFallbackTriggeredError';
  }
}
