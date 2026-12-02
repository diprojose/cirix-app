import { describe, expect, it } from "vitest";
import { dominantColors, parseColor } from "@/components/card-design/color-tools";

describe("reading a typed colour", () => {
  it("accepts the forms owners paste", () => {
    expect(parseColor("#1C5AAE")).toBe("#1c5aae");
    expect(parseColor("1c5aae")).toBe("#1c5aae");
    expect(parseColor(" #15a ")).toBe("#1155aa");
    expect(parseColor("rgb(28, 90, 174)")).toBe("#1c5aae");
    expect(parseColor("rgba(28,90,174,0.5)")).toBe("#1c5aae");
  });

  it("refuses anything that is not a colour", () => {
    for (const value of ["", "#12345", "#gggggg", "blue", "rgb(300, 0, 0)", "#1c5aae; background:red"]) {
      expect(parseColor(value)).toBeNull();
    }
  });
});

const pixel = (r: number, g: number, b: number, a = 255) => [r, g, b, a];
const repeat = (count: number, value: number[]) => Array.from({ length: count }, () => value).flat();

describe("colours of a logo", () => {
  it("returns the brand colours, most common first", () => {
    const pixels = [...repeat(30, pixel(200, 30, 40)), ...repeat(60, pixel(20, 80, 170)), ...repeat(20, pixel(250, 250, 250))];
    expect(dominantColors(pixels)).toEqual(["#1450aa", "#c81e28"]);
  });

  it("skips transparency, white and black backgrounds and stray specks", () => {
    const pixels = [
      ...repeat(100, pixel(20, 80, 170)),
      ...repeat(500, pixel(10, 200, 10, 0)),
      ...repeat(300, pixel(5, 5, 5)),
      ...repeat(1, pixel(240, 200, 0)),
    ];
    expect(dominantColors(pixels)).toEqual(["#1450aa"]);
  });

  it("returns nothing for a picture without colour", () => {
    expect(dominantColors(repeat(10, pixel(255, 255, 255)))).toEqual([]);
  });
});
