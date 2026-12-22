// Which celebration this is, from the name the couple gave it.
//
// A real invitation for a big wedding comes as a set: a turmeric card for the
// haldi, a henna green one for the mehendi, a dark one for the evening. The
// designs that dye each celebration its own colour (`dyes: "ceremony"` in the
// template registry) read it from here. A name nobody has thought of gets the
// couple's own cloth, never a wrong colour.
export type Dye = "haldi" | "mehendi" | "sangeet" | "nikah" | "engagement" | "reception" | "wedding" | "other";

const DYES: [Dye, RegExp][] = [
  ["haldi", /\b(haldi|pithi|manjal|nalangu|mangala? ?snanam|ubtan|gaye? holud|turmeric)/i],
  ["mehendi", /\b(meh[ea]?ndi|mehandi|henna|maruthani|mailanchi)/i],
  ["sangeet", /\b(sangeet|sangeeth|garba|dandiya|cocktail|dance|dj)/i],
  ["nikah", /\b(nik+ah?h?|nikk?ah|walima|valima|rukhsati)/i],
  ["engagement", /\b(engagement|ring|roka|sagai|nischay\w*|nichayath?\w*|tilak|betrothal)/i],
  ["reception", /\b(reception|dinner|after ?party|party|banquet)/i],
  ["wedding", /\b(wedding|marriage|muhurtham?|muhurat|phere|pheras|vows|shaadi|vivah\w*|kalyanam|thirumanam|ceremony|baraat)/i],
];

export function dyeOf(title: string): Dye {
  return DYES.find(([, pattern]) => pattern.test(title))?.[0] ?? "other";
}
