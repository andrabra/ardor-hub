import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  connect,
  devices,
  diagnose,
  hid,
  invoke,
  word,
  type Link,
  type Model,
} from "./devices";
import { auraColor } from "./aura";
import { hex } from "./hid";
import { plan, STATIC_MODE } from "./transfer";
import "./style.css";

const local = location.origin === "http://127.0.0.1:5187";
const color = (a: ArrayLike<number>) => "#" + hex(a).replaceAll(" ", "");
const asRgb = (s: string) =>
  [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
function Aura({ choose }: { choose: (s: string) => void }) {
  const [value, setValue] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!invoke && !local) return;
    let active = true;
    async function load() {
      try {
        const xml = invoke
          ? await invoke<string>("aura_profile")
          : await fetch("/aura", { headers: { "X-Ardor": "profile" } }).then(
              (r) => {
                if (!r.ok) throw Error();
                return r.text();
              },
            );
        if (active) {
          setValue(color(auraColor(xml)));
          setNotice("");
        }
      } catch {
        if (active) {
          setValue("");
          setNotice("Нет статического профиля ASUS");
        }
      }
    }
    load();
    const timer = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <div className="aura">
      <div>
        <b>ASUS Aura Sync</b>
        <small>{notice || value || "Импорт LastProfile.xml"}</small>
      </div>
      {!local && !invoke && (
        <input
          aria-label="Импорт XML"
          type="file"
          accept=".xml"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              setValue(color(auraColor(await file.text())));
              setNotice("");
            } catch {
              setValue("");
              setNotice("Проверь статический профиль");
            }
          }}
        />
      )}
      {value && (
        <button className="secondary" onClick={() => choose(value)}>
          <i style={{ background: value }} />
          Взять цвет
        </button>
      )}
    </div>
  );
}
function App() {
  const [model, select] = useState(devices[0]);
  const [link, setLink] = useState<Link>();
  const [block, setBlock] = useState<Uint8Array>();
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [verified, verify] = useState("");
  const [target, pick] = useState("#FF6347");
  const [notice, status] = useState("");
  const [error, setError] = useState("");
  const [armed, arm] = useState(false);
  const [report, setReport] = useState("");
  const current = block ? color(block.slice(1, 4)) : "";
  const log = (msg: string) => setLines((old) => [...old.slice(-79), msg]);
  function reset() {
    setBlock(undefined);
    verify("");
    arm(false);
  }
  useEffect(() => {
    function lost(e: { device: Link["device"] }) {
      if (link?.device === e.device) {
        setLink(undefined);
        reset();
        status("Приёмник отключён");
      }
    }
    hid?.addEventListener("disconnect", lost);
    return () => hid?.removeEventListener("disconnect", lost);
  }, [link]);
  async function run(action: () => Promise<void>) {
    setError("");
    status("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(String(e));
      log(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function close() {
    if (link?.device?.opened) await link.device.close();
    setLink(undefined);
    reset();
  }
  function switchTo(m: Model) {
    run(async () => {
      await close();
      select(m);
      setReport("");
      setLines([]);
    });
  }
  async function read() {
    reset();
    const l = link ?? (await connect(log));
    setLink(l);
    const b = await l.read();
    setBlock(b);
    log("RGB · " + hex(b));
    status(
      b[0] === STATIC_MODE
        ? "Постоянное свечение · режим 02"
        : "Для записи выбери постоянное свечение в родной утилите",
    );
  }
  async function apply() {
    if (!link || !block || !armed) return;
    const rgb = asRgb(target);
    const { next } = plan(block, verified, rgb, true);
    reset();
    localStorage.setItem("ardor-before", hex(block));
    log("До записи · " + hex(block));
    const result = await link.write(block, verified, rgb);
    log("После записи · " + hex(result));
    if (hex(next) !== hex(result))
      throw Error("Запись не подтверждена. Проверь профиль в родной утилите.");
    setBlock(result);
    status("Цвет сохранён и проверен чтением");
  }
  const canWrite =
    block?.[0] === STATIC_MODE &&
    "#" + verified.toUpperCase() === current &&
    current !== target;
  const writable = model.id === "immortality";
  return (
    <main>
      <header>
        <b>
          <em>◈</em> Ardor Hub
        </b>
        <span>{invoke ? "Tauri · Windows" : "WebHID"} / 0.3 α</span>
      </header>
      <nav>
        {devices.map((m) => (
          <button
            className="device"
            key={m.id}
            disabled={busy}
            aria-pressed={model === m}
            onClick={() => switchTo(m)}
          >
            <small>{m.brand}</small>
            {m.name}
            <small>
              {m.id === "immortality" ? "RGB · 2,4 ГГц" : "Только диагностика"}
            </small>
          </button>
        ))}
      </nav>
      <h1>{model.name}</h1>
      {writable && (
        <>
          <section>
            <div className="row">
              <div>
                <small>Цвет мыши</small>
                <h2>
                  <i style={{ background: current || "transparent" }} />
                  {current || "Нет данных"}
                </h2>
              </div>
              <div className="buttons">
                <button disabled={busy} onClick={() => run(read)}>
                  {link ? "Прочитать RGB" : "Подключить и прочитать"}
                </button>
                {link && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => run(close)}
                  >
                    Отключить
                  </button>
                )}
              </div>
            </div>
            <p>
              Только для Immortality Pro Wireless с приёмником 25A7:FA7C. Закрой
              утилиту ARDOR и разбуди мышь. Этот USB ID встречается и у других
              моделей.
            </p>
            {block && <code>{hex(block)}</code>}
          </section>
          <section>
            <h2>Постоянный цвет</h2>
            <fieldset disabled={busy || armed}>
              <div className="row">
                <label className="picker">
                  <input
                    type="color"
                    value={target}
                    onChange={(e) => pick(e.target.value.toUpperCase())}
                  />
                  {target}
                </label>
                <div className="buttons">
                  {[
                    "#FF0000",
                    "#FF6347",
                    "#FFC77D",
                    "#00FF00",
                    "#48DECC",
                    "#0000FF",
                    "#A785FF",
                    "#FFFFFF",
                  ].map((c) => (
                    <button
                      key={c}
                      aria-label={c}
                      className="dot"
                      style={{ background: c }}
                      onClick={() => pick(c)}
                    />
                  ))}
                </div>
              </div>
              <Aura choose={pick} />
              <label>
                Для проверки введи текущий HEX мыши без #{" "}
                <input
                  type="text"
                  maxLength={6}
                  placeholder="RRGGBB"
                  value={verified}
                  onChange={(e) => verify(e.target.value)}
                />
              </label>
            </fieldset>
            {armed ? (
              <>
                <p>
                  Подтверди модель Immortality Pro Wireless. В EEPROM будет
                  сохранён цвет {target} вместо {current}. При другой прошивке
                  возможен сбой профиля.
                </p>
                <div className="buttons">
                  <button disabled={busy} onClick={() => run(apply)}>
                    Подтверждаю запись
                  </button>
                  <button
                    disabled={busy}
                    className="secondary"
                    onClick={() => arm(false)}
                  >
                    Отмена
                  </button>
                </div>
              </>
            ) : (
              <button disabled={busy || !canWrite} onClick={() => arm(true)}>
                Записать цвет…
              </button>
            )}
          </section>
        </>
      )}
      {busy && <p role="status">Обмен с устройством…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <details key={model.id} open={!writable}>
        <summary>Диагностика HID</summary>
        <p>
          {model.id === "blade"
            ? "Идентификатор Blade PRO пока неизвестен. " +
              (invoke
                ? "Сравни список до и после подключения клавиатуры."
                : "Выбери клавиатуру в системном окне.")
            : "Фильтр USB " +
              model.filters
                .map((f) => word(f.vendorId) + ":" + word(f.productId))
                .join(", ")}{" "}
          Только описание интерфейсов. Команды на устройство не отправляются.
        </p>
        <button
          disabled={busy}
          className="secondary"
          onClick={() =>
            run(async () => {
              setReport("");
              setReport((await diagnose(model)) || "Нет доступных интерфейсов");
            })
          }
        >
          Показать интерфейсы
        </button>
        <pre>{[report, ...lines].filter(Boolean).join("\n")}</pre>
        {(report || lines.length > 0) && (
          <button
            className="secondary"
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(
                  [report, ...lines].join("\n"),
                );
                status("Скопировано");
              })
            }
          >
            Скопировать журнал
          </button>
        )}
      </details>
      <footer>Неофициальный проект · Запись только по подтверждению</footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
