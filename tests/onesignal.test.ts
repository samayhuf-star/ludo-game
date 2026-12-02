import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import eas from '../eas.json';
import app from '../app.json';
import { bundledOneSignalAppId, isOneSignalAppId, resolveOneSignalAppId } from '../src/onesignalAppId';

const ID = 'db0fc030-4cd3-4045-8269-492a6d1c2e3f';

test('eas build profiles publish the public OneSignal app id', () => {
  for (const profile of ['development', 'preview', 'production'] as const) {
    assert.equal(eas.build[profile].env.EXPO_PUBLIC_ONESIGNAL_APP_ID, ID);
    assert.equal(isOneSignalAppId(eas.build[profile].env.EXPO_PUBLIC_ONESIGNAL_APP_ID), true);
  }
});

test('app.json extra is the startup fallback and the OneSignal plugin stays configured', () => {
  assert.equal(app.expo.extra.oneSignalAppId, ID);
  assert.equal(bundledOneSignalAppId(), ID);
  const [pluginName, pluginProps] = app.expo.plugins[0];
  assert.equal(pluginName, 'onesignal-expo-plugin');
  assert.equal(typeof pluginProps === 'object' ? pluginProps.mode : undefined, 'production');
  assert.deepEqual(app.expo.ios.infoPlist.UIBackgroundModes, ['remote-notification']);
});

test('startup resolves the env id, then the config fallback, and still initializes OneSignal', () => {
  assert.equal(resolveOneSignalAppId(ID, 'not-an-id'), ID);
  assert.equal(resolveOneSignalAppId('PENDING', undefined, ID), ID);
  assert.equal(resolveOneSignalAppId(undefined, undefined, bundledOneSignalAppId()), ID);
  assert.equal(resolveOneSignalAppId('PENDING', 'nope'), null);
  assert.equal(resolveOneSignalAppId('', undefined), null);

  const push = readFileSync(new URL('../src/push.ts', import.meta.url), 'utf8');
  const entry = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(push, /require\('react-native-onesignal'\)/);
  assert.match(push, /OneSignal\.initialize\(id\)/);
  assert.match(entry, /initPush\(\)/);
});
