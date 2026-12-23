import { useCallback, useEffect, useRef, useState } from "react";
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
import { auraProfile } from "./aura";
import { hex } from "./hid";
import {
  confirmation, hasColor, hasSpeed, limits, modes, OFF,
  planProfile, STATIC_MODE, validProfile,
} from "./transfer";
import { MousePreview } from "./MousePreview";
import "./style.css";

const local = location.origin === "http://127.0.0.1:5187";
const icePulse = { mode: 1, color: "#00E5FF", speed: 184, brightness: 234 };
const color = (a: ArrayLike<number>) => "#" + hex(a).replaceAll(" ", "");
const asRgb = (s: string) =>
  [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
function Aura({ choose, target, follow, setFollow }: {
  choose: (s: string) => void;
  target: string;
  follow: boolean;
  setFollow: (enabled: boolean) => void;
}) {
  const [value, setValue] = useState("");
  const [source, setSource] = useState("");
  const [notice, setNotice] = useState("");
  function showProfile(xml: string) {
    const profile = auraProfile(xml);
    setValue(color(profile.rgb));
    setSource(profile.source);
    setNotice("");
  }
  useEffect(() => {
    if (!invoke && !local) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const xml = invoke
          ? await invoke<string>("aura_profile")
          : await fetch("/aura", { headers: { "X-Ardor": "profile" } }).then(
              (r) => {
                if (!r.ok) throw Error("Нет доступа к профилю ASUS");
                if (r.headers.get("X-Ardor-Aura") !== "2")
                  throw Error("Закрой старый сервер и запусти start.cmd заново");
                return r.text();
              },
            );
        if (active) showProfile(xml);
      } catch (error) {
        if (active) {
          setValue("");
          setNotice(error instanceof Error ? error.message : "Нет статического профиля ASUS");
        }
      } finally {
        if (active) timer = setTimeout(load, 3000);
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (!follow) return;
    if (value) choose(value);
    else setFollow(false);
  }, [follow, value, choose, setFollow]);
  return (
    <div className="aura">
      <div className="row">
        <div className="source">
          <i style={{ background: value || undefined }} />
          <div>
            <b>ASUS Aura Sync</b>
            <small title={source}>{notice || value || (local || invoke
              ? "Чтение профиля…" : "Импорт LastScript.xml или LastProfile.xml")}</small>
          </div>
        </div>
        {value && <button className="secondary" disabled={value === target}
          onClick={() => choose(value)}>
          {target === value ? "Цвет выбран" : "Взять цвет"}
        </button>}
      </div>
      {value && (local || invoke) && (
        <label className="follow" title="Обновлять только выбранный цвет. Для записи нажмите «Применить».">
          <input type="checkbox" checked={follow}
            onChange={(e) => setFollow(e.target.checked)} />
          Следить за Aura в редакторе
        </label>
      )}
      {!local && !invoke && (
        <input
          aria-label="Импорт XML"
          type="file"
          accept=".xml"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              showProfile(await file.text());
            } catch {
              setValue("");
              setNotice("Проверь статический профиль");
            }
          }}
        />
      )}
    </div>
  );
}
function scaleText(low: number, high: number, value: number) {
  if (value === low) return "Мин.";
  if (value === high) return "Макс.";
  return Math.max(1, Math.min(99, Math.round(100 * (value - low) / (high - low)))) + "%";
}

function Scale({ title, low, high, value, change }: {
  title: string; low: number; high: number; value: number;
  change: (value: number) => void;
}) {
  // Show the relative slider position, retaining every raw step on readback.
  const steps = Math.abs(high - low);
  const position = Math.abs(value - low);
  const text = scaleText(low, high, value);
  return (
    <label className="scale">
      <span>{title}</span>
      <input type="range" min={0} max={steps} value={position}
        aria-label={title} aria-valuetext={text}
        onChange={e => change(low + Math.sign(high - low) * e.target.valueAsNumber)} />
      <output>{text}</output>
    </label>
  );
}

function App() {
  const [model, select] = useState(devices[0]);
  const [link, setLink] = useState<Link>();
  const [block, setBlock] = useState<Uint8Array>();
  const [lines, setLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [trusted, setTrusted] = useState<Link>();
  const [target, pick] = useState("#FF6347");
  const [chosen, setChosen] = useState<"color" | "preset">();
  const chooseColor = useCallback((value: string) => {
    setChosen(previous => previous === "preset" ? previous : "color");
    pick(value);
  }, []);
  const [mode, setMode] = useState(STATIC_MODE);
  const [speed, setSpeed] = useState(150);
  const [brightness, setBrightness] = useState(150);
  const range = limits(mode);
  const [following, setFollowing] = useState(false);
  function chooseManual(value: string) {
    setFollowing(false);
    chooseColor(value);
  }
  function selectPulse() {
    setFollowing(false);
    setChosen("preset");
    pick(icePulse.color);
    setMode(icePulse.mode);
    setSpeed(icePulse.speed);
    setBrightness(icePulse.brightness);
    status("");
  }
  const [notice, status] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [report, setReport] = useState("");
  const current = block ? color(block.slice(1, 4)) : "";
  const supported = block && validProfile(block);
  const settings = { mode, speed, brightness, rgb: asRgb(target) };
  const check = block ? confirmation(block) : "";
  const changed = block && (mode !== block[0] ||
    (hasColor(mode) && current !== target) ||
    (hasSpeed(mode) && speed !== block[4]) ||
    (mode !== OFF && brightness !== block[5]));
  function loadProfile(b: Uint8Array, saved = false) {
    setBlock(b);
    if (!validProfile(b)) return;
    if (!saved && chosen === "preset") {
      setChosen("color");
      return;
    }
    if (!hasColor(b[0]) || saved) setFollowing(false);
    setMode(b[0]);
    if (saved || !chosen) {
      pick(color(b.slice(1, 4)));
      setChosen(undefined);
    }
    setSpeed(b[4]);
    setBrightness(b[5]);
  }
  function changeMode(id: number) {
    if (mode === id) return;
    if (chosen === "preset") setChosen("color");
    if (!hasColor(id)) setFollowing(false);
    const r = limits(id);
    const restore = block?.[0] === id && validProfile(block);
    if (hasSpeed(id)) {
      const v = restore ? block[4] : speed;
      setSpeed(v >= r.fast && v <= r.slow ? v : r.fast);
    }
    if (id !== OFF) {
      const v = restore ? block[5] : brightness;
      setBrightness(Math.max(r.dim, Math.min(v, r.bright)));
    }
    setMode(id);
  }
  const log = (msg: string) => setLines((old) => [...old.slice(-79), msg]);
  function reset() {
    setBlock(undefined);
    setReview(false);
    dialog.current?.close();
  }
  useEffect(() => {
    function lost(e: { device: Link["device"] }) {
      if (link?.device === e.device) {
        setTrusted(undefined);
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
    setTrusted(undefined);
    setLink(undefined);
    reset();
  }
  function switchTo(m: Model) {
    run(async () => {
      await close();
      select(m);
      setFollowing(false);
      setReport("");
      setLines([]);
    });
  }
  async function read() {
    reset();
    if (!link) setTrusted(undefined);
    const l = link ?? (await connect(log));
    setLink(l);
    const b = await l.read();
    loadProfile(b);
    log("RGB · " + hex(b));
    if (!validProfile(b)) setError("Неизвестный режим или параметры. Доступно только чтение.");
  }
  async function apply() {
    if (!link || !block || !canWrite || (trusted !== link && !review)) return;
    const { next } = planProfile(block, check, settings);
    reset();
    localStorage.setItem("ardor-before", hex(block));
    log("До записи · " + hex(block));
    const result = await link.write(block, check, settings);
    log("После записи · " + hex(result));
    if (hex(next) !== hex(result))
      throw Error("Запись не подтверждена. Проверь профиль в родной утилите.");
    loadProfile(result, true);
    setTrusted(link);
    status("Сохранено на мыши");
  }
  const canWrite = link && supported && changed && !busy;
  const writable = model.id === "immortality";
  const editable = hasColor(mode);
  const preview = editable ? target : mode === OFF ? "#000000" : "#6aeaff";
  const power = mode === OFF ? 0 : .3 + .7 * (brightness - range.dim) / (range.bright - range.dim);
  // Preview timing is illustrative; the firmware's time units are unknown.
  const breathSeconds = mode === icePulse.mode
    ? 1.5 + 5 * (speed - range.fast) / (range.slow - range.fast) : undefined;
  function discard() {
    if (!block) return;
    loadProfile(block, true);
    status("");
    setError("");
  }
  function submit() {
    if (!canWrite) return;
    setFollowing(false);
    if (trusted === link) {
      void run(apply);
    } else {
      setReview(true);
      dialog.current?.showModal();
    }
  }
  const draft = editable ? target : modes.get(mode);
  const active = !block ? "Нет данных" : hasColor(block[0]) ? current :
    modes.get(block[0]) ?? "Неизвестно";
  return (
    <div className="app">
      <header>
        <div className="brand">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="currentColor" d="M0 29 16 2l16 27h-8L16 15 8 29zm12 0 4-7 4 7z"/>
          </svg>
          Ardor <span>Hub</span>
        </div>
        <label className="device">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            {model.kind === "mouse" ? <><rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/></> :
              <><rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 10h14M8 14h8"/></>}
          </svg>
          <select aria-label="Устройство" disabled={busy} value={model.id}
            onChange={e => switchTo(devices.find(m => m.id === e.target.value)!)}>
            {devices.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </header>
      <div className="heading row">
        <div>
          <small className="eyebrow">{model.brand} · {writable ? "2,4 ГГц" : "Диагностика"}</small>
          <h1>{model.name}</h1>
        </div>
        {writable && <div className="connection">
          {link && <span className={block ? "online" : ""}>{block ? "Подключено" : "Нет данных"}</span>}
          <button className={link ? "secondary" : ""} disabled={busy} onClick={() => run(read)}>
            {link ? "Перечитать" : "Подключить мышь"}
          </button>
          {link && <button className="icon" aria-label="Отключить" title="Отключить" disabled={busy} onClick={() => run(close)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 2v10 M6.5 5.5a9 9 0 1 0 11 0"/>
            </svg>
          </button>}
        </div>}
      </div>
      {writable && <>
        <div className="studio">
          <section className="stage" aria-label="Предпросмотр подсветки">
            <MousePreview tone={preview} power={power} multi={!editable && mode !== OFF}
              modeName={modes.get(mode) ?? ""} breathSeconds={breathSeconds}/>
            <div className="compare">
              <div>
                <small>На мыши</small>
                <strong>{block && hasColor(block[0]) && <i style={{background:current}}/>}{active}</strong>
              </div>
              <span aria-hidden="true">→</span>
              <div>
                <small>Выбрано</small>
                <strong>{editable && <i style={{background:target}}/>}{draft}</strong>
              </div>
            </div>
          </section>
          <section className="controls">
            <fieldset disabled={busy || review} onChange={() => status("")}>
              <label className="mode">Режим подсветки
                <select value={mode} onChange={e => changeMode(Number(e.target.value))}>
                  {[...modes].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <button type="button" className="secondary pulsePreset" onClick={selectPulse}>
                <i style={{ background: icePulse.color }}/>
                Ледяной пульс <small>Пресет «Дыхания»</small>
              </button>
              {breathSeconds && <small className="hint">Темп на схеме примерный. На мыши эффект запустится после применения.</small>}
              {editable && <div className="palette">
                <div className="row">
                  <b>Цвет</b>
                  <label className="picker" title="Выбрать свой цвет">
                    <input type="color" aria-label="Свой цвет" value={target}
                      onChange={e => chooseManual(e.target.value.toUpperCase())} />
                    <i style={{background:target}}/>{target}
                    <svg width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2">
                      <path d="m3 21 5-1L21 7l-4-4L4 16zM14 6l4 4"/>
                    </svg>
                  </label>
                </div>
                <div className="swatches">
                  {["#FF0000","#FF6347","#FFC77D","#00FF00","#48DECC","#00BFFF","#0000FF","#A785FF","#FF00FF","#FFFFFF"].map(c =>
                    <button key={c} className="dot" aria-label={c} title={c}
                      aria-pressed={target === c} style={{background:c}}
                      onClick={() => { chooseManual(c); status(""); }}/>
                  )}
                </div>
              </div>}
              {mode !== OFF ? (
                <div className="scales">
                  <Scale title="Яркость" low={range.dim} high={range.bright}
                    value={brightness} change={setBrightness} />
                  {hasSpeed(mode) && <Scale title="Скорость" low={range.slow} high={range.fast}
                    value={speed} change={setSpeed} />}
                </div>
              ) : <p>Подсветка погаснет после применения. Остальные настройки останутся в памяти мыши.</p>}
              {editable ? <Aura choose={chooseColor} target={target}
                follow={following} setFollow={setFollowing} />
                : mode !== OFF && <p>Цветами управляет сама мышь. На схеме показан пример. Для выбора цвета и Aura Sync доступны «Стабильная» и «Дыхание».</p>}
            </fieldset>
            <div className="actions">
              <small role="status">
                {busy ? "Обмен с мышью…" : !block ? "Для применения подключи мышь." :
                  !supported ? "Доступно только чтение" : changed ? "Изменения ещё не применены" :
                  notice || "Настройки совпадают с профилем мыши"}
              </small>
              <div className="actionRow">
                <button className="secondary" disabled={busy || !supported || !changed}
                  onClick={discard}>Отменить изменения</button>
                <button disabled={!canWrite} onClick={submit}>Применить</button>
              </div>
            </div>
          </section>
        </div>
        {!link && <small className="hint">Закрой утилиту ARDOR, разбуди мышь и выбери приёмник 25A7:FA7C.</small>}
        {block?.[0] === OFF && mode !== OFF && <p>Проверь переключатель на корпусе. Если включишь подсветку на мыши, нажми «Перечитать».</p>}
        <dialog ref={dialog} onClose={() => setReview(false)}>
          <h2>Применить настройки?</h2>
          <p>Убедись, что подключена именно Immortality Pro Wireless. Другие модели могут использовать тот же приёмник.</p>
          <strong>{modes.get(mode)}{editable && " · " + target}</strong>
          <p>«Применить» сохраняет профиль в памяти мыши. До отключения повторно подтверждать модель не потребуется. Запись режимов экспериментальная.</p>
          <div className="row">
            <button className="secondary" onClick={() => dialog.current?.close()}>Назад</button>
            <button disabled={!canWrite} onClick={() => run(apply)}>Подтвердить и применить</button>
          </div>
        </dialog>
      </>}
      {(!writable || !block) && notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <details key={model.id} open={!writable}>
        <summary>Диагностика HID</summary>
        {block && <code>Профиль · {hex(block)}</code>}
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
      <footer>Ardor Hub · {invoke ? "Tauri" : "WebHID"} · 0.3 α <span>Промежуточные значения шкал экспериментальные</span></footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
