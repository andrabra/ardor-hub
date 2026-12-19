// Protocol hypothesis from https://github.com/VitaminDB/ardor-mouse#protocol
// WebHID carries the report ID separately. Only one fixed read is supported.
type Report = {
  reportId: number;
  items: { reportSize: number; reportCount: number }[];
};
type Collection = {
  usagePage: number;
  outputReports?: Report[];
  featureReports: Report[];
  inputReports: Report[];
  children: Collection[];
};
type Input = { reportId: number; data: DataView };
export interface Device {
  vendorId: number;
  productId: number;
  opened: boolean;
  collections: Collection[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendFeatureReport(id: number, data: Uint8Array): Promise<void>;
  addEventListener(type: "inputreport", fn: (e: Input) => void): void;
  removeEventListener(type: "inputreport", fn: (e: Input) => void): void;
}
export const filters = [0xfa7b, 0xfa7c].map((productId) => ({
  vendorId: 0x25a7,
  productId,
}));
export const hex = (a: ArrayLike<number>) =>
  Array.from(a, (n) => n.toString(16).padStart(2, "0"))
    .join(" ")
    .toUpperCase();
const bits = (r: Report) =>
  r.items.reduce((s, i) => s + i.reportSize * i.reportCount, 0);
function flatten(c: Collection): Collection[] {
  return [c, ...c.children.flatMap(flatten)];
}
export function inspect(d: Device, log: (s: string) => void) {
  if (
    !filters.some(
      (f) => f.vendorId === d.vendorId && f.productId === d.productId,
    )
  )
    return false;
  const vendor = d.collections
    .filter((c) => c.usagePage >= 0xff00)
    .flatMap(flatten);
  const show = (rs: Report[]) =>
    rs.map((r) => hex([r.reportId]) + " (" + bits(r) / 8 + " Б)").join(", ") ||
    "—";
  for (const c of vendor)
    log(
      "UP " +
        c.usagePage.toString(16) +
        " · Feature " +
        show(c.featureReports) +
        " · Input " +
        show(c.inputReports),
    );
  return (
    vendor.some((c) =>
      c.featureReports.some((r) => r.reportId === 8 && bits(r) === 128),
    ) &&
    vendor.some((c) =>
      c.inputReports.some((r) => r.reportId === 9 && bits(r) >= 128),
    )
  );
}
export function request(includeId = true) {
  const payload = new Uint8Array(16);
  payload.set([0x08, 0, 0, 0xa0, 7]);
  payload[15] = payload.reduce((s, b) => s - b, 0x55 - (includeId ? 8 : 0));
  return payload;
}
export function decode(a: Uint8Array) {
  if (a.length < 16 || a[0] !== 8 || a[2] !== 0 || a[3] !== 0xa0) return;
  if (a[1] !== 0)
    throw Error(
      "Контроллер вернул статус 0x" +
        hex([a[1]]) +
        ". Подвигай мышкой и повтори.",
    );
  if (a[4] !== 7) throw Error("Неожиданная длина данных");
  const block = a.slice(5, 12);
  if ((block.reduce((s, b) => s + b, 0) & 255) !== 0x55)
    throw Error("Не совпала контрольная сумма блока RGB");
  return block;
}
export async function readLight(
  d: Device,
  log: (s: string) => void,
  includeId: boolean,
) {
  if (!inspect(d, () => {}) || !d.opened)
    throw Error("Нет подходящего интерфейса");
  const payload = request(includeId);
  return new Promise<Uint8Array>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      d.removeEventListener("inputreport", onInput);
    };
    const fail = (e: unknown) => {
      cleanup();
      reject(e);
    };
    function onInput(e: Input) {
      if (e.reportId !== 9) return;
      const a = new Uint8Array(
        e.data.buffer,
        e.data.byteOffset,
        e.data.byteLength,
      );
      log("RX 09 " + hex(a));
      try {
        const result = decode(a);
        if (result) {
          cleanup();
          resolve(result);
        }
      } catch (e) {
        fail(e);
      }
    }
    const timer = setTimeout(
      () =>
        fail(
          Error("Нет ответа за 3 с. Разбуди мышь, закрой ПО ARDOR и повтори."),
        ),
      3000,
    );
    d.addEventListener("inputreport", onInput);
    log("TX 08 " + hex(payload));
    try {
      d.sendFeatureReport(8, payload).catch(fail);
    } catch (e) {
      fail(e);
    }
  });
}
