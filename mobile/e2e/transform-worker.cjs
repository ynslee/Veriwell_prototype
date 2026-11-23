const path = require("node:path");
const { Buffer } = require("node:buffer");

// Compose the production transform worker, adding only a diagnostic bootstrap
// import before the real entry. Application modules and network calls are real.
exports.transform = (config, projectRoot, filename, data, options) => {
  const upstream = require(config.e2e_upstreamTransformerPath);
  const isEntry = path.resolve(projectRoot, filename) === path.join(projectRoot, "entry.ts");
  const source = isEntry
    ? Buffer.concat([Buffer.from('import "./e2e/bootstrap.cjs";\n'), data])
    : data;
  return upstream.transform(config, projectRoot, filename, source, options);
};
