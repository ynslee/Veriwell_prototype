import { readFileSync } from "node:fs";
import path from "node:path";
import { responseSchemas, validateResponse, type ResponseKind } from "../../test-utils/network/contracts";
import { responseFixtures } from "../../test-utils/network/fixtures";

it("accepts real Django responses and MSW fixtures through the same production response validators", () => {
  const source = process.env.MOBILE_CONTRACT_RESPONSES ?? path.resolve(__dirname, "../../artifacts/contracts/responses.json");
  const actual = JSON.parse(readFileSync(source, "utf8")) as Record<ResponseKind, unknown>;
  expect(Object.keys(actual).sort()).toEqual(Object.keys(responseSchemas).sort());
  for (const kind of Object.keys(responseSchemas) as ResponseKind[]) {
    expect(() => validateResponse(kind, actual[kind])).not.toThrow();
    expect(() => validateResponse(kind, responseFixtures[kind])).not.toThrow();
  }
});
