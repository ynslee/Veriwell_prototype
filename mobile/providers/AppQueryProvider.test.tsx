import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { AppQueryProvider, createAppQueryClient } from "./AppQueryProvider";

it("clears account data and cancels outstanding reads when the account provider unmounts", async () => {
  const client = createAppQueryClient();
  client.setQueryData(["glucose", "user-a", "history"], { synthetic: true });
  let aborted = false;
  const request = client.fetchQuery({
    queryKey: ["glucose", "user-a", "pending"],
    gcTime: Infinity,
    queryFn: ({ signal }) => new Promise(() => { signal.addEventListener("abort", () => { aborted = true; }); })
  }).catch(() => undefined);
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<AppQueryProvider client={client}>{null}</AppQueryProvider>); });
  await act(async () => renderer.unmount());
  await request;
  expect(aborted).toBe(true);
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  expect(client.getMutationCache().getAll()).toHaveLength(0);
  const otherAccount = createAppQueryClient();
  expect(otherAccount.getQueryData(["glucose", "user-a", "history"])).toBeUndefined();
  otherAccount.clear();
});

it("never automatically retries or pauses writes for later replay", () => {
  const client = createAppQueryClient();
  expect(client.getDefaultOptions().mutations).toMatchObject({ retry: false, networkMode: "always" });
  client.clear();
});
