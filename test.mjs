import test from "node:test";
import assert from "node:assert/strict";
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
import { plan } from "./transfer.ts";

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
