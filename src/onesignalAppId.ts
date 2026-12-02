import appConfig from '../app.json';

// Public OneSignal App ID (not a secret). Same value as eas.json and app.json extra.
const APP_ID = /^[0-9a-f-]{36}$/i;

export function isOneSignalAppId(id: unknown): id is string {
  return typeof id === 'string' && id !== 'PENDING' && APP_ID.test(id);
}

/** First valid id wins. "PENDING" and anything that is not a UUID are ignored. */
export function resolveOneSignalAppId(...candidates: Array<string | undefined>): string | null {
  for (const id of candidates) {
    if (isOneSignalAppId(id)) return id;
  }
  return null;
}

/** app.json extra.oneSignalAppId, bundled so startup works without the EAS env var. */
export function bundledOneSignalAppId(): string | undefined {
  const id = appConfig.expo.extra?.oneSignalAppId;
  return typeof id === 'string' ? id : undefined;
}
