import { UserInteraction } from '@tech-recommender/shared';
import { INTERACTION_WEIGHTS, RECENCY_CONFIG } from './config.js';

/**
 * Calculates deterministic engagement weight for a user interaction.
 *
 * Formula:
 * 1. Base Weight (W_base):
 *    viewed = 0.25, completed = 0.65, liked = 1.0, skipped = -0.5
 *
 * 2. Recency Multiplier (R):
 *    If valid distinct timestamps are available:
 *      age_hours = (max_timestamp - timestamp) / 3,600,000
 *      R = max(0.5, exp(-ln(2) * age_hours / half_life_hours))
 *    If timestamps are uniform / simulated:
 *      R = 0.5 + 0.5 * ((index + 1) / total_interactions)
 *
 * 3. Final Engagement Weight (E):
 *    E = W_base * R
 */
export function calculateEngagementWeight(
  interaction: UserInteraction,
  index: number,
  allInteractions: UserInteraction[]
): number {
  const baseWeight = INTERACTION_WEIGHTS[interaction.interactionType];

  // Determine timestamp in milliseconds
  const getMs = (t: string | number): number => {
    return typeof t === 'number' ? t : new Date(t).getTime();
  };

  const currentMs = getMs(interaction.timestamp);
  const allTimestamps = allInteractions.map((i) => getMs(i.timestamp));
  const maxMs = Math.max(...allTimestamps);
  const minMs = Math.min(...allTimestamps);

  let recencyMultiplier = 1.0;

  if (maxMs > minMs && !isNaN(currentMs)) {
    const ageHours = Math.max(0, (maxMs - currentMs) / (1000 * 60 * 60));
    const decay = Math.exp((-Math.LN2 * ageHours) / RECENCY_CONFIG.halfLifeHours);
    recencyMultiplier = Math.max(RECENCY_CONFIG.minRecencyWeight, Math.min(1.0, decay));
  } else {
    // Sequence-based recency fallback for identical/synthetic timestamps
    const positionFraction = (index + 1) / Math.max(1, allInteractions.length);
    recencyMultiplier = 0.5 + 0.5 * positionFraction;
  }

  return baseWeight * recencyMultiplier;
}
