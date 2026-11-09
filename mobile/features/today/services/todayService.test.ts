import { createTodayApi, TodayApiError } from "../api/todayApi";
import { createTodayBackendLease, createTodayService } from "./todayService";
import { todayDto, todaySummary } from "../__fixtures__/today";
const filters = {timeZone:"Europe/Helsinki",lowMgDl:90,highMgDl:126};
const reply = (body:unknown,status=200) => ({ok:status>=200&&status<300,status,json:async()=>body}) as Response;

it("requests full-day totals in the device zone and validates/maps both log kinds", async () => {
  const fetchImpl=jest.fn(async()=>reply(todayDto));
  const api=createTodayApi({baseUrl:"http://localhost:8000",getAccessToken:async()=>"owner",fetchImpl});
  expect(await createTodayService(api).getSummary(filters)).toEqual(todaySummary);
  const [url, options] = fetchImpl.mock.calls[0] as unknown as [string,RequestInit];
  expect(new URL(url).searchParams.get("timezone")).toBe("Europe/Helsinki");
  expect(new URL(url).searchParams.get("glucose_low_mg_dl")).toBe("90");
  expect(options.headers).toMatchObject({Authorization:"Bearer owner"});
});
it("refreshes only once for a rejected token", async () => {
  const fetchImpl=jest.fn().mockResolvedValueOnce(reply({},401)).mockResolvedValue(reply(todayDto));
  const refreshAccessToken=jest.fn(async()=>"renewed");
  await createTodayApi({baseUrl:"http://localhost",getAccessToken:async()=>"old",refreshAccessToken,fetchImpl}).getSummary(filters);
  expect(refreshAccessToken).toHaveBeenCalledTimes(1);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});
it("does not retry a network failure or an uncertain preference write", async () => {
  const fetchImpl=jest.fn(async()=>{throw new TypeError("network unavailable");});
  const api=createTodayApi({baseUrl:"http://localhost",getAccessToken:async()=>"owner",fetchImpl});
  await expect(api.setCarbohydrateLimit("150")).rejects.toMatchObject({kind:"network"});
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
it("rejects malformed responses without including source data in an error", async () => {
  const api=createTodayApi({baseUrl:"http://localhost",getAccessToken:async()=>"owner",fetchImpl:async()=>reply({private_note:"do not leak"})});
  await expect(api.getSummary(filters)).rejects.toEqual(new TodayApiError("invalid_response"));
});
it("an old account request cannot refresh with a newer account's credentials", async () => {
  let complete!:(r:Response)=>void;
  const fetchImpl=jest.fn(()=>new Promise<Response>(resolve=>{complete=resolve;}));
  const refreshAccessToken=jest.fn(async()=>"new-account-token");
  const lease=createTodayBackendLease({baseUrl:"http://localhost",getAccessToken:async()=>"old",refreshAccessToken,fetchImpl});
  lease.activate();
  const pending=lease.service.getSummary(filters);
  while(!complete) await Promise.resolve();
  lease.deactivate();complete(reply({},401));
  await expect(pending).rejects.toMatchObject({kind:"authentication"});
  expect(refreshAccessToken).not.toHaveBeenCalled();
});
