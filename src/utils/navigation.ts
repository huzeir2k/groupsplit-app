import { Href, router } from 'expo-router';

/** Go back, or to `fallback` when the page was opened directly by URL */
export function goBackOr(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
