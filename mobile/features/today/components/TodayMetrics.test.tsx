import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { TodayMetrics } from "./TodayMetrics";
import { DashboardMetricTile } from "./DashboardMetricTile";
import { todaySummary } from "../__fixtures__/today";
let renderer:ReactTestRenderer;
afterEach(()=>act(()=>renderer?.unmount()));
it("supports stable widget ordering without requiring a selection UI",()=>{
  act(()=>{renderer=create(<TodayMetrics summary={todaySummary} widgetIds={["carbohydrate_intake","readings_in_range"]}/>);});
  const tiles=renderer.root.findAllByType(DashboardMetricTile);
  expect(tiles.map(tile=>tile.props.label)).toEqual(["Carb intake","Readings in range"]);
  expect(tiles[0].props.value).toBe("60");
  expect(tiles[0].props.progress).toBe(0.3);
});
it("keeps unknown totals and partial lower bounds distinct from zero",()=>{
  const summary=structuredClone(todaySummary);
  summary.widgets.carbohydrate_intake={...summary.widgets.carbohydrate_intake,totalGrams:null,knownGrams:"30",completeness:"partial",percent:null,missingMealCount:1};
  act(()=>{renderer=create(<TodayMetrics summary={summary}/>);});
  let tile=renderer.root.findAllByType(DashboardMetricTile).find(tile=>tile.props.label==="Carb intake")!;
  expect(tile.props.value).toBe("≥ 30");expect(tile.props.progress).toBeNull();
  expect(tile.props.caption).toContain("200");expect(tile.props.caption).toContain("unknown carbs");
  act(()=>{renderer.update(<TodayMetrics/>);});
  tile=renderer.root.findAllByType(DashboardMetricTile).find(tile=>tile.props.label==="Carb intake")!;
  expect(tile.props.value).toBe("—");
});
