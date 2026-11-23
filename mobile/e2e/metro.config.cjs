// Expo SDK 58's development env module reads .env files independently of
// EXPO_NO_DOTENV. Keep developer files outside the E2E bundle's module graph.
const base = require("../metro.config.cjs");
const existing = base.resolver.blockList;

module.exports = {
  ...base,
  transformerPath: require.resolve("./transform-worker.cjs"),
  transformer: {
    ...base.transformer,
    e2e_upstreamTransformerPath: base.transformerPath,
  },
  resolver: {
    ...base.resolver,
    blockList: [
      ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
      /(^|[/\\])\.env(?:\.[^/\\]*)?$/,
    ],
  },
};
