import { useEffect } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useMealBackend, type MealBackend } from "./useMeals";

it("prevents an old account's backend from using new account credentials", async () => {
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>()
    .mockResolvedValue({ ok: true, status: 200, json: async () => ({ items: [], next_cursor: null }) } as Response);
  const getAccessToken = jest.fn(async () => "token-from-current-session");
  const options = { baseUrl: "https://api.veriwell.test", fetchImpl, getAccessToken };
  let latest: MealBackend | undefined;
  function Probe({ accountId }: { accountId: string }) {
    const backend = useMealBackend(accountId, options);
    useEffect(() => { latest = backend; }, [backend]);
    return null;
  }
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(<Probe accountId="first" />); });
  const first = latest!;
  await act(async () => { renderer.update(<Probe accountId="second" />); });
  const second = latest!;
  await expect(first.service.listMeals()).rejects.toMatchObject({ kind: "authentication" });
  expect(fetchImpl).not.toHaveBeenCalled();
  await expect(second.service.listMeals()).resolves.toEqual({ items: [], nextCursor: null });
  await act(async () => { renderer.unmount(); });
  await expect(second.service.listMeals()).rejects.toMatchObject({ kind: "authentication" });
  expect(getAccessToken).toHaveBeenCalledTimes(1);
});
