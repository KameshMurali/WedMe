import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { dyeOf } from "../src/lib/ceremony";
import { contrastBetween } from "../src/lib/color";
import { templateRegistry } from "../src/lib/template-registry";

const css = readFileSync(path.join(__dirname, "../src/app/wedding-site.css"), "utf8");

test.describe("the colour each celebration is printed in", () => {
  for (const [title, dye] of [
    ["Haldi", "haldi"],
    ["Pithi & Mandap Mahurat", "haldi"],
    ["Mehendi", "mehendi"],
    ["Mehndi Night", "mehendi"],
    ["Sangeet", "sangeet"],
    ["Cocktail Evening", "sangeet"],
    ["Nikah", "nikah"],
    ["Nikkah Ceremony", "nikah"],
    ["Engagement", "engagement"],
    ["Wedding Reception", "reception"],
    ["Reception", "reception"],
    ["Wedding Ceremony", "wedding"],
    ["Muhurtham", "wedding"],
    ["Church blessing", "other"],
    ["Morning tea", "other"],
    // Not a ring, a dance or a party: words are matched whole.
    ["Spring brunch", "other"],
    ["", "other"],
  ] as const) {
    test(`"${title}" is ${dye}`, () => expect(dyeOf(title)).toBe(dye));
  }

  for (const dye of ["haldi", "mehendi", "sangeet", "nikah", "engagement", "reception"]) {
    test(`${dye}: every word can be read on its card`, () => {
      const block = new RegExp(`data-dye="${dye}"\\] \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
      const token = (name: string) => new RegExp(`${name}: (#[0-9a-f]{6})`).exec(block)?.[1] ?? "";
      for (const ink of ["--text", "--muted", "--primary-text"]) {
        expect(contrastBetween(token(ink), token("--background")), `${ink} on ${dye}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastBetween(token("--accent-line"), token("--background")), "thread").toBeGreaterThanOrEqual(3);
      expect(contrastBetween(token("--primary-ink"), token("--primary")), "button").toBeGreaterThanOrEqual(4.5);
    });
  }
});

test("every design's woven border is drawn", () => {
  for (const { key, body } of templateRegistry) {
    expect(css, `${key} asks for "${body.border}"`).toContain(`.ws[data-border="${body.border}"] {\n  --zari: url(`);
  }
});

test("a doorway layout always has a doorway", () => {
  for (const { key, hero, body } of templateRegistry) {
    if (body.festivities === "arcade") expect(hero.shape, key).toBeTruthy();
  }
});
