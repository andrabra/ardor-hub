import { useState, type CSSProperties } from "react";

// Factory examples from the Immortality Pro Wireless Cfg.ini (DPI / DC).
// This preview never reads or writes the active sensitivity.
const wheelExamples = [
  [400, "#ff0000"], [800, "#0000ff"], [1600, "#00ff00"],
  [2400, "#ffff00"], [3200, "#00ffff"], [6400, "#ff00ff"],
] as const;

const back = "M170 278 Q216 276 253 257 H287 Q327 276 368 277 C364 340 384 380 373 426 C362 476 318 506 270 506 C222 506 178 476 167 426 C157 380 175 340 170 278Z";
const left = "M249 104 C230 112 209 117 187 123 Q173 125 171 140 C160 191 168 231 171 276 Q215 275 249 256Z";
const strip = "M168 396 C163 449 204 505 270 506 C336 505 377 449 372 396";

// Offset columns follow the curvature of the replaceable palm cover.
const holes = Array.from({ length: 9 }, (_, i) => {
  const x = 270 + (i - 4) * 19;
  const level = Math.abs(i - 4);
  const start = [294, 283, 276, 287, 299][level];
  const end = [482, 491, 482, 471, 435][level];
  const count = [10, 11, 11, 10, 7][level];
  return Array.from({length: count}, (_, j) => {
    const y = start + (end - start) * j / (count - 1);
    const edge = level === 4 || j === 0 || j === count - 1;
    const sx = level === 4 ? .8 : 1;
    const sy = edge && level !== 4 ? .75 : 1;
    return { x, y, transform: `translate(${x} ${y}) scale(${sx} ${sy})` };
  }).filter(({ y }) => !(level === 4 && y > 350 && y < 380));
}).flat();
const hexagon = "M-3.8 -7.6H3.8Q4.6 -7.6 5 -6.9L8.6 -.8Q9.1 0 8.6 .8L5 6.9Q4.6 7.6 3.8 7.6H-3.8Q-4.6 7.6 -5 6.9L-8.6 .8Q-9.1 0 -8.6 -.8L-5 -6.9Q-4.6 -7.6 -3.8 -7.6Z";

export function MousePreview({ tone, power, multi, modeName, breathSeconds }: {
  tone: string; power: number; multi: boolean; modeName: string; breathSeconds?: number;
}) {
  const [example, setExample] = useState(0);
  const wheel = wheelExamples[example][1];
  const light = multi ? "url(#spectrum)" : tone;
  return <>
    <div className="row stageTitle">
      <small className="eyebrow">Предпросмотр</small>
      <label className="dpiDemo" title="Пример заводской подсветки колеса. Выбор меняет только рисунок.">
        Пример DPI
        <i style={{ background: wheel }} />
        <select aria-label="Пример DPI колёсика" value={example}
          onChange={e => setExample(Number(e.target.value))}>
          {wheelExamples.map(([dpi], index) =>
            <option key={dpi} value={index}>{dpi}</option>)}
        </select>
      </label>
    </div>
    <div className="render" style={{
      "--light": tone, "--power": power,
      "--breath": breathSeconds ? `breathe ${breathSeconds}s ease-in-out infinite` : undefined,
    } as CSSProperties}>
      <svg viewBox="130 86 280 444" fill="none" role="img"
        aria-label={`Белая Immortality Pro Wireless. ${modeName}. Колесо показывает пример ${wheelExamples[example][0]} DPI`}>
        <defs>
          <linearGradient id="spectrum">
            {["#29ffcf","#35aeff","#8153ff","#ff38c6","#ff703b"].map((c,i) =>
              <stop key={c} offset={i / 4} stopColor={c}/>)}
          </linearGradient>
          <linearGradient id="porcelain">
            <stop stopColor="#989fa9"/><stop offset=".045" stopColor="#d6dae0"/>
            <stop offset=".15" stopColor="#fbfcff"/><stop offset=".38" stopColor="#f4f5f8"/>
            <stop offset=".78" stopColor="#e9ebef"/><stop offset=".95" stopColor="#d7dbe0"/>
            <stop offset="1" stopColor="#9299a3"/>
          </linearGradient>
          <radialGradient id="palm" cx=".41" cy=".35" r=".7">
            <stop stopColor="white"/><stop offset=".46" stopColor="#f9fafc"/>
            <stop offset=".71" stopColor="#e9ebef"/><stop offset=".9" stopColor="#cdd1d7"/>
            <stop offset="1" stopColor="#9fa5b1"/>
          </radialGradient>
          <linearGradient id="click">
            <stop stopColor="#b6bbc3"/><stop offset=".08" stopColor="#e9edf0"/>
            <stop offset=".22" stopColor="#fff"/><stop offset=".7" stopColor="#f2f3f5"/>
            <stop offset=".95" stopColor="#e7e9ed"/><stop offset="1" stopColor="#ccd1d9"/>
          </linearGradient>
          <linearGradient id="tread" x2="0" y2="1">
            <stop stopColor="#b1b5b6"/><stop offset=".18" stopColor="#fff"/>
            <stop offset=".6" stopColor="#f6f7f5"/><stop offset="1" stopColor="#b6b9bf"/>
          </linearGradient>
          <linearGradient id="cavity" x2="0" y2="1">
            <stop stopColor="#99978e"/><stop offset=".38" stopColor="#686967"/>
            <stop offset="1" stopColor="#bab9b4"/>
          </linearGradient>
          <pattern id="texture" width="3" height="3" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".5" fill="#141622" opacity=".06"/>
          </pattern>
          <filter id="halo" x="-60%" y="-70%" width="220%" height="250%">
            <feGaussianBlur stdDeviation="7"/>
          </filter>
          <path id="cell" d={hexagon}/>
          <g id="mesh">
            {holes.map(({transform}, i) => <use key={i} href="#cell" transform={transform}/>)}
          </g>
          <clipPath id="shellClip"><path d={back}/></clipPath>
          <mask id="openings" maskUnits="userSpaceOnUse" x="155" y="250" width="230" height="260">
            <use href="#mesh" fill="#fff"/>
          </mask>
        </defs>
        <g transform="translate(0 3)">
          <path d={back} fill="#747884"/>
          <path d={strip} stroke="#b6bdc7" strokeWidth="7"/>
          <g className="led">
            <path d={strip} stroke={light} strokeWidth="18" filter="url(#halo)"/>
            <path d={strip} stroke={light} strokeWidth="8"/>
          </g>
        </g>
        <path d="M170 302 C165 230 158 170 173 134 L248 105 H292 L367 134 Q381 171 369 302Z" fill="#62636a"/>
        <path d="M247 110Q270 104 293 110L288 255H251Z" fill="url(#porcelain)"/>
        <path d="M170 209Q162 209 162 215L164 245H172 M172 248H164L166 269Q167 275 174 274" fill="url(#tread)" stroke="#858890" strokeWidth="1.3"/>
        <path d={left} fill="url(#click)" stroke="#ffffffad"/>
        <path d={left} transform="translate(540 0) scale(-1 1)" fill="url(#click)" stroke="#ffffffad"/>
        <path d={left} transform="translate(540 0) scale(-1 1)" fill="#474865" opacity=".045"/>
        <path d="M251 110V255M289 110V255" stroke="#52545a" strokeWidth="1.6"/>
        <rect x="253" y="133" width="34" height="59" rx="6" fill="#5a5654"/>
        <rect x="254" y="135" width="32" height="55" rx="5" fill={wheel} filter="url(#halo)" opacity=".55"/>
        <rect x="254" y="135" width="32" height="55" rx="5" fill={wheel} data-part="dpi"/>
        <rect x="258" y="135" width="24" height="55" rx="4" fill="url(#tread)"/>
        <rect x="258" y="135" width="24" height="55" rx="4" fill={wheel} opacity=".08"/>
        {Array.from({length: 11}, (_,i) => <g key={i} transform={`translate(260 ${139 + i*4.6})`}>
          <path d="M0 0H20" stroke="#84868a" opacity=".33"/>
          <path d="M0 1H20" stroke="white" opacity=".8"/>
        </g>)}
        <rect x="257" y="211" width="26" height="31" rx="4" fill="#66676c"/>
        <rect x="259" y="211" width="22" height="28" rx="3" fill="url(#tread)" stroke="#fafafa"/>
        <path d={back} fill="url(#palm)" stroke="#edeff3"/>
        <g clipPath="url(#shellClip)">
          <path d={back} fill="url(#texture)"/>
          <use href="#mesh" fill="none" stroke="white" strokeWidth="2" transform="translate(0 1)"/>
          <g mask="url(#openings)">
            <path d={back} fill="url(#cavity)"/>
            <path d="M191 343H345V389H191Z" fill="#343943" opacity=".58"/>
            <path d="M209 355H232V412H209Z" fill="#3556a3" opacity=".7"/>
            <rect x="243" y="331" width="54" height="57" rx="4" fill="#b9b8af"/>
            <path d="M253 348h33m-33 4h26m-26 4h31" stroke="#4b4d51" strokeWidth="2"/>
            <g className="led" fill={tone}>
              <path d="M227 409L270 446L313 409L270 479Z" filter="url(#halo)" opacity=".85"/>
              <path d="M225 405L270 434L315 405L270 465Z"/>
            </g>
            <use href="#mesh" fill="none" stroke="#3b3634" strokeWidth="3" opacity=".42" transform="translate(.5 1.4)"/>
          </g>
        </g>
      </svg>
    </div>
  </>;
}
