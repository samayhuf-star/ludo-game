// Wraps app.json. Android-only native config (AdMob, Firebase, versionCode, AD_ID); iOS config is unchanged.
const fs = require('fs');
const path = require('path');
const base = require('./app.json').expo;

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~5531021980';
const ANDROID_VERSION_CODE = 9;
const ANDROID_VERSION = '1.1.0';
const GOOGLE_SERVICES = './google-services.json';

module.exports = () => {
  const iosBuild = process.env.EAS_BUILD_PLATFORM === 'ios';
  if (iosBuild) return { ...base };
  const hasFirebase = fs.existsSync(path.join(__dirname, GOOGLE_SERVICES));
  const config = { ...base, version: ANDROID_VERSION };
  config.plugins = [
    ...(base.plugins || []),
    ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
    // Firebase config plugins need google-services.json; without it the Gradle google-services plugin would fail the build.
    ...(hasFirebase ? ['@react-native-firebase/app'] : []),
  ];
  config.android = {
    ...base.android,
    versionCode: ANDROID_VERSION_CODE,
    permissions: [...(base.android.permissions || []), 'com.google.android.gms.permission.AD_ID'],
    ...(hasFirebase ? { googleServicesFile: GOOGLE_SERVICES } : {}),
  };
  return config;
};
