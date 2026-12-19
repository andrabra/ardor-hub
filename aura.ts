export function auraColor(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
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
  return [n & 255, (n >> 8) & 255, (n >> 16) & 255];
}
