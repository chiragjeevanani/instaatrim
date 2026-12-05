// Config plugin: sign local release builds with an upload keystore kept OUTSIDE the repo.
// Gradle reads these properties (put them in %USERPROFILE%\.gradle\gradle.properties, never in the project):
//   DRIMSTYLE_UPLOAD_STORE_FILE, DRIMSTYLE_UPLOAD_STORE_PASSWORD, DRIMSTYLE_UPLOAD_KEY_ALIAS, DRIMSTYLE_UPLOAD_KEY_PASSWORD
// If they are missing, the release build falls back to the debug keystore (Expo's default).
// EAS cloud builds are unaffected (EAS injects its own signing).
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// drimstyle-release-signing';

const RELEASE_CONFIG = `
        ${MARKER}
        release {
            if (project.hasProperty('DRIMSTYLE_UPLOAD_STORE_FILE')) {
                storeFile file(DRIMSTYLE_UPLOAD_STORE_FILE)
                storePassword DRIMSTYLE_UPLOAD_STORE_PASSWORD
                keyAlias DRIMSTYLE_UPLOAD_KEY_ALIAS
                keyPassword DRIMSTYLE_UPLOAD_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;

    // 1) add a `release` signing config next to the generated `debug` one
    src = src.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_CONFIG}`);

    // 2) inside buildTypes.release, use it when the properties exist
    src = src.replace(
      /(release\s*\{[^{}]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('DRIMSTYLE_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
