/** Runs before every test in the `app` project (unit and component tests). */

// Safe-area insets come from native code; use the library's own Jest mock (zero insets).
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
