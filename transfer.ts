import { hex } from "./hid.ts";
// Only change the RGB triplet of a user-verified static mode.
// Never use this for animation. This is a persistent write.
export const STATIC_MODE = 0x02;
export function plan(
  block: Uint8Array,
  confirmed: string,
  rgb: number[],
  includeId: boolean,
) {
  if (
    block.length !== 7 ||
    block[0] !== STATIC_MODE ||
    block.reduce((s, n) => s + n, 0) % 256 !== 85 ||
    !/^[0-9a-f]{6}$/i.test(confirmed) ||
    confirmed.toUpperCase() !== hex(block.slice(1, 4)).replaceAll(" ", "")
  )
    throw Error("Сначала проверь постоянный режим 02 и введи его текущий HEX");
  if (
    rgb.length !== 3 ||
    rgb.some((x) => !Number.isInteger(x) || x < 0 || x > 255)
  )
    throw Error("Некорректный RGB");
  if (rgb.every((x, i) => block[i + 1] === x))
    throw Error("Цвет уже совпадает");
  const next = block.slice();
  next.set(rgb, 1);
  next[6] = next.slice(0, 6).reduce((s, n) => s - n, 85);
  const payload = new Uint8Array(16);
  payload.set([7, 0, 0, 160, 7, ...next]);
  payload[15] = payload.reduce((s, n) => s - n, 85 - (includeId ? 8 : 0));
  return { payload, next };
}
