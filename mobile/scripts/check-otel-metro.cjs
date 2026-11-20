/* global __dirname */
// Bundle the real entry through the real Metro config; inspect actual platform resolution.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Metro = require("metro");
const { loadConfig } = require("metro-config");
const root = path.resolve(__dirname, "..");
const flatten = map => map.sources || (map.sections || []).flatMap(section => flatten(section.map));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "veriwell-metro-"));
  try {
    const config = await loadConfig({ cwd: root, config: path.join(root, "metro.config.cjs") });
    config.maxWorkers = 2; config.resolver.useWatchman = false; config.cacheStores = [];
    for (const platform of ["android", "ios"]) {
      const out = path.join(dir, platform + ".js");
      await Metro.runBuild(config, { entry: path.join(root, "entry.ts"), platform, dev: false, minify: false, out, sourceMap: true });
      const sources = flatten(JSON.parse(fs.readFileSync(out.replace(/\.js$/, ".map"), "utf8")));
      const otel = sources.filter(source => source.includes("opentelemetry"));
      if (otel.some(source => source.includes("/platform/node/"))) throw new Error("Metro selected Node OTel modules");
      for (const name of ["sdk-trace", "core", "exporter-trace-otlp-http"]) {
        if (!otel.some(source => source.includes("/" + name + "/") && source.includes("/platform/browser/"))) throw new Error("Missing browser build for " + name);
      }
      console.log(`PASS ${platform}: real app bundle uses browser OTel modules (${otel.length} source modules)`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
