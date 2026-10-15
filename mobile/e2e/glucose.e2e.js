describe("glucose vertical slice", () => {
  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
  });

  it("opens Today and reaches Add glucose", async () => {
    await expect(element(by.text("Good morning, Alex"))).toBeVisible();
    await element(by.label("Add")).tap();
    await expect(element(by.text("Blood glucose"))).toBeVisible();
    await expect(element(by.label("Save glucose measurement"))).toBeVisible();
  });
});
