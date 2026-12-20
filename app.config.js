// Wraps app.json. Adds the AdMob native config for Android builds only; iOS config is unchanged.
const base = require('./app.json').expo;

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~5531021980';
const ANDROID_VERSION_CODE = 9;

module.exports = () => {
  const iosBuild = process.env.EAS_BUILD_PLATFORM === 'ios';
  const config = { ...base };
  if (!iosBuild) {
    config.plugins = [
      ...(base.plugins || []),
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
    ];
    config.android = { ...base.android, versionCode: ANDROID_VERSION_CODE };
  }
  return config;
};
