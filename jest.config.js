/**
 * Two test projects:
 * - app: unit and component tests (tests/unit, tests/components). Fast, no server. `npm test`
 * - api: talks to a real Memos server (tests/api), see tests/README.md. `npm run test:api`
 */
const transformIgnorePatterns = [
  "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|standard-navigation|lucide-react-native|marked|@tanstack/.*)",
];
const moduleNameMapper = {
  "^@/(.*)$": "<rootDir>/src/$1",
  // Its "react-native" export is an .mjs file the Expo preset doesn't transform; use the CommonJS build.
  "^lucide-react-native$": "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
};

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: "app",
      preset: "jest-expo",
      testMatch: ["<rootDir>/tests/unit/**/*.test.ts?(x)", "<rootDir>/tests/components/**/*.test.ts?(x)"],
      setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
      transformIgnorePatterns,
      moduleNameMapper,
    },
    {
      displayName: "api",
      // Plain Node with its real fetch: the jest-expo preset mocks fetch, which these tests need.
      testEnvironment: "node",
      transform: { "\\.[jt]sx?$": ["babel-jest", { presets: ["babel-preset-expo"] }] },
      testMatch: ["<rootDir>/tests/api/**/*.test.ts"],
      transformIgnorePatterns,
      moduleNameMapper,
      testTimeout: 20000,
    },
  ],
};
