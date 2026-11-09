import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TextInput, Text } from "react-native";
import { PrimaryButton } from "../../../components/PrimaryButton";
import { DailyCarbohydrateLimitSetting } from "./DailyCarbohydrateLimitSetting";

let mockLimit: string | null = "150";
const mockSave = jest.fn(async (value: string | null) => { mockLimit=value; return {dailyCarbohydrateLimitGrams:value}; });
jest.mock("../hooks/useTodayPreferences",()=>({ useTodayPreferences:()=>({enabled:true,query:{data:{dailyCarbohydrateLimitGrams:mockLimit},isPending:false,error:null},update:{mutateAsync:mockSave,isPending:false,error:null,reset:jest.fn()}}) }));
let renderer: ReactTestRenderer;
beforeEach(()=>{mockLimit="150";mockSave.mockClear();});
afterEach(()=>act(()=>renderer?.unmount()));
it("edits and saves a user-entered daily limit without inventing a default",async()=>{
  act(()=>{renderer=create(<DailyCarbohydrateLimitSetting/>);});
  expect(renderer.root.findByType(TextInput).props.value).toBe("150");
  act(()=>renderer.root.findByType(TextInput).props.onChangeText("250,5"));
  await act(async()=>{renderer.root.findByType(PrimaryButton).props.onPress();});
  expect(mockSave).toHaveBeenCalledWith("250.5");
  expect(renderer.root.findByType(TextInput).props.value).toBe("250.5");
});
it("rejects zero locally and allows clearing an existing limit",async()=>{
  act(()=>{renderer=create(<DailyCarbohydrateLimitSetting/>);});
  act(()=>renderer.root.findByType(TextInput).props.onChangeText("0"));
  await act(async()=>{renderer.root.findByType(PrimaryButton).props.onPress();});
  expect(mockSave).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(Text).some(node=>String(node.props.children).includes("positive number"))).toBe(true);
  act(()=>renderer.root.findByType(TextInput).props.onChangeText(""));
  await act(async()=>{renderer.root.findByType(PrimaryButton).props.onPress();});
  expect(mockSave).toHaveBeenCalledWith(null);
});
