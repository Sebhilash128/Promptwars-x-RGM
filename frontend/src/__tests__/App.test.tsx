import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { App } from '../App.js';
import * as apiClient from '../api/client.js';
import { SEED_REELS } from '@tech-recommender/shared';

const mockReels = SEED_REELS;

const mockRecommendation = {
  currentReel: 'When you forget a semicolon in Java vs Python (reel-java-meme-01)',
  interestDetected: 'Software Engineering & System Architecture',
  why: 'Demonstrated engagement with software engineering fundamentals.',
  recommendedTechReel: 'Cache Invalidation Strategies in High-Throughput Distributed Systems',
  category: 'HLD' as const,
  whyThisRecommendation: 'Provides deep architectural understanding of caching.',
  difficulty: 'Advanced' as const,
  confidence: 'High' as const,
};

describe('Stage 4.4: Frontend Integration & End-to-End Demo Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'getReels').mockResolvedValue(mockReels);
    vi.spyOn(apiClient, 'recordInteraction').mockResolvedValue({
      id: 'mock-int-id',
      userId: 'demo-user',
      reelId: 'reel-java-meme-01',
      interactionType: 'liked',
      timestamp: new Date().toISOString(),
    });
    vi.spyOn(apiClient, 'getRecommendation').mockResolvedValue({
      success: true,
      recommendation: mockRecommendation,
      debug: {
        mode: 'hybrid',
        fallbackUsed: false,
        aiLatencyMs: 120,
      },
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it('1. Loading reels: fetches and renders initial reels from GET /api/reels', async () => {
    render(<App />);

    expect(screen.getByTestId('loading-state')).toBeDefined();

    await waitFor(() => {
      expect(screen.getByText('When you forget a semicolon in Java vs Python')).toBeDefined();
    });

    expect(apiClient.getReels).toHaveBeenCalled();
  });

  it('2. Reel rendering: displays category, difficulty, educational score, and position indicator', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('reel-player')).toBeDefined();
    });

    expect(screen.getByTestId('reel-category').textContent).toBe('Java');
    expect(screen.getByTestId('reel-difficulty').textContent).toBe('Beginner');
    expect(screen.getByTestId('reel-edu-score').textContent).toContain('Edu: 25%');
    expect(screen.getByTestId('reel-indicator').textContent).toContain('Reel 1 of 10');
    expect(screen.getByTestId('btn-view')).toBeDefined();
    expect(screen.getByTestId('btn-like')).toBeDefined();
    expect(screen.getByTestId('btn-skip')).toBeDefined();
    expect(screen.getByTestId('btn-complete')).toBeDefined();
  });

  it('3. View interaction: records viewed interaction and triggers recommendation refresh', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-view')).toBeDefined();
    });

    const viewBtn = screen.getByTestId('btn-view');
    await act(async () => {
      fireEvent.click(viewBtn);
    });

    expect(apiClient.recordInteraction).toHaveBeenCalledWith(
      'demo-user',
      'reel-java-meme-01',
      'viewed'
    );

    expect(apiClient.getRecommendation).toHaveBeenCalledWith(
      'reel-java-meme-01',
      'demo-user'
    );
  });

  it('4. Like interaction: records liked event and updates recommendation', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-like')).toBeDefined();
    });

    const likeBtn = screen.getByTestId('btn-like');
    await act(async () => {
      fireEvent.click(likeBtn);
    });

    expect(apiClient.recordInteraction).toHaveBeenCalledWith(
      'demo-user',
      'reel-java-meme-01',
      'liked'
    );

    await waitFor(() => {
      expect(screen.getByText('Liked')).toBeDefined();
    });

    expect(apiClient.getRecommendation).toHaveBeenCalledWith(
      'reel-java-meme-01',
      'demo-user'
    );
  });

  it('5. Skip interaction: records skipped event and advances reel', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-skip')).toBeDefined();
    });

    const skipBtn = screen.getByTestId('btn-skip');
    await act(async () => {
      fireEvent.click(skipBtn);
    });

    expect(apiClient.recordInteraction).toHaveBeenCalledWith(
      'demo-user',
      'reel-java-meme-01',
      'skipped'
    );

    await waitFor(() => {
      expect(screen.getByText('Inverting a binary tree on a whiteboard under 3 minutes')).toBeDefined();
    });
  });

  it('6. Complete interaction: records completed event and automatically fetches recommendation', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-complete')).toBeDefined();
    });

    const completeBtn = screen.getByTestId('btn-complete');
    await act(async () => {
      fireEvent.click(completeBtn);
    });

    expect(apiClient.recordInteraction).toHaveBeenCalledWith(
      'demo-user',
      'reel-java-meme-01',
      'completed'
    );

    expect(apiClient.getRecommendation).toHaveBeenCalledWith(
      'reel-java-meme-01',
      'demo-user'
    );
  });

  it('7. Duplicate interaction prevention: ignores rapid repeat clicks', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-like')).toBeDefined();
    });

    const likeBtn = screen.getByTestId('btn-like');

    await act(async () => {
      fireEvent.click(likeBtn);
      fireEvent.click(likeBtn);
    });

    const likedCalls = vi.mocked(apiClient.recordInteraction).mock.calls.filter(
      (call) => call[2] === 'liked'
    );
    expect(likedCalls).toHaveLength(1);
  });

  it('8. Displaying recommendation: renders recommendation card with Hybrid AI + Deterministic badge and all 7 reasoning attributes', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-get-recommendation')).toBeDefined();
    });

    const recBtn = screen.getByTestId('btn-get-recommendation');
    await act(async () => {
      fireEvent.click(recBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId('recommendation-card')).toBeDefined();
    });

    expect(screen.getByTestId('rec-mode-badge').textContent).toBe('Hybrid AI + Deterministic');
    expect(screen.getByTestId('rec-title').textContent).toBe(
      'Cache Invalidation Strategies in High-Throughput Distributed Systems'
    );
    expect(screen.getByTestId('rec-category').textContent).toBe('HLD');
    expect(screen.getByTestId('rec-difficulty').textContent).toBe('Advanced');
    expect(screen.getByTestId('rec-interest').textContent).toBe(
      'Software Engineering & System Architecture'
    );
    expect(screen.getByTestId('rec-why').textContent).toBe(
      'Demonstrated engagement with software engineering fundamentals.'
    );
    expect(screen.getByTestId('rec-why-this-rec').textContent).toBe(
      'Provides deep architectural understanding of caching.'
    );
    expect(screen.getByTestId('rec-confidence').textContent).toContain('High Confidence');
  });

  it('9. Fallback notification: displays notice when fallbackUsed is true', async () => {
    vi.spyOn(apiClient, 'getRecommendation').mockResolvedValue({
      success: true,
      recommendation: mockRecommendation,
      debug: {
        mode: 'hybrid',
        fallbackUsed: true,
        fallbackReason: 'OpenAI timeout simulated',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-get-recommendation')).toBeDefined();
    });

    const recBtn = screen.getByTestId('btn-get-recommendation');
    await act(async () => {
      fireEvent.click(recBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId('fallback-banner')).toBeDefined();
      expect(screen.getByTestId('fallback-banner').textContent).toContain(
        'AI unavailable. Using deterministic recommendation.'
      );
    });
  });

  it('10. Backend error handling: displays non-intrusive alert on API failure', async () => {
    vi.spyOn(apiClient, 'getRecommendation').mockRejectedValue(
      new Error('Recommendation network failure')
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-get-recommendation')).toBeDefined();
    });

    const recBtn = screen.getByTestId('btn-get-recommendation');
    await act(async () => {
      fireEvent.click(recBtn);
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined();
      expect(screen.getByText('Recommendation network failure')).toBeDefined();
    });

    // Reel player remains interactive
    expect(screen.getByTestId('reel-player')).toBeDefined();
  });

  it('11. End-to-end user navigation: clicking Watch Recommended Reel loads recommended reel into player', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('btn-complete')).toBeDefined();
    });

    // Complete interaction
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-complete'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('recommendation-card')).toBeDefined();
    });

    // Click watch recommended reel
    const watchBtn = screen.getByTestId('btn-watch-recommended');
    await act(async () => {
      fireEvent.click(watchBtn);
    });

    // Recommended reel is now active in player
    await waitFor(() => {
      expect(
        screen.getByText('Cache Invalidation Strategies in High-Throughput Distributed Systems')
      ).toBeDefined();
    });
  });
});
