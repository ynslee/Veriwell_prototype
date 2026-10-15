
const { getDefaultConfig } = require("expo/metro-config");

// Start with Expo's normal configuration.
const config = getDefaultConfig(__dirname);

// Tell Metro how to transform SVG files.
config.transformer.babelTransformerPath =
  require.resolve("react-native-svg-transformer/expo");

// SVGs should be treated as code, not image assets.
config.resolver.assetExts =
  config.resolver.assetExts.filter(
    (extension) => extension !== "svg"
  );

// Add SVG to the file types Metro processes as code.
config.resolver.sourceExts.push("svg");

module.exports = config;
