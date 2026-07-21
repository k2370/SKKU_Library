/* ============================================================
   대학교 도서관 좌석예약 — 어플리케이션(네이티브 앱 스타일) 버전
   ------------------------------------------------------------
   웹 버전과 동일한 정보 구조(홈 › 건물 › 층 › 구역 › 좌석)를
   앱 문법으로 번역:
   · 하단 탭바(홈 / 좌석예약 / 이용현황 / MY)
   · 화면 상단에 항상 위치 칩(브레드크럼) 고정 → 한 번에 점프
   · 층/구역은 세그먼트·칩으로 뒤로가기 없이 즉시 전환
   · 좌석 선택 시 화면 이동 없이 하단 시트에서 바로 예약
   · 홈 첫 화면에서 내 좌석 남은 시간 링 + 건물별 혼잡도 제공
   ------------------------------------------------------------
   실제 앱 구현 시: React Native(Expo) + react-navigation의
   딥링크 경로 library/:building/:floor/:zone 로 동일하게 매핑.
   ============================================================ */

import { useState, useEffect, useMemo } from "react";
import {
  Home, Armchair, BarChart3, User, ChevronLeft, ChevronRight,
  Clock, MapPin, Bell, RotateCcw, X, CalendarCheck,
} from "lucide-react";

/* ---------- 토큰 ---------- */
const C = {
  green950: "#0B352A", green800: "#14523F", green600: "#1E7A5A",
  leaf: "#57B98B", leafSoft: "#E4F3EA",
  amber: "#E29B3B", amberSoft: "#FCF1DE",
  ink: "#1A2721", sub: "#61716A",
  line: "#E1E8E3", bg: "#F3F6F4", card: "#FFFFFF",
  used: "#C9D3CD", usedSoft: "#EDF1EE", red: "#D25A48",
};
const FONT = `'Pretendard Variable', Pretendard, -apple-system, 'Noto Sans KR', sans-serif`;

/* ---------- 데이터 (웹 버전과 공유하는 모델) ---------- */
const BUILDINGS = [
  { id: "central", name: "중앙학술정보관", tag: "본관",       floors: ["1F", "3F"] },
  { id: "biz",     name: "경영관",         tag: "서울 캠퍼스", floors: ["B1F"] },
];
/* total = 전체 좌석, used = 사용 중 → 잔여 = total - used */
const ZONE_LAYOUTS = {
  "central-1F": {
    zones: [
      { id: "R1", label: "제1열람실-1", desc: "일반 열람석",   rect: { x: 4,  y: 8,  w: 28, h: 40 }, total: 184, used: 12 },
      { id: "R2", label: "제1열람실-2", desc: "일반 열람석",   rect: { x: 34, y: 8,  w: 28, h: 40 }, total: 188, used: 4 },
      { id: "R3", label: "제1열람실-3", desc: "일반 열람석",   rect: { x: 4,  y: 50, w: 28, h: 34 }, total: 80,  used: 6 },
      { id: "R4", label: "제1열람실-4", desc: "일반 열람석",   rect: { x: 34, y: 50, w: 28, h: 34 }, total: 72,  used: 1 },
      { id: "N2", label: "제2열람실",   desc: "노트북 이용석", rect: { x: 64, y: 8,  w: 20, h: 38 }, total: 157, used: 20 },
      { id: "N3", label: "제3열람실",   desc: "노트북 이용석", rect: { x: 64, y: 48, w: 20, h: 36 }, total: 120, used: 9 },
    ],
    fixtures: [
      { label: "출입구",   rect: { x: 86, y: 8,  w: 10, h: 16 } },
      { label: "계단·EV", rect: { x: 86, y: 28, w: 10, h: 24 } },
      { label: "화장실",   rect: { x: 86, y: 56, w: 10, h: 22 } },
    ],
  },
  "central-3F": {
    zones: [
      { id: "KINGO", label: "킹고존",           desc: "자유 좌석·그룹 학습", rect: { x: 4,  y: 10, w: 44, h: 60 }, total: 53, used: 2 },
      { id: "RC",    label: "Research Commons", desc: "대학원·연구 공간",   rect: { x: 52, y: 10, w: 32, h: 60 }, total: 12, used: 0 },
    ],
    fixtures: [
      { label: "계단·EV", rect: { x: 88, y: 10, w: 8, h: 26 } },
      { label: "안내",     rect: { x: 88, y: 40, w: 8, h: 30 } },
    ],
  },
  "biz-B1F": {
    zones: [
      { id: "GRAD", label: "대학원라운지", desc: "대학원생 전용 열람실", rect: { x: 4,  y: 8,  w: 40, h: 40 }, total: 121, used: 4 },
      { id: "UA",   label: "학부열람실 A", desc: "학부생 일반 열람석",   rect: { x: 48, y: 8,  w: 30, h: 40 }, total: 183, used: 17 },
      { id: "UB",   label: "학부열람실 B", desc: "학부생 일반 열람석",   rect: { x: 4,  y: 52, w: 74, h: 42 }, total: 204, used: 21 },
    ],
    fixtures: [
      { label: "출입구",   rect: { x: 82, y: 8,  w: 14, h: 16 } },
      { label: "계단·EV", rect: { x: 82, y: 28, w: 14, h: 24 } },
      { label: "라커",     rect: { x: 82, y: 56, w: 14, h: 20 } },
    ],
  },
};
const DEFAULT_LAYOUT = {
  zones: [
    { id: "A", label: "제1열람실", desc: "일반 열람석",   rect: { x: 4,  y: 10, w: 46, h: 60 }, total: 120, used: 10 },
    { id: "B", label: "제2열람실", desc: "노트북 이용석", rect: { x: 54, y: 10, w: 28, h: 40 }, total: 60,  used: 5 },
  ],
  fixtures: [{ label: "계단·EV", rect: { x: 86, y: 10, w: 10, h: 30 } }],
};
const layoutOf = (b, f) => ZONE_LAYOUTS[`${b}-${f}`] || DEFAULT_LAYOUT;
const colsFor = (t) => (t <= 12 ? 4 : t <= 24 ? 6 : t <= 60 ? 8 : t <= 130 ? 10 : 12);
const zonesOf = (b, f) => layoutOf(b, f).zones;
const defaultFloor = (b) => (b.floors.includes("1F") ? "1F" : b.floors[0]);

function seededRng(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += h << 13; h ^= h >>> 7; h += h << 3; h ^= h >>> 17; h += h << 5; return ((h >>> 0) % 1000) / 1000; };
}
function getSeats(b, f, z) {
  const rnd = seededRng(`${b}/${f}/${z.id}`);
  const total = z.total, used = z.used;
  const idx = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const usedSet = new Set(idx.slice(0, used));
  const out = [];
  for (let i = 0; i < total; i++) {
    const isUsed = usedSet.has(i);
    out.push({ no: i + 1, status: isUsed ? "used" : "free", remain: isUsed ? Math.round(15 + rnd() * 165) : 0 });
  }
  return out;
}
const zStat = (b, f, z) => ({ free: z.total - z.used, total: z.total });
const fStat = (b, f) => zonesOf(b, f).reduce((a, z) => { const s = zStat(b, f, z); return { free: a.free + s.free, total: a.total + s.total }; }, { free: 0, total: 0 });
const bStat = (b) => b.floors.reduce((a, f) => { const s = fStat(b.id, f); return { free: a.free + s.free, total: a.total + s.total }; }, { free: 0, total: 0 });
const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

/* ---------- 소품 ---------- */
function Ring({ pct, size = 52, stroke = 5, color = C.green600, track = C.usedSoft, children }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div style={{ width: size, height: size, position: "relative" }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .4s" }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/* ============================================================ */
export default function App() {
  const [tab, setTab] = useState("home");                 // 하단 탭
  const [path, setPath] = useState({ b: null, f: null, z: null }); // 좌석예약 탭 내 위치
  const [picked, setPicked] = useState(null);
  const [mySeat, setMySeat] = useState({ b: "central", f: "1F", z: "R2", zName: "제1열람실-2", no: 37, remain: 154 });
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2400); return () => clearTimeout(t); }, [toast]);

  const building = BUILDINGS.find(b => b.id === path.b) || null;
  const zoneList = building && path.f ? zonesOf(path.b, path.f) : [];
  const zone = zoneList.find(z => z.id === path.z) || null;
  const seats = useMemo(() => (zone ? getSeats(path.b, path.f, zone) : []), [path.b, path.f, zone]);

  const go = (p) => { setPath(p); setPicked(null); };
  const openReserve = (bId = null) => {
    setTab("seat");
    const b = BUILDINGS.find(x => x.id === bId);
    go({ b: bId, f: b ? defaultFloor(b) : null, z: null });
  };
  const back = () => {
    if (path.z) return go({ ...path, z: null });          // 좌석배치도 → 단면도
    if (path.b) return go({ b: null, f: null, z: null }); // 단면도 → 건물 목록
    setTab("home");
  };
  const isMine = (no) => mySeat && mySeat.b === path.b && mySeat.f === path.f && mySeat.z === path.z && mySeat.no === no;
  const reserve = () => {
    setMySeat({ b: path.b, f: path.f, z: path.z, zName: zone.label, no: picked, remain: 240 });
    setToast(`${zone.label} ${picked}번 좌석 예약 완료`); setPicked(null);
  };

  /* ---------- 상단 앱바 + 위치 칩 ---------- */
  const AppBar = () => (
    <div style={{ background: C.card, borderBottom: `1px solid ${C.line}` }} className="sticky top-0 z-30">
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        {tab === "seat" && (path.b || path.f || path.z) ? (
          <button onClick={back} className="flex items-center gap-0.5" style={{ color: C.ink, fontWeight: 800, fontSize: 16 }}>
            <ChevronLeft size={20} />
            {path.z ? "좌석배치도" : "건물 단면도"}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <div style={{ background: C.green950, width: 26, height: 26, borderRadius: 8, color: C.leaf, fontWeight: 900, fontSize: 13 }}
              className="flex items-center justify-center">書</div>
            <span style={{ fontWeight: 800, fontSize: 16, color: C.ink }}>
              {tab === "home" ? "성균관대 도서관" : tab === "seat" ? "좌석예약" : tab === "status" ? "이용현황" : "MY"}
            </span>
          </div>
        )}
        <button style={{ color: C.sub }}><Bell size={19} /></button>
      </div>

      {/* 위치 칩(브레드크럼) — 어디서든 현재 위치 확인 + 즉시 점프 */}
      {tab === "seat" && path.b && (
        <div className="flex items-center gap-0.5 px-4 pb-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {[
            { label: building.name, on: () => go({ b: path.b, f: path.f, z: null }), active: false },
            path.f && { label: path.f, on: () => go({ b: path.b, f: path.f, z: null }), active: !path.z },
            path.z && { label: `${zone.label}`, on: () => {}, active: true },
          ].filter(Boolean).map((c, i) => (
            <span key={i} className="flex items-center gap-0.5 whitespace-nowrap">
              {i > 0 && <ChevronRight size={12} style={{ color: C.used }} />}
              <button onClick={c.on}
                style={{
                  fontSize: 12, fontWeight: 700, fontFamily: FONT,
                  color: c.active ? "#fff" : C.green800,
                  background: c.active ? C.green800 : C.leafSoft,
                }} className="px-2.5 py-1 rounded-full">{c.label}</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

  /* ---------- 홈 탭 ---------- */
  const HomeTab = () => {
    const myB = mySeat && BUILDINGS.find(b => b.id === mySeat.b);
    return (
      <div className="px-4 py-4 flex flex-col gap-4">
        {/* 내 좌석 카드 — 남은 시간이 첫 화면에 바로 보임 */}
        <div style={{ background: C.green950 }} className="rounded-3xl p-4 text-white">
          <div className="flex items-center gap-1.5 mb-2" style={{ color: C.leaf, fontSize: 11, fontWeight: 800, letterSpacing: ".06em" }}>
            <CalendarCheck size={13} /> 내 좌석
          </div>
          {mySeat ? (
            <div className="flex items-center justify-between gap-3">
              <div>
                <div style={{ fontWeight: 800, fontSize: 17 }}>{myB.name}</div>
                <div style={{ fontSize: 13, color: "#BCD8CB" }} className="mt-0.5">
                  {mySeat.f} {mySeat.zName} · {mySeat.no}번 좌석
                </div>
                <div className="flex gap-2 mt-3">
                  <button onClick={() => setMySeat(m => ({ ...m, remain: Math.min(m.remain + 120, 360) }))}
                    style={{ background: "rgba(255,255,255,.12)", fontSize: 12, fontWeight: 700 }}
                    className="px-3 py-1.5 rounded-full flex items-center gap-1"><RotateCcw size={11} />연장</button>
                  <button onClick={() => { setMySeat(null); setToast("좌석을 반납했습니다."); }}
                    style={{ background: C.red, fontSize: 12, fontWeight: 700 }}
                    className="px-3 py-1.5 rounded-full">반납</button>
                </div>
              </div>
              <Ring pct={mySeat.remain / 240} size={72} stroke={6} color={C.leaf} track="rgba(255,255,255,.15)">
                <div className="text-center leading-tight">
                  <div style={{ fontSize: 15, fontWeight: 900 }}>{Math.floor(mySeat.remain / 60)}:{String(mySeat.remain % 60).padStart(2, "0")}</div>
                  <div style={{ fontSize: 8.5, color: "#BCD8CB" }}>남은 시간</div>
                </div>
              </Ring>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span style={{ fontSize: 13.5, color: "#BCD8CB" }}>예약된 좌석이 없어요.</span>
              <button onClick={() => openReserve()}
                style={{ background: C.leaf, color: C.green950, fontSize: 12.5, fontWeight: 800 }}
                className="px-3.5 py-2 rounded-full">좌석 잡기</button>
            </div>
          )}
        </div>

        {/* 건물별 현황 — 홈에서 혼잡도까지 바로 확인 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>지금 열람실 현황</span>
            <button onClick={() => openReserve()} style={{ fontSize: 12, fontWeight: 700, color: C.green600 }}>전체 보기</button>
          </div>
          <div className="flex flex-col gap-2">
            {BUILDINGS.slice(0, 5).map(b => {
              const s = bStat(b); const p = s.free / s.total;
              return (
                <button key={b.id} onClick={() => openReserve(b.id)}
                  style={{ background: C.card, border: `1px solid ${C.line}` }}
                  className="rounded-2xl px-3.5 py-3 flex items-center gap-3 text-left">
                  <Ring pct={p} size={44} stroke={4.5} color={p > 0.4 ? C.green600 : p > 0.15 ? C.amber : C.red}>
                    <span style={{ fontSize: 10, fontWeight: 900, color: C.ink }}>{Math.round(p * 100)}%</span>
                  </Ring>
                  <div className="flex-1 min-w-0">
                    <div style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>{b.name}</div>
                    <div style={{ fontSize: 11.5, color: C.sub }} className="flex items-center gap-1">
                      <MapPin size={10} />{b.tag} · 잔여 {s.free}석 / {s.total}석
                    </div>
                  </div>
                  <ChevronRight size={16} style={{ color: C.used }} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  /* ---------- 좌석예약 탭 ---------- */
  const SeatTab = () => {
    /* 1) 건물 선택 */
    if (!path.b) return (
      <div className="px-4 py-4 flex flex-col gap-2">
        <p style={{ fontSize: 12.5, color: C.sub }} className="mb-1">건물 › 층 › 열람실 › 좌석 순서로 선택해요.</p>
        {BUILDINGS.map(b => {
          const s = bStat(b); const p = s.free / s.total;
          return (
            <button key={b.id} onClick={() => go({ b: b.id, f: defaultFloor(b), z: null })}
              style={{ background: C.card, border: `1px solid ${C.line}` }}
              className="rounded-2xl px-3.5 py-3 flex items-center gap-3 text-left">
              <Ring pct={p} size={44} stroke={4.5} color={p > 0.4 ? C.green600 : p > 0.15 ? C.amber : C.red}>
                <span style={{ fontSize: 10, fontWeight: 900, color: C.ink }}>{s.free}</span>
              </Ring>
              <div className="flex-1">
                <div style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>{b.name}</div>
                <div style={{ fontSize: 11.5, color: C.sub }}>{b.tag} · {b.floors.join(" · ")}</div>
              </div>
              <ChevronRight size={16} style={{ color: C.used }} />
            </button>
          );
        })}
      </div>
    );

    /* 2) 건물 단면도 + 선택 층의 구역 구조도 (목록 대신 공간 그대로) */
    if (!path.z) {
      const floorsTop = [...building.floors].reverse(); // 위층 → 아래층
      const firstUnder = floorsTop.find(f => f.startsWith("B"));
      const L = layoutOf(path.b, path.f);
      return (
        <div className="px-4 py-4">
          <p style={{ fontSize: 12, color: C.sub }} className="mb-2">
            단면도에서 층을, 구조도에서 열람실을 선택하세요. 블록을 누르면 좌석배치도로 바로 이동해요.
          </p>

          {/* ─ 건물 단면도 ─ */}
          <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-3 mb-4">
            <div style={{ borderTop: `3px solid ${C.green950}` }} className="mb-1.5 mx-10" />
            {floorsTop.map(f => {
              const s = fStat(path.b, f);
              const fl = layoutOf(path.b, f);
              const under = f.startsWith("B");
              const act = f === path.f;
              const totalSeats = fl.zones.reduce((a, z) => a + z.total, 0);
              let acc = 0;
              const segs = [...fl.zones]
                .sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y)
                .map(z => { const w = z.total / totalSeats * 100; const seg = { z, left: acc, width: w }; acc += w; return seg; });
              return (
                <div key={f}>
                  {f === firstUnder && (
                    <div className="flex items-center gap-2 my-1">
                      <div style={{ flex: 1, borderTop: `2px dashed ${C.used}` }} />
                      <span style={{ fontSize: 9, fontWeight: 800, color: C.sub, letterSpacing: ".08em" }}>지면 GL</span>
                      <div style={{ flex: 1, borderTop: `2px dashed ${C.used}` }} />
                    </div>
                  )}
                  <div className="flex items-stretch gap-1.5 mb-1.5">
                    <button onClick={() => go({ b: path.b, f, z: null })}
                      style={{
                        width: 38,
                        background: act ? C.green800 : under ? C.usedSoft : C.leafSoft,
                        color: act ? "#fff" : under ? C.sub : C.green800,
                        border: `1px solid ${act ? C.green800 : under ? C.line : C.leaf}`,
                        fontWeight: 900, fontSize: 11,
                      }} className="rounded-lg flex items-center justify-center shrink-0">{f}</button>
                    <div className="relative flex-1 rounded-lg"
                      style={{
                        height: 46,
                        background: under ? "#EDEFEC" : "#F8FBF9",
                        border: `1.5px solid ${act ? C.green800 : C.line}`,
                      }}>
                      {segs.map(({ z, left, width }) => {
                        const zs = zStat(path.b, f, z);
                        const p = zs.free / zs.total;
                        return (
                          <button key={z.id} onClick={() => go({ b: path.b, f, z: z.id })}
                            style={{
                              position: "absolute", top: 4, bottom: 4,
                              left: `calc(${left}% + 2px)`, width: `calc(${width}% - 4px)`,
                              background: p > 0.4 ? C.leafSoft : p > 0.15 ? C.amberSoft : C.usedSoft,
                              border: `1.5px solid ${p > 0.4 ? C.leaf : p > 0.15 ? C.amber : C.used}`,
                              borderRadius: 6,
                            }} className="flex flex-col items-center justify-center leading-none gap-0.5">
                            <span style={{ fontWeight: 800, fontSize: 8.5, color: C.ink, textAlign: "center", lineHeight: 1.05, padding: "0 1px" }}>{z.label}</span>
                            <span style={{ fontSize: 8.5, fontWeight: 800, color: C.green800 }}>{zs.free}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="shrink-0 flex items-center justify-end" style={{ width: 46 }}>
                      <span style={{ fontSize: 10.5, fontWeight: 900, color: C.green800 }}>{s.free}<span style={{ color: C.sub, fontWeight: 700 }}>/{s.total}</span></span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ─ 선택 층 구역 구조도 ─ */}
          <div className="flex items-center justify-between mb-1.5">
            <span style={{ fontWeight: 800, fontSize: 14, color: C.ink }}>{path.f} 층 구조도</span>
            <span style={{ fontSize: 10.5, color: C.sub }}>열람실을 누르면 좌석배치도</span>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="relative rounded-2xl">
            <div className="relative w-full" style={{ paddingTop: "82%" }}>
              {L.fixtures.map((fx, i) => (
                <div key={i} style={{
                  position: "absolute", left: `${fx.rect.x}%`, top: `${fx.rect.y}%`,
                  width: `${fx.rect.w}%`, height: `${fx.rect.h}%`,
                  background: C.usedSoft, border: `1px dashed ${C.used}`,
                  borderRadius: 8, color: C.sub, fontSize: 9,
                }} className="flex items-center justify-center text-center leading-tight p-0.5">{fx.label}</div>
              ))}
              {L.zones.map(z => {
                const s = zStat(path.b, path.f, z);
                const p = s.free / s.total;
                return (
                  <button key={z.id} onClick={() => go({ b: path.b, f: path.f, z: z.id })}
                    style={{
                      position: "absolute", left: `${z.rect.x}%`, top: `${z.rect.y}%`,
                      width: `${z.rect.w}%`, height: `${z.rect.h}%`,
                      background: p > 0.4 ? C.leafSoft : p > 0.15 ? C.amberSoft : C.usedSoft,
                      border: `1.5px solid ${p > 0.4 ? C.leaf : p > 0.15 ? C.amber : C.used}`,
                      borderRadius: 12,
                    }} className="flex flex-col items-center justify-center gap-0.5 p-1">
                    <span style={{ fontWeight: 900, fontSize: 12.5, color: C.ink }}>{z.label}</span>
                    <span style={{ fontSize: 9.5, color: C.sub }}>{z.desc}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: C.green800 }}>{s.free} / {s.total}석</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    /* 3) 좌석배치도 */
    return (
      <div className="px-4 py-4 pb-40">
        {/* 구역 칩 — 뒤로가기 없이 옆 구역으로 즉시 전환 */}
        <div className="flex gap-1.5 mb-3 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {zoneList.map(z => {
            const s = zStat(path.b, path.f, z); const act = z.id === path.z;
            return (
              <button key={z.id} onClick={() => go({ b: path.b, f: path.f, z: z.id })}
                style={{
                  background: act ? C.green800 : C.card, color: act ? "#fff" : C.ink,
                  border: `1px solid ${act ? C.green800 : C.line}`, fontSize: 12.5, fontWeight: 700,
                }} className="px-3 py-1.5 rounded-full whitespace-nowrap">
                {z.label} <span style={{ color: act ? C.leaf : C.green600, fontWeight: 800 }}>{s.free}</span>
              </button>
            );
          })}
        </div>

        <div className="flex gap-3 mb-2" style={{ fontSize: 10.5, color: C.sub }}>
          <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.leafSoft, border: `1.5px solid ${C.leaf}`, borderRadius: 3, display: "inline-block" }} />이용 가능</span>
          <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.usedSoft, border: `1.5px solid ${C.line}`, borderRadius: 3, display: "inline-block" }} />사용 중(남은 시간)</span>
          <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.amber, borderRadius: 3, display: "inline-block" }} />내 좌석</span>
        </div>

        <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-3 overflow-x-auto">
          {(() => {
            const cols = colsFor(zone.total);
            const cell = zone.total > 130 ? 24 : zone.total > 60 ? 27 : 30;
            const showTime = zone.total <= 130;
            return (
              <div className="grid gap-1.5 mx-auto w-max" style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)` }}>
                {seats.map(s => {
                  const mine = isMine(s.no), sel = picked === s.no;
                  const bg = mine ? C.amber : sel ? C.green800 : s.status === "free" ? C.leafSoft : C.usedSoft;
                  const bd = mine ? C.amber : sel ? C.green800 : s.status === "free" ? C.leaf : C.line;
                  const fg = mine || sel ? "#fff" : s.status === "free" ? C.green800 : C.used;
                  return (
                    <button key={s.no}
                      onClick={() => { if (s.status !== "free" && !mine) return; setPicked(sel ? null : s.no); }}
                      style={{
                        background: bg, border: `1.5px solid ${bd}`, color: fg,
                        width: cell, height: cell, borderRadius: 7, fontWeight: 800, fontSize: cell < 27 ? 8.5 : 10,
                      }} className="flex flex-col items-center justify-center leading-none gap-0.5">
                      {s.no}
                      {showTime && s.status === "used" && !mine && <span style={{ fontSize: 7, fontWeight: 600 }}>{fmt(s.remain)}</span>}
                      {mine && <span style={{ fontSize: 7 }}>MY</span>}
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  /* ---------- 이용현황 / MY (간단 화면) ---------- */
  const StatusTab = () => (
    <div className="px-4 py-4 flex flex-col gap-2">
      {BUILDINGS.map(b => { const s = bStat(b); return (
        <div key={b.id} style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl px-4 py-3">
          <div className="flex justify-between mb-1.5">
            <span style={{ fontWeight: 800, fontSize: 13.5, color: C.ink }}>{b.name}</span>
            <span style={{ fontSize: 12, fontWeight: 800, color: C.green800 }}>{s.free} / {s.total}석</span>
          </div>
          <div style={{ background: C.usedSoft, borderRadius: 99, height: 6 }} className="w-full overflow-hidden">
            <div style={{ width: `${(s.free / s.total) * 100}%`, background: C.green600, height: "100%", borderRadius: 99 }} />
          </div>
        </div>
      ); })}
    </div>
  );
  const MyTab = () => (
    <div className="px-4 py-4 flex flex-col gap-3">
      <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-4 flex items-center gap-3">
        <div style={{ background: C.leafSoft, width: 46, height: 46, borderRadius: 99 }} className="flex items-center justify-center">
          <User size={20} style={{ color: C.green800 }} />
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>김한빛</div>
          <div style={{ fontSize: 12, color: C.sub }}>2024123456 · 재학</div>
        </div>
      </div>
      {["이용 내역", "알림 설정", "이용 수칙", "문의하기"].map(m => (
        <button key={m} style={{ background: C.card, border: `1px solid ${C.line}`, fontSize: 13.5, fontWeight: 700, color: C.ink }}
          className="rounded-2xl px-4 py-3.5 flex items-center justify-between text-left">
          {m}<ChevronRight size={15} style={{ color: C.used }} />
        </button>
      ))}
    </div>
  );

  /* ---------- 하단 예약 시트 ---------- */
  const ReserveSheet = () => {
    if (tab !== "seat" || !zone || picked == null) return null;
    return (
      <div style={{
        position: "absolute", left: 0, right: 0, bottom: 62, zIndex: 40,
        background: C.card, borderTop: `1px solid ${C.line}`,
        borderRadius: "20px 20px 0 0", boxShadow: "0 -10px 32px rgba(20,40,32,.14)",
      }} className="px-4 pt-3 pb-4">
        <div className="flex justify-center mb-2"><div style={{ width: 36, height: 4, borderRadius: 99, background: C.used }} /></div>
        <div className="flex items-center justify-between mb-1">
          <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>
            {building.name} {path.f} {zone.label} · <span style={{ color: C.green800 }}>{picked}번</span>
          </div>
          <button onClick={() => setPicked(null)}><X size={16} style={{ color: C.sub }} /></button>
        </div>
        <div style={{ fontSize: 12, color: C.sub }} className="flex items-center gap-1 mb-3">
          <Clock size={11} /> 기본 4시간 이용 · 종료 1시간 전부터 연장 가능
        </div>
        <button onClick={reserve}
          style={{ background: C.green800, color: "#fff", fontWeight: 800, fontSize: 14.5 }}
          className="w-full py-3 rounded-2xl">이 좌석 예약하기</button>
      </div>
    );
  };

  /* ---------- 하단 탭바 ---------- */
  const tabs = [
    { id: "home",   label: "홈",       icon: Home },
    { id: "seat",   label: "좌석예약", icon: Armchair },
    { id: "status", label: "이용현황", icon: BarChart3 },
    { id: "my",     label: "MY",       icon: User },
  ];

  return (
    <div style={{ background: "#DDE4DF", minHeight: "100vh", fontFamily: FONT }} className="flex justify-center">
      {/* 폰 프레임 (미리보기용) — 실제 앱에서는 전체 화면 */}
      <div style={{ background: C.bg, maxWidth: 420, minHeight: "100vh", position: "relative" }}
        className="w-full flex flex-col shadow-xl">
        <AppBar />
        <div className="flex-1 overflow-y-auto" style={{ paddingBottom: 70 }}>
          {tab === "home" && <HomeTab />}
          {tab === "seat" && <SeatTab />}
          {tab === "status" && <StatusTab />}
          {tab === "my" && <MyTab />}
        </div>

        <ReserveSheet />

        {/* 탭바 */}
        <nav style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: C.card, borderTop: `1px solid ${C.line}`, zIndex: 50 }}
          className="flex justify-around pt-1.5 pb-3">
          {tabs.map(t => {
            const Icon = t.icon; const act = tab === t.id;
            return (
              <button key={t.id} onClick={() => { setTab(t.id); if (t.id === "seat" && !path.b) go({ b: null, f: null, z: null }); }}
                className="flex flex-col items-center gap-0.5 px-3">
                <Icon size={20} style={{ color: act ? C.green800 : C.used }} strokeWidth={act ? 2.4 : 2} />
                <span style={{ fontSize: 10, fontWeight: act ? 800 : 600, color: act ? C.green800 : C.sub }}>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {toast && (
          <div style={{
            position: "absolute", bottom: 130, left: "50%", transform: "translateX(-50%)",
            background: C.green950, color: "#fff", fontSize: 12.5, fontWeight: 700, zIndex: 60,
            boxShadow: "0 10px 28px rgba(11,53,42,.35)",
          }} className="px-4 py-2.5 rounded-full whitespace-nowrap">{toast}</div>
        )}
      </div>
    </div>
  );
}
