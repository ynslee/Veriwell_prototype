import {
  getDefaultScheduleDoses,
  getInitialTodayMedicationDoses,
  getMedicationById,
  getMedicationSearchItems,
  getMedications,
  getTodayDosesForMedication
} from "./medicationService";

describe("medication service", () => {
  it("exposes the established medication catalog", () => {
    const medications = getMedications();

    expect(medications.map(({ id }) => id)).toEqual(["metformin", "insulin"]);
    expect(getMedicationById("metformin")).toMatchObject({
      id: "metformin",
      name: "Metformin 500mg",
      type: "pill"
    });
    expect(getMedicationById("missing")).toBeUndefined();
    expect(getMedicationById()).toBeUndefined();
  });

  it("provides the configured schedule and search entries", () => {
    expect(getDefaultScheduleDoses()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "morning", time: "08:00" }),
      expect.objectContaining({ id: "evening", time: "19:00" })
    ]));

    expect(getMedicationSearchItems()).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "metformin-manual", source: "manual" }),
      expect.objectContaining({ id: "amlodipine", source: "listed" })
    ]));
  });

  it("returns today doses and filters them by medication", () => {
    const doses = getInitialTodayMedicationDoses();

    expect(doses).toHaveLength(3);
    expect(doses.filter(({ status }) => status === "taken")).toHaveLength(2);
    expect(getTodayDosesForMedication("metformin")).toHaveLength(2);
    expect(getTodayDosesForMedication("insulin")).toHaveLength(1);
    expect(getTodayDosesForMedication("missing")).toEqual([]);
  });
});
