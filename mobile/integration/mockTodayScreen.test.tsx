import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TextInput } from "react-native";
import { QueryClient } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../features/auth";
import { GlucoseProvider, useGlucoseBackend } from "../features/glucose";
import { AppQueryProvider } from "../providers/AppQueryProvider";
import { TodayScreen } from "../features/today/components/TodayScreen";
import { TodayMetrics } from "../features/today/components/TodayMetrics";
import { TodayLogSection } from "../features/today/components/TodayLogSection";
import { DailyCarbohydrateLimitSetting } from "../features/today/components/DailyCarbohydrateLimitSetting";
import { PrimaryButton } from "../components/PrimaryButton";
import { createMockTodayApi } from "../features/today/api/mockTodayApi";

jest.mock("../constants/appConfig",()=>({appConfig:{useMocks:true,apiBaseUrl:"https://must-not-be-contacted.invalid"}}));
jest.mock("expo-router",()=>({useRouter:()=>({push:jest.fn()}),useFocusEffect:(callback:()=>void)=>jest.requireActual("react").useEffect(callback,[callback])}));
jest.mock("react-native-safe-area-context",()=>jest.requireActual("react-native-safe-area-context/jest/mock").default);
jest.mock("../components/icons/AppIcon",()=>({__esModule:true,default:()=>null}));
let renderer:ReactTestRenderer;
let authStatus:string;
function Demo() {
  const auth=useAuth();authStatus=auth.status;
  const remote=useGlucoseBackend(auth.profile?.id,auth.getAccessToken,auth.refreshAccessToken);
  return <GlucoseProvider remote={remote}><TodayScreen/><DailyCarbohydrateLimitSetting/></GlucoseProvider>;
}
afterEach(()=>{act(()=>renderer?.unmount());jest.useRealTimers();jest.restoreAllMocks();});
it("opens the actual no-login mock UI with Today data and editable demo limits",async()=>{
  jest.useFakeTimers();jest.setSystemTime(new Date("2026-11-09T12:00:00Z"));
  await createMockTodayApi().setCarbohydrateLimit("200");
  const network=jest.spyOn(globalThis,"fetch").mockRejectedValue(new Error("Mock mode must not use HTTP"));
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity},mutations:{retry:false,gcTime:Infinity}}});
  await act(async()=>{renderer=create(<AuthProvider><AppQueryProvider client={client}><Demo/></AppQueryProvider></AuthProvider>);await jest.advanceTimersByTimeAsync(100);});
  await act(async()=>{await jest.advanceTimersByTimeAsync(100);});
  expect(authStatus).toBe("authenticated");
  expect(renderer.root.findByType(TodayMetrics).props.summary.widgets.carbohydrate_intake).toMatchObject({totalGrams:"105",dailyUpperLimitGrams:"200",percent:"52.5"});
  expect(renderer.root.findByType(TodayLogSection).props.logs.some((row:{kind:string})=>row.kind==="meal")).toBe(true);
  expect(renderer.root.findByType(TextInput).props.value).toBe("200");
  act(()=>renderer.root.findByType(TextInput).props.onChangeText("150"));
  await act(async()=>{renderer.root.findByType(DailyCarbohydrateLimitSetting).findByType(PrimaryButton).props.onPress();await jest.advanceTimersByTimeAsync(100);});
  expect(renderer.root.findByType(TodayMetrics).props.summary.widgets.carbohydrate_intake).toMatchObject({dailyUpperLimitGrams:"150",percent:"70"});
  expect(network).not.toHaveBeenCalled();
});
