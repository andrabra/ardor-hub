export function hslToRgb(h: number, s: number, l: number) {
  if (![h, s, l].every(v => Number.isFinite(v) && v >= 0 && v <= 1))
    throw Error("Некорректный цвет Aura");
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(n => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}

function scriptColor(doc: Document) {
  const queue = doc.querySelectorAll("root > effectProvider > queue > effect");
  const effects = [...doc.querySelectorAll("root > effectList > effect")];
  if (doc.querySelector("root > app")?.textContent?.trim() !== "AuraSync" || !queue.length)
    throw Error("Нет активного эффекта Aura Sync");
  let rgb: number[] | undefined;
  for (const entry of queue) {
    const key = entry.getAttribute("key");
    const matches = effects.filter(e => e.getAttribute("key") === key);
    if (!key || !/^StaticSingleEff\d*$/.test(key) || matches.length !== 1)
      throw Error("Выбери статический эффект Aura Sync");
    const c = matches[0].querySelector(":scope > initColor");
    const channel = (name: string) => {
      const raw = c?.querySelector(name)?.textContent?.trim();
      return raw ? Number(raw) : NaN;
    };
    const next = hslToRgb(channel("hue"), channel("saturation"), channel("lightness"));
    if (rgb && rgb.some((v, i) => v !== next[i]))
      throw Error("У устройств Aura разные цвета");
    rgb = next;
  }
  if (!rgb) throw Error("Нет цвета Aura");
  return rgb;
}

export function auraProfile(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("Ошибка чтения XML Aura");
  if (doc.querySelector("root > header")?.textContent?.trim() === "AURA_3.0")
    return { rgb: scriptColor(doc), source: "LastScript.xml" };
  const group = doc.querySelector('device[key="Group"]');
  const mode = group?.querySelector('scene[key="S0"] > mode');
  if (
    doc.querySelector("header")?.textContent !== "ASUS_AURA" ||
    group?.querySelector("isenabled")?.textContent !== "1" ||
    mode?.getAttribute("key") !== "100"
  )
    throw Error("Выбери статический цвет группы в Aura Sync");
  const colors = new Set(
    [...mode.querySelectorAll("led > color")].map((e) => e.textContent?.trim()),
  );
  const raw = [...colors][0];
  if (colors.size !== 1 || !raw || !/^\d+$/.test(raw) || Number(raw) > 0xffffff)
    throw Error("Не удалось выделить единый цвет Aura");
  const n = Number(raw);
  return { rgb: [n & 255, (n >> 8) & 255, (n >> 16) & 255], source: "LastProfile.xml" };
}
