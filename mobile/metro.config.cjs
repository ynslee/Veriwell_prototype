/* global __dirname */

const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = getSentryExpoConfig(__dirname);

// Generated artifacts can contain full checkouts with their own node_modules.
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existingBlockList)
    ? existingBlockList
    : existingBlockList
      ? [existingBlockList]
      : []),
  /(^|[/\\])artifacts(?:[/\\]|$)/,
  // Native outputs are also generated inside dependencies after a local build.
  /(^|[/\\])android[/\\](?:[^/\\]+[/\\])?(?:build|\.gradle|\.cxx)(?:[/\\]|$)/,
  /(^|[/\\])ios[/\\](?:build|Pods)(?:[/\\]|$)/,
];

config.transformer.babelTransformerPath =
  require.resolve("react-native-svg-transformer/expo");
config.resolver.assetExts = config.resolver.assetExts.filter(
  (extension) => extension !== "svg"
);
config.resolver.sourceExts.push("svg");

module.exports = withNativeWind(config, { input: "./global.css" });
