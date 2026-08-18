/**
 * Centralized frontend configuration.
 */

export const CONFIG = {
  DEFAULT_USER_ID: 'demo-user',
  VIEW_THRESHOLD_MS: 2000,
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api',
} as const;
