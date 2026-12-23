import test from "node:test";
import assert from "node:assert/strict";
import { hslToRgb } from "./aura.ts";

test("Aura 3 normalized HSL channels use RGB order and rounded values", () => {
  assert.deepEqual(hslToRgb(0.833333, 1, 0.5), [255, 0, 255]);
  assert.deepEqual(hslToRgb(0, 1, 0.5), [255, 0, 0]);
  assert.deepEqual(hslToRgb(1 / 3, 1, 0.5), [0, 255, 0]);
  assert.deepEqual(hslToRgb(2 / 3, 1, 0.5), [0, 0, 255]);
  assert.deepEqual(hslToRgb(0.25, 0, 0.5), [128, 128, 128]);
  assert.throws(() => hslToRgb(NaN, 1, 0.5));
  assert.throws(() => hslToRgb(0, 1.5, 0.5));
});
import { decode, readLight, request, hex, inspect } from "./hid.ts";
const sample = Uint8Array.of(
  8,
  0,
  0,
  160,
  7,
  1,
  255,
  0,
  255,
  7,
  9,
  70,
  0,
  0,
  0,
  0,
);
test("Only a 7 byte read at A0", () => {
  for (const id of [true, false]) {
    const data = request(id);
    assert.deepEqual([...data.slice(0, 5)], [8, 0, 0, 160, 7]);
    assert.equal(data.reduce((s, x) => s + x, id ? 8 : 0) % 256, 85);
  }
});
test("Reject incorrect address, status and corrupted LED data", () => {
  assert.equal(decode(sample.with(3, 161)), undefined);
  assert.throws(() => decode(sample.with(1, 1)));
  assert.throws(() => decode(sample.with(6, 0)));
});
test("Mock WebHID exchange, ignore unrelated report and remove listener", async () => {
  const report = (reportId) => ({
    reportId,
    items: [{ reportSize: 8, reportCount: 16 }],
  });
  let handler;
  const d = {
    vendorId: 0x25a7,
    productId: 0xfa7c,
    opened: true,
    collections: [
      {
        usagePage: 0xff01,
        children: [],
        inputReports: [report(9)],
        featureReports: [report(8)],
      },
    ],
    addEventListener(_, fn) {
      handler = fn;
    },
    removeEventListener() {
      handler = null;
    },
    async sendFeatureReport(id, payload) {
      assert.equal(id, 8);
      assert.deepEqual(payload, request());
      for (const reportId of [1, 9])
        handler({ reportId, data: new DataView(sample.buffer) });
    },
  };
  assert.equal(
    inspect({ ...d, productId: 0 }, () => {}),
    false,
  );
  assert.equal(hex(await readLight(d, () => {}, true)), "01 FF 00 FF 07 09 46");
  assert.equal(handler, null);
});
import { confirmation, plan, planProfile, validProfile } from "./transfer.ts";

for (const [label, bytes, expected] of [
  ["00FF00", "02 00 FF 00 96 96 28", "02 FF 00 00 96 96 28"],
  ["0000FF", "02 00 00 FF FF 96 BF", "02 FF 00 00 FF 96 BF"],
]) {
  test("Immortality Pro " + label + " to red", () => {
    const data = Uint8Array.from(bytes.split(" "), (x) => parseInt(x, 16));
    const report = sample.slice();
    report.set(data, 5);
    const { payload, next } = plan(decode(report), label, [255, 0, 0], true);
    assert.equal(hex(next), expected);
    assert.equal(hex(payload.slice(5, 12)), expected);
    assert.equal(payload.reduce((a, b) => a + b, 8) % 256, 85);
    assert.equal(hex(data), bytes);
    assert.throws(() => plan(data, "FFFFFF", [255, 0, 0], true));
    assert.throws(() => plan(data, label, [...data.slice(1, 4)], true));
    assert.throws(() => plan(data.with(6, 0), label, [255, 0, 0], true));
  });
}
test("Reject valid mode 01", () =>
  assert.throws(() => plan(decode(sample), "FF00FF", [255, 0, 0], true)));

test("Read red breathing from the receiver and reject static recoloring", () => {
  // WebHID delivers report ID 09 separately.
  const frame = Uint8Array.from(Buffer.from("080000a00701ff000096ffc000000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "01 FF 00 00 96 FF C0");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
  const fastest = decode(Uint8Array.from(Buffer.from("080000a00701ff000028ff2e00000048", "hex")));
  assert.equal(hex(fastest), "01 FF 00 00 28 FF 2E");
  assert.throws(() => plan(fastest, "FF0000", [0, 255, 0], true), /режим 02/);
  const slowest = decode(Uint8Array.from(Buffer.from("080000a00701ff0000ffff5700000048", "hex")));
  assert.equal(hex(slowest), "01 FF 00 00 FF FF 57");
  assert.throws(() => plan(slowest, "FF0000", [0, 255, 0], true), /режим 02/);
  const dimmest = decode(Uint8Array.from(Buffer.from("080000a00701ff0000ff2d2900000048", "hex")));
  assert.equal(hex(dimmest), "01 FF 00 00 FF 2D 29");
  assert.throws(() => plan(dimmest, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Read Flow at speed and brightness extremes and reject static recoloring", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00700ff00000a480400000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "00 FF 00 00 0A 48 04");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
  const fast = decode(Uint8Array.from(Buffer.from("080000a00700ff000001480d00000048", "hex")));
  assert.equal(hex(fast), "00 FF 00 00 01 48 0D");
  assert.throws(() => plan(fast, "FF0000", [0, 255, 0], true), /режим 02/);
  const bright = decode(Uint8Array.from(Buffer.from("080000a00700ff000001fc5900000048", "hex")));
  assert.equal(hex(bright), "00 FF 00 00 01 FC 59");
  assert.throws(() => plan(bright, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Read Neon at speed and brightness extremes and reject static recoloring", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00703ff000028ff2c00000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "03 FF 00 00 28 FF 2C");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
  const slow = decode(Uint8Array.from(Buffer.from("080000a00703ff0000ffff5500000048", "hex")));
  assert.equal(hex(slow), "03 FF 00 00 FF FF 55");
  assert.throws(() => plan(slow, "FF0000", [0, 255, 0], true), /режим 02/);
  const dim = decode(Uint8Array.from(Buffer.from("080000a00703ff0000ff2d2700000048", "hex")));
  assert.equal(hex(dim), "03 FF 00 00 FF 2D 27");
  assert.throws(() => plan(dim, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Read Running at speed and brightness extremes and reject static recoloring", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00705ff0000ff2d2500000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "05 FF 00 00 FF 2D 25");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
  const fast = decode(Uint8Array.from(Buffer.from("080000a00705ff0000282dfc00000048", "hex")));
  assert.equal(hex(fast), "05 FF 00 00 28 2D FC");
  assert.throws(() => plan(fast, "FF0000", [0, 255, 0], true), /режим 02/);
  const bright = decode(Uint8Array.from(Buffer.from("080000a00705ff000028ff2a00000048", "hex")));
  assert.equal(hex(bright), "05 FF 00 00 28 FF 2A");
  assert.throws(() => plan(bright, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Read color breathing at speed and brightness extremes and reject static recoloring", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00707ff000028ff2800000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "07 FF 00 00 28 FF 28");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
  const slow = decode(Uint8Array.from(Buffer.from("080000a00707ff0000ffff5100000048", "hex")));
  assert.equal(hex(slow), "07 FF 00 00 FF FF 51");
  assert.throws(() => plan(slow, "FF0000", [0, 255, 0], true), /режим 02/);
  const dim = decode(Uint8Array.from(Buffer.from("080000a00707ff0000ff2d2300000048", "hex")));
  assert.equal(hex(dim), "07 FF 00 00 FF 2D 23");
  assert.throws(() => plan(dim, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Read Off with retained RGB and reject static recoloring", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00704ff0000ff2d2600000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "04 FF 00 00 FF 2D 26");
  assert.throws(() => plan(block, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Physical lighting switch reports Off while retaining steady red parameters", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00702ff000096962800000048", "hex"));
  const on = decode(frame);
  const off = decode(Uint8Array.from(Buffer.from("080000a00704ff000096962600000048", "hex")));
  assert.equal(hex(on), "02 FF 00 00 96 96 28");
  assert.equal(hex(off), "04 FF 00 00 96 96 26");
  assert.deepEqual(off.slice(1, 6), on.slice(1, 6));
  assert.throws(() => plan(off, "FF0000", [0, 255, 0], true), /режим 02/);
});

test("Preserve steady mode parameters when recoloring at brightness level 1", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00702ff0000ff2d2800000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "02 FF 00 00 FF 2D 28");
  const { next } = plan(block, "FF0000", [0, 255, 0], true);
  assert.equal(hex(next), "02 00 FF 00 FF 2D 28");
});

const captured = [
  "00 FF 00 00 01 FC 59", "01 FF 00 00 28 FF 2E",
  "02 FF 00 00 FF FF 56", "03 FF 00 00 28 FF 2C",
  "04 FF 00 00 96 96 26", "05 FF 00 00 28 FF 2A",
  "07 FF 00 00 28 FF 28",
].map(s => Uint8Array.from(Buffer.from(s.replaceAll(" ", ""), "hex")));
const desired = { mode: 1, speed: 40, brightness: 255, rgb: [0, 0, 255] };

test("Plan one A0 write for each directed transition between the seven modes", () => {
  for (const before of captured) {
    for (const target of captured) {
      if (before === target) continue;
      const mode = target[0];
      const settings = { ...desired, mode, speed: target[4], brightness: target[5] };
      const { payload, next } = planProfile(before, confirmation(before), settings);
      assert.equal(validProfile(next), true);
      assert.equal(next[0], mode);
      assert.deepEqual([...next.slice(1, 4)], [1, 2].includes(mode) ? desired.rgb : [255, 0, 0]);
      assert.equal(next[4], [2, 4].includes(mode) ? before[4] : target[4]);
      assert.equal(next[5], mode === 4 ? before[5] : target[5]);
      assert.deepEqual([...payload.slice(0, 15)], [7, 0, 0, 160, 7, ...next, 0, 0, 0]);
      assert.equal(payload.reduce((a, b) => a + b, 8) % 256, 85);
    }
  }
});

test("Reject unknown modes, invalid fields, stale confirmation and no-op changes", () => {
  const red = captured[2];
  const unknown = red.with(0, 6).with(6, red[6] - 4);
  assert.throws(() => planProfile(unknown, "06", desired));
  assert.throws(() => planProfile(red.with(6, 0), "FF0000", desired));
  assert.throws(() => planProfile(red, "02", desired));
  assert.throws(() => planProfile(captured[0], "FF0000", desired));
  for (const patch of [
    { mode: 6 }, { mode: 256 }, { speed: 39 }, { speed: 256 }, { speed: 44.5 },
    { brightness: 44 }, { brightness: 256 }, { rgb: [0, 256, 0] },
    { mode: 0, speed: 11, brightness: 72 }, { mode: 0, speed: 1, brightness: 253 },
    { mode: 2, rgb: [255, 0, 0] },
  ]) assert.throws(() => planProfile(red, "FF0000", { ...desired, ...patch }));
});

test("Slider changes reproduce captured blocks without altering RGB", () => {
  for (const [source, speed, brightness, expected] of [
    [0, 10, 72, "00 FF 00 00 0A 48 04"],
    [1, 255, 45, "01 FF 00 00 FF 2D 29"],
    [2, 40, 45, "02 FF 00 00 FF 2D 28"],
    [3, 255, 45, "03 FF 00 00 FF 2D 27"],
    [5, 255, 45, "05 FF 00 00 FF 2D 25"],
    [6, 255, 45, "07 FF 00 00 FF 2D 23"],
  ]) {
    const b = captured[source];
    const settings = { mode: b[0], rgb: [255, 0, 0], speed, brightness };
    assert.equal(hex(planProfile(b, confirmation(b), settings).next), expected);
  }
});

test("WebHID blocks stale writes and verifies a single manual change", async () => {
  const report = reportId => ({ reportId, items: [{ reportSize: 8, reportCount: 16 }] });
  let handler, actual = captured[3];
  const commands = [];
  const device = {
    vendorId: 0x25a7, productId: 0xfa7c, opened: true,
    collections: [
      { usagePage: 0xff01, inputReports: [report(9)], featureReports: [], children: [] },
      { usagePage: 0xff02, inputReports: [], featureReports: [report(8)], children: [] },
    ],
    addEventListener(_, fn) { handler = fn; },
    removeEventListener() { handler = null; },
    async sendFeatureReport(id, data) {
      assert.equal(id, 8);
      commands.push(data[0]);
      if (data[0] === 7) {
        actual = data.slice(5, 12);
      } else {
        const reply = sample.slice();
        reply.set(actual, 5);
        handler({ reportId: 9, data: new DataView(reply.buffer) });
      }
    },
  };
  globalThis.window = {};
  const original = Object.getOwnPropertyDescriptor(navigator, "hid");
  Object.defineProperty(navigator, "hid", {
    configurable: true, value: { requestDevice: async () => [device] },
  });
  try {
    const { connect } = await import("./devices.ts");
    const link = await connect(() => {});
    await assert.rejects(link.write(captured[2], "FF0000", desired), /изменился/);
    assert.deepEqual(commands, [8]);
    const result = await link.write(captured[3], "03", desired);
    assert.deepEqual(commands, [8, 8, 7, 8]);
    assert.equal(hex(result), "01 00 00 FF 28 FF 2E");
  } finally {
    delete globalThis.window;
    delete navigator.hid;
    if (original) Object.defineProperty(navigator, "hid", original);
  }
});

test("Preserve steady mode parameters when recoloring at maximum brightness", () => {
  const frame = Uint8Array.from(Buffer.from("080000a00702ff0000ffff5600000048", "hex"));
  const block = decode(frame);
  assert.equal(hex(block), "02 FF 00 00 FF FF 56");
  const { next } = plan(block, "FF0000", [0, 255, 0], true);
  assert.equal(hex(next), "02 00 FF 00 FF FF 56");
});
