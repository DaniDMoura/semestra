import userEvent from '@testing-library/user-event';

/**
 * Shared zero-delay userEvent helper for real-boundary integration tests so
 * multi-step form typing stays deterministic under parallel Vitest workers.
 */
export function createTestUser() {
  return userEvent.setup({ delay: null });
}
