import { filters, hex, inspect, readLight, type Device } from "./hid.ts";
import { planProfile, type Lighting } from "./transfer.ts";
export const devices = [
  {
    id: "immortality",
    name: "Immortality Pro Wireless",
    brand: "ARDOR GAMING",
    filters,
    kind: "mouse",
  },
  {
    id: "phantom",
    name: "Phantom PRO V2",
    brand: "ARDOR GAMING",
    filters: [0xf52d, 0xf52e].map((productId) => ({
      vendorId: 0x3554,
      productId,
    })),
    kind: "mouse",
  },
  {
    id: "blade",
    name: "Blade PRO",
    brand: "ZET GAMING",
    filters: [],
    kind: "keyboard",
  },
];
export type Model = (typeof devices)[number];
type Invoke = <T>(name: string, params?: Record<string, unknown>) => Promise<T>;
export const invoke = (
  window as Window & { __TAURI__?: { core: { invoke: Invoke } } }
).__TAURI__?.core.invoke;
type Hid = {
  requestDevice(o: { filters: typeof filters }): Promise<Device[]>;
  addEventListener(t: "disconnect", cb: (e: { device: Device }) => void): void;
  removeEventListener(
    t: "disconnect",
    cb: (e: { device: Device }) => void,
  ): void;
};
export const hid = (navigator as Navigator & { hid?: Hid }).hid;
export type Log = (s: string) => void;
export type Link = {
  pid: number;
  device?: Device;
  read: () => Promise<Uint8Array>;
  write: (
    before: Uint8Array,
    check: string,
    settings: Lighting,
  ) => Promise<Uint8Array>;
};
export const word = (v: number) =>
  v.toString(16).padStart(4, "0").toUpperCase();
export async function connect(log: Log): Promise<Link> {
  const native = invoke;
  if (native) {
    const pid = await native<number>("receiver");
    return {
      pid,
      read: async () => new Uint8Array(await native<number[]>("read_rgb")),
      write: async (before, check, settings) => {
        const { next } = planProfile(before, check, settings);
        return new Uint8Array(
          await native<number[]>("write_profile", {
            expected: Array.from(before),
            next: Array.from(next),
          }),
        );
      },
    };
  }
  if (!hid) throw Error("Открой приложение в Chrome или Edge на компьютере");
  const list = await hid.requestDevice({ filters: [filters[1]] });
  const valid = list.filter((d) => d.productId === 0xfa7c && inspect(d, log));
  if (valid.length !== 1)
    throw Error("Выбери один приёмник 25A7:FA7C с Feature 08 и Input 09");
  const device = valid[0];
  if (!device.opened) await device.open();
  const read = () => readLight(device, log, true);
  return {
    pid: device.productId,
    device,
    read,
    write: async (before, check, settings) => {
      const { payload } = planProfile(before, check, settings);
      if (hex(await read()) !== hex(before))
        throw Error("Профиль изменился. Повтори чтение.");
      await device.sendFeatureReport(8, payload);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return read();
    },
  };
}
export async function diagnose(model: Model) {
  if (invoke) {
    const rows = await invoke<number[][]>("inventory");
    return rows
      .filter(
        ([v, p]) =>
          !model.filters.length ||
          model.filters.some((f) => f.vendorId === v && f.productId === p),
      )
      .map(
        ([v, p, page, usage]) =>
          word(v) + ":" + word(p) + "  UP " + word(page) + " / " + word(usage),
      )
      .join("\n");
  }
  if (!hid) throw Error("WebHID недоступен. Используй Chrome или Edge.");
  const list = await hid.requestDevice({ filters: model.filters });
  return list
    .map((d) => {
      const lines = [word(d.vendorId) + ":" + word(d.productId)];
      for (const c of d.collections.filter((c) => c.usagePage >= 0xff00)) {
        lines.push("UP " + word(c.usagePage));
        for (const kind of [
          "inputReports",
          "outputReports",
          "featureReports",
        ] as const) {
          for (const r of c[kind] ?? [])
            lines.push(
              kind +
                " " +
                hex([r.reportId]) +
                " · " +
                r.items.reduce((s, i) => s + i.reportCount * i.reportSize, 0) +
                " bit",
            );
        }
      }
      return lines.join("\n");
    })
    .join("\n");
}
