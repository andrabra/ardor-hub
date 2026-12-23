import { hex } from "./hid.ts";
export const STATIC_MODE = 0x02;
export const OFF = 0x04;
export const modes = new Map([
  [STATIC_MODE, "Стабильная"], [1, "Дыхание"], [0, "Поток"],
  [3, "Неон"], [5, "Бег"], [7, "Цветное дыхание"], [OFF, "Выкл."],
]);
export const hasColor = (mode: number) => mode === STATIC_MODE || mode === 1;
export const hasSpeed = (mode: number) => modes.has(mode) && mode !== STATIC_MODE && mode !== OFF;
export function limits(mode: number) {
  return mode === 0
    ? { fast: 1, slow: 10, dim: 72, bright: 252 }
    : { fast: 40, slow: 255, dim: 45, bright: 255 };
}
export type Lighting = {
  mode: number;
  speed: number;
  brightness: number;
  rgb: number[];
};
const within = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;

export function validProfile(b: Uint8Array) {
  const [mode, , , , speed, brightness] = b;
  const { fast, slow, dim, bright } = limits(mode);
  return b.length === 7 && modes.has(mode) &&
    b.reduce((sum, n) => sum + n, 0) % 256 === 85 &&
    (!hasSpeed(mode) || within(speed, fast, slow)) &&
    (mode === OFF || within(brightness, dim, bright));
}

export function confirmation(b: Uint8Array) {
  return hex(hasColor(b[0]) ? b.slice(1, 4) : b.slice(0, 1)).replaceAll(" ", "");
}

// Build one persistent change. Preserve fields with no control in the target mode.
export function planProfile(
  block: Uint8Array, confirmed: string, settings: Lighting, includeId = true,
) {
  if (!validProfile(block) || confirmed.toUpperCase() !== confirmation(block))
    throw Error("Проверь текущий профиль и код подтверждения");
  const { mode, speed, brightness, rgb } = settings;
  if (!modes.has(mode)) throw Error("Неизвестный режим подсветки");
  const { fast, slow, dim, bright } = limits(mode);
  const next = block.slice();
  next[0] = mode;
  if (hasColor(mode)) {
    if (rgb.length !== 3 || ![0, 1, 2].every(i => within(rgb[i], 0, 255)))
      throw Error("Некорректный RGB");
    next.set(rgb, 1);
  }
  if (hasSpeed(mode)) {
    if (!within(speed, fast, slow)) throw Error("Недопустимая скорость");
    next[4] = speed;
  }
  if (mode !== OFF) {
    if (!within(brightness, dim, bright)) throw Error("Недопустимая яркость");
    next[5] = brightness;
  }
  if (next.every((v, i) => v === block[i])) throw Error("Настройки уже совпадают");
  next[6] = next.slice(0, 6).reduce((s, n) => s - n, 85);
  const payload = new Uint8Array(16);
  payload.set([7, 0, 0, 160, 7, ...next]);
  payload[15] = payload.reduce((s, n) => s - n, 85 - (includeId ? 8 : 0));
  return { payload, next };
}

// Keep the color-only operation restricted to steady mode.
export function plan(
  block: Uint8Array,
  confirmed: string,
  rgb: number[],
  includeId: boolean,
) {
  if (block[0] !== STATIC_MODE)
    throw Error("Сначала проверь постоянный режим 02 и введи его текущий HEX");
  return planProfile(block, confirmed, {
    mode: STATIC_MODE, rgb, speed: block[4], brightness: block[5],
  }, includeId);
}
