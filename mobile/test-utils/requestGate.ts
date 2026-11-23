/** Synchronize an HTTP response with observable loading UI, without a timed delay. */
export function requestGate() {
  let release!: () => void;
  const response = new Promise<void>(resolve => { release = resolve; });
  return { response, release };
}
