/* global __dirname */
const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod, withMainApplication, withXcodeProject, IOSConfig } = require("expo/config-plugins");

module.exports = function withTelemetryPrivacy(config) {
  config = withDangerousMod(config, ["android", async mod => {
    const target = path.join(mod.modRequest.platformProjectRoot, "app/src/main/java/com/veriwell/telemetry");
    fs.mkdirSync(target, { recursive: true });
    fs.copyFileSync(path.join(__dirname, "native/VeriwellTelemetry.java"), path.join(target, "VeriwellTelemetry.java"));
    return mod;
  }]);
  config = withMainApplication(config, mod => {
    const marker = "// veriwell telemetry bridge";
    let source = mod.modResults.contents;
    if (!source.includes(marker)) {
      const anchor = "PackageList(this).packages.apply {";
      if (!source.includes(anchor)) throw new Error("Telemetry plugin: unsupported MainApplication template");
      source = source.replace(anchor, `${anchor}\n          ${marker}\n          add(object : com.facebook.react.ReactPackage {\n            override fun createNativeModules(context: com.facebook.react.bridge.ReactApplicationContext): List<com.facebook.react.bridge.NativeModule> = listOf(com.veriwell.telemetry.VeriwellTelemetry(context))\n            override fun createViewManagers(context: com.facebook.react.bridge.ReactApplicationContext): List<com.facebook.react.uimanager.ViewManager<*, *>> = emptyList()\n          })`);
    }
    mod.modResults.contents = source;
    return mod;
  });
  return withXcodeProject(config, mod => {
    const projectName = mod.modRequest.projectName;
    if (!projectName) throw new Error("Telemetry plugin: missing iOS project name");
    const relative = `${projectName}/VeriwellTelemetry.m`;
    fs.copyFileSync(path.join(__dirname, "native/VeriwellTelemetry.m"), path.join(mod.modRequest.platformProjectRoot, relative));
    if (!mod.modResults.hasFile(relative)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: relative, groupName: projectName, project: mod.modResults });
    }
    return mod;
  });
};
