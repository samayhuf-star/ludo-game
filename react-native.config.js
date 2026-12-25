// Ads and Firebase are Android-only (Android is free with ads; iOS keeps its subscription paywall untouched).
// Excluding these native modules from iOS autolinking keeps the iOS binary exactly as before.
// Firebase is additionally excluded on Android when google-services.json is absent so the build/app can never break on it.
const fs = require('fs');
const path = require('path');
const hasFirebase = fs.existsSync(path.join(__dirname, 'google-services.json'));
const androidOnly = { platforms: { ios: null } };
const firebase = { platforms: hasFirebase ? { ios: null } : { ios: null, android: null } };
module.exports = {
  dependencies: {
    'react-native-google-mobile-ads': androidOnly,
    '@react-native-firebase/app': firebase,
    '@react-native-firebase/analytics': firebase,
  },
};
