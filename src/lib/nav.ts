import { router } from "expo-router";

/** Go back, or home when the screen was opened directly (deep link, web reload). */
export const goBack = (): void => (router.canGoBack() ? router.back() : router.replace("/"));
