import { assert, describe, expect, it } from "vitest";
import {
  constructorPointsData,
  constructorStandingsData,
  driverPointsData,
  driverStandingsData,
} from "../f1";

const lineageOrder = (entries: { name: string }[], successor: string) => {
  const names = entries.map(({ name }) => name);
  const start = names.indexOf(successor);
  return names.slice(start);
};

describe("constants | f1", () => {
  it("keeps points and standings the same length for every driver", () => {
    driverPointsData.forEach(({ name, data }) => {
      const standings = driverStandingsData.find(
        (entry) => entry.name === name,
      )?.data;

      assert(data.length === standings?.length, `${name}`);
    });
  });

  it("keeps points and standings the same length for every constructor", () => {
    constructorPointsData.forEach(({ name, data }) => {
      const standings = constructorStandingsData.find(
        (entry) => entry.name === name,
      )?.data;

      assert(data.length === standings?.length, `${name}`);
    });
  });

  it.each([
    { chart: "points", entries: constructorPointsData },
    { chart: "standings", entries: constructorStandingsData },
  ])(
    "stacks constructor name lineages with the current team underneath ($chart)",
    ({ entries }) => {
      expect(lineageOrder(entries, "Audi").slice(0, 4)).toEqual([
        "Audi",
        "Kick Sauber",
        "Alfa Romeo",
        "Sauber",
      ]);
      expect(lineageOrder(entries, "Aston Martin").slice(0, 3)).toEqual([
        "Aston Martin",
        "Racing Point",
        "Force India",
      ]);
      expect(lineageOrder(entries, "Racing Bulls").slice(0, 3)).toEqual([
        "Racing Bulls",
        "AlphaTauri",
        "Toro Rosso",
      ]);
      expect(lineageOrder(entries, "Alpine").slice(0, 2)).toEqual([
        "Alpine",
        "Renault",
      ]);
    },
  );
});
