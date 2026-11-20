package com.veriwell.telemetry;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import io.sentry.Sentry;
import io.sentry.SentryEvent;
import io.sentry.android.core.SentryAndroid;
import io.sentry.protocol.SentryException;
import io.sentry.protocol.SentryStackFrame;
import io.sentry.protocol.SentryThread;
import io.sentry.protocol.User;
import java.io.File;
import java.net.URI;
import java.util.Collections;
import java.util.List;

/** Optional legacy bridge module supported by RN's New Architecture interop. */
public final class VeriwellTelemetry extends ReactContextBaseJavaModule {
  public VeriwellTelemetry(ReactApplicationContext context) { super(context); }
  @Override public String getName() { return "VeriwellTelemetry"; }

  private static void scrubFrames(List<SentryStackFrame> frames) {
    if (frames == null) return;
    for (SentryStackFrame frame : frames) {
      frame.setVars(null); frame.setContextLine(null);
      frame.setPreContext(null); frame.setPostContext(null); frame.setAbsPath(null);
    }
  }

  private static SentryEvent scrub(SentryEvent event, String runtime) {
    event.setMessage(null); event.setRequest(null); event.setExtras(null);
    event.setBreadcrumbs(Collections.emptyList()); event.getContexts().clear();
    event.setServerName(null); event.setTransaction(null);
    event.setTags(Collections.singletonMap("veriwell.runtime", runtime));
    User user = new User(); user.setIpAddress("0.0.0.0"); event.setUser(user);
    if (event.getExceptions() != null) for (SentryException exception : event.getExceptions()) {
      exception.setValue("[redacted]");
      exception.setMechanism(null);
      if (exception.getStacktrace() != null) scrubFrames(exception.getStacktrace().getFrames());
    }
    if (event.getThreads() != null) for (SentryThread thread : event.getThreads()) {
      thread.setName(null);
      if (thread.getStacktrace() != null) scrubFrames(thread.getStacktrace().getFrames());
    }
    return event;
  }

  @ReactMethod public void start(ReadableMap config, Promise promise) {
    try {
      String dsn = config.getString("dsn");
      URI uri = new URI(dsn);
      if (!"https".equals(uri.getScheme()) || !uri.getHost().endsWith(".ingest.de.sentry.io")) {
        promise.resolve(false); return;
      }
      final String runtime = config.getString("runtime");
      SentryAndroid.init(getReactApplicationContext(), options -> {
        options.setDsn(dsn); options.setEnvironment(config.getString("environment"));
        options.setRelease(config.getString("release")); options.setDist(config.getString("dist"));
        options.setDebug(false); options.setSendDefaultPii(false); options.setMaxBreadcrumbs(0);
        options.setEnableAutoSessionTracking(false); options.setTracesSampleRate(null);
        options.setEnableActivityLifecycleBreadcrumbs(false);
        options.setEnableAppLifecycleBreadcrumbs(false); options.setEnableSystemEventBreadcrumbs(false);
        options.setEnableNetworkEventBreadcrumbs(false); options.setEnableAppComponentBreadcrumbs(false);
        options.setAttachScreenshot(false); options.setAttachViewHierarchy(false);
        // NDK minidumps may contain application memory. Java native crashes remain enabled.
        options.setEnableNdk(false); options.setAnrEnabled(false);
        options.setCacheDirPath(new File(getReactApplicationContext().getCacheDir(), "veriwell-sentry").getAbsolutePath());
        options.setBeforeBreadcrumb((breadcrumb, hint) -> null);
        options.setBeforeSend((event, hint) -> scrub(event, runtime));
      });
      promise.resolve(true);
    } catch (Throwable error) { promise.resolve(false); }
  }

  @ReactMethod public void disable(Promise promise) {
    try {
      Sentry.close();
      delete(new File(getReactApplicationContext().getCacheDir(), "veriwell-sentry"));
      promise.resolve(null);
    } catch (Throwable error) { promise.resolve(null); }
  }

  private static void delete(File file) {
    File[] children = file.listFiles();
    if (children != null) for (File child : children) delete(child);
    file.delete();
  }
}
