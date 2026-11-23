import { notifyManager, timeoutManager } from "@tanstack/react-query";
import { act } from "react";

// React Query's public test hook synchronizes notifications with React's renderer.
notifyManager.setNotifyFunction(callback => {
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  try { act(callback); }
  finally { environment.IS_REACT_ACT_ENVIRONMENT = previous; }
});

// Keep real QueryClient behavior while owning its native timer resources in each test.
const cancellations = new Map<ReturnType<typeof setTimeout>, () => void>();
timeoutManager.setTimeoutProvider({
  setTimeout(callback, delay) {
    const cancel = clearTimeout;
    const id = setTimeout(() => { cancellations.delete(id); callback(); }, delay);
    cancellations.set(id, () => cancel(id));
    return id;
  },
  clearTimeout(id) { if (id) { cancellations.get(id)?.(); cancellations.delete(id); } },
  setInterval(callback, delay) {
    const cancel = clearInterval;
    const id = setInterval(callback, delay);
    cancellations.set(id, () => cancel(id));
    return id;
  },
  clearInterval(id) { if (id) { cancellations.get(id)?.(); cancellations.delete(id); } }
});

export function clearQueryTimers() {
  cancellations.forEach(cancel => cancel());
  cancellations.clear();
}
