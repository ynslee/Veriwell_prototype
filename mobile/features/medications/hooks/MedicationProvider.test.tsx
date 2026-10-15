import { act, create } from "react-test-renderer";

import { MedicationProvider, useMedication } from "./MedicationProvider";

describe("MedicationProvider", () => {
  it("marks an individual dose as taken", () => {
    let medicationState: ReturnType<typeof useMedication> | undefined;
    let renderer: ReturnType<typeof create> | undefined;

    function Probe() {
      medicationState = useMedication();
      return null;
    }

    act(() => {
      renderer = create(
        <MedicationProvider>
          <Probe />
        </MedicationProvider>
      );
    });

    expect(medicationState?.todayDoses.find(({ id }) => id === "metformin-evening")?.status).toBe("scheduled");

    act(() => {
      medicationState?.markDoseTaken("metformin-evening");
    });

    expect(medicationState?.todayDoses.find(({ id }) => id === "metformin-evening")?.status).toBe("taken");
    act(() => {
      renderer?.unmount();
    });
  });

  it("marks only the next incomplete dose for a medication as taken", () => {
    let medicationState: ReturnType<typeof useMedication> | undefined;
    let renderer: ReturnType<typeof create> | undefined;

    function Probe() {
      medicationState = useMedication();
      return null;
    }

    act(() => {
      renderer = create(
        <MedicationProvider>
          <Probe />
        </MedicationProvider>
      );
    });

    act(() => {
      medicationState?.markMedicationTaken("metformin");
    });

    expect(medicationState?.todayDoses.filter(({ medicationId, status }) => medicationId === "metformin" && status === "taken")).toHaveLength(2);
    expect(medicationState?.todayDoses.find(({ id }) => id === "insulin-morning")?.status).toBe("taken");
    act(() => {
      renderer?.unmount();
    });
  });

  it("does not change state when there is no incomplete dose", () => {
    let medicationState: ReturnType<typeof useMedication> | undefined;
    let renderer: ReturnType<typeof create> | undefined;

    function Probe() {
      medicationState = useMedication();
      return null;
    }

    act(() => {
      renderer = create(
        <MedicationProvider>
          <Probe />
        </MedicationProvider>
      );
    });

    const before = medicationState?.todayDoses;
    act(() => {
      medicationState?.markMedicationTaken("insulin");
    });

    expect(medicationState?.todayDoses).toEqual(before);
    act(() => {
      renderer?.unmount();
    });
  });
});
