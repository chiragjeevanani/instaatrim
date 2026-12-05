// Config plugin for LOCAL Windows builds only (prebuild run on win32; EAS/Linux is untouched).
// Windows' 260-char path limit (long paths off, CMake 3.22's ninja has no long-path support) breaks the
// C++ build: object paths like .cxx/.../react-native-gesture-handler/shared/shadowNodes/... exceed it.
//  - CMAKE_OBJECT_PATH_MAX=240 makes CMake replace too-long object sub-paths with a short hash. It must be
//    larger than the longest object *directory* (~144 chars for gesture-handler), or CMake gives up hashing.
//  - cmake version 3.31.6 (ninja 1.12.1) + Windows LongPathsEnabled=1 lets the long paths work.
//  - buildStagingDirectory moves CMake's work dir from android/app/.cxx to <project>/.c (shorter).
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// drimstyle-short-cmake-paths';

module.exports = function withWindowsShortCmakePaths(config) {
  if (process.platform !== 'win32') return config;
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;

    src = src.replace(
      /defaultConfig\s*\{/,
      (m) => `${m}
        ${MARKER}
        externalNativeBuild {
            cmake {
                arguments "-DCMAKE_OBJECT_PATH_MAX=240"
            }
        }`
    );
    src = src.replace(
      /\nandroid\s*\{/,
      (m) => `${m}
    externalNativeBuild {
        cmake {
            // CMake 3.31's bundled ninja (1.12) is long-path aware; 3.22's (1.10) is not.
            version "3.31.6"
            buildStagingDirectory "\${rootDir}/../.c"
        }
    }`
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
