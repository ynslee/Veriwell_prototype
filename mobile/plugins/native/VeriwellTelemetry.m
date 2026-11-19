#import <React/RCTBridgeModule.h>
#import <Sentry/Sentry.h>

static void scrubFrames(SentryStacktrace *stack) {
  for (SentryFrame *frame in stack.frames) {
    frame.vars = nil; frame.contextLine = nil; frame.preContext = nil; frame.postContext = nil;
  }
}

@interface VeriwellTelemetry : NSObject <RCTBridgeModule>
@end

@implementation VeriwellTelemetry
RCT_EXPORT_MODULE();
+ (BOOL)requiresMainQueueSetup { return NO; }

RCT_REMAP_METHOD(start, start:(NSDictionary *)config
                 resolver:(RCTPromiseResolveBlock)resolve
                 rejecter:(RCTPromiseRejectBlock)reject) {
  @try {
    NSURL *url = [NSURL URLWithString:config[@"dsn"]];
    if (![url.scheme isEqualToString:@"https"] || ![url.host hasSuffix:@".ingest.de.sentry.io"]) {
      resolve(@NO); return;
    }
    [SentrySDK startWithConfigureOptions:^(SentryOptions *options) {
      options.dsn = config[@"dsn"]; options.environment = config[@"environment"];
      options.releaseName = config[@"release"]; options.dist = config[@"dist"];
      options.debug = NO; options.sendDefaultPii = NO; options.maxBreadcrumbs = 0;
      options.enableAutoSessionTracking = NO; options.enableAutoPerformanceTracing = NO;
      options.enableAutoBreadcrumbTracking = NO; options.enableNetworkTracking = NO;
      options.attachScreenshot = NO; options.attachViewHierarchy = NO;
      options.cacheDirectoryPath = [NSTemporaryDirectory() stringByAppendingPathComponent:@"veriwell-sentry"];
      options.beforeBreadcrumb = ^SentryBreadcrumb *(SentryBreadcrumb *breadcrumb) { return nil; };
      options.beforeSend = ^SentryEvent *(SentryEvent *event) {
        event.message = nil; event.error = nil; event.request = nil; event.extra = nil;
        event.breadcrumbs = @[]; event.context = @{}; event.serverName = nil; event.transaction = nil;
        event.tags = @{@"veriwell.runtime": config[@"runtime"]};
        SentryUser *user = [[SentryUser alloc] init]; user.ipAddress = @"0.0.0.0"; event.user = user;
        for (SentryException *exception in event.exceptions) {
          exception.value = @"[redacted]"; exception.mechanism = nil; scrubFrames(exception.stacktrace);
        }
        for (SentryThread *thread in event.threads) { thread.name = nil; scrubFrames(thread.stacktrace); }
        scrubFrames(event.stacktrace);
        return event;
      };
    }];
    resolve(@YES);
  } @catch (NSException *exception) { resolve(@NO); }
}

RCT_REMAP_METHOD(disable, disableWithResolver:(RCTPromiseResolveBlock)resolve
                 rejecter:(RCTPromiseRejectBlock)reject) {
  [SentrySDK close];
  [[NSFileManager defaultManager] removeItemAtPath:[NSTemporaryDirectory() stringByAppendingPathComponent:@"veriwell-sentry"] error:nil];
  resolve(nil);
}
@end
