const ARPABET_TO_IPA: Record<string, string> = {
  AA: "ɑ",
  AE: "æ",
  AH: "ʌ",
  AO: "ɔ",
  AW: "aʊ",
  AY: "aɪ",
  B: "b",
  CH: "tʃ",
  D: "d",
  DH: "ð",
  EH: "ɛ",
  ER: "ɝ",
  EY: "eɪ",
  F: "f",
  G: "ɡ",
  HH: "h",
  IH: "ɪ",
  IY: "i",
  JH: "dʒ",
  K: "k",
  L: "l",
  M: "m",
  N: "n",
  NG: "ŋ",
  OW: "oʊ",
  OY: "ɔɪ",
  P: "p",
  R: "ɹ",
  S: "s",
  SH: "ʃ",
  T: "t",
  TH: "θ",
  UH: "ʊ",
  UW: "u",
  V: "v",
  W: "w",
  Y: "j",
  Z: "z",
  ZH: "ʒ",
};

export function arpabetToIpa(pronunciation: string): string {
  const tokens = pronunciation.split(/\s+/).filter((token) => !token.startsWith("#"));
  let result = "";
  let stressed = false;

  for (const token of tokens) {
    const stress = token.match(/([012])$/)?.[1];
    const symbol = stress ? token.slice(0, -1) : token;
    let phone = ARPABET_TO_IPA[symbol];
    if (!phone) continue;

    if (symbol === "AH" && stress === "0") phone = "ə";
    if (symbol === "ER" && stress === "0") phone = "ɚ";
    if (stress === "1") {
      phone = `ˈ${phone}`;
      stressed = true;
    } else if (stress === "2") {
      phone = `ˌ${phone}`;
    }
    result += phone;
  }

  return stressed || result ? result : "";
}
