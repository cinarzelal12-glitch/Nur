/**
 * Platforma göre dallanan kod için ayrı iOS ve Android test koşuları.
 *   npm run test:platforms
 */
const common = {
  testTimeout: 120000,
  setupFiles: ['./jest.setup.ts'],
  testMatch: ['<rootDir>/__platform__/**/*.test.ts?(x)'],
};
module.exports = {
  workerIdleMemoryLimit: '1MB',
  testTimeout: 120000,
  projects: [
    { ...common, displayName: 'ios', preset: 'jest-expo/ios' },
    { ...common, displayName: 'android', preset: 'jest-expo/android' },
  ],
};
