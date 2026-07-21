/* ============================================================
   대학교 도서관 좌석예약 — 웹 버전 (PC + 모바일 반응형)
   ------------------------------------------------------------
   노트 반영 사항
   1. 사이트맵  : 홈 › 건물 › 층 › 구역(구조도) › 좌석(배치도)
   2. 브레드크럼 : 항상 상단 고정, 어느 단계든 클릭으로 즉시 점프
      + 형제 탭(층/구역)으로 뒤로가기 없이 바로 전환
   3. 레이어 맵핑: 층별 구역 구조도 → 좌석배치도 (잔여/총 좌석 미리 표시)
   4. 사이드 패널: 좌석 선택·예약은 패널에서 처리 → 페이지 이동 X
   ------------------------------------------------------------
   ※ 실제 서비스에서는 React Router로 URL 단위 라우팅을 권장:
      /            → 홈(캠퍼스 현황)
      /:building   → 층별 구조도
      /:building/:floor        → 구역 구조도
      /:building/:floor/:zone  → 좌석배치도
      → 브라우저 뒤로가기/앞으로가기가 자연스럽게 동작
      (아티팩트 환경 제약으로 여기서는 state로 시뮬레이션)
   ============================================================ */

import { useState, useEffect, useMemo } from "react";
import {
  Home, ChevronRight, Clock, MapPin, LogOut, User,
  Armchair, Info, RotateCcw, X, CalendarCheck,
} from "lucide-react";

/* ---------- 디자인 토큰 ---------- */
const C = {
  green950: "#0B352A",
  green800: "#14523F",
  green600: "#1E7A5A",
  leaf:     "#57B98B",
  leafSoft: "#E4F3EA",
  amber:    "#E29B3B",
  amberSoft:"#FCF1DE",
  ink:      "#1A2721",
  sub:      "#61716A",
  line:     "#E1E8E3",
  bg:       "#F3F6F4",
  card:     "#FFFFFF",
  used:     "#C9D3CD",
  usedSoft: "#EDF1EE",
  red:      "#D25A48",
};
const FONT = `'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Noto Sans KR', 'Malgun Gothic', sans-serif`;

/* ---------- 데이터 (성균관대학교 열람실 · 실제 좌석수 반영) ----------
   total = 전체 좌석, used = 사용 중 → 잔여 = total - used            */
const BUILDINGS = [
  { id: "central", name: "중앙학술정보관", tag: "본관",       floors: ["1F", "3F"] },
  { id: "biz",     name: "경영관",         tag: "서울 캠퍼스", floors: ["B1F"] },
];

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

/* 좌석 수에 따른 배치도 열(column) 개수 */
const colsFor = (t) => (t <= 12 ? 4 : t <= 24 ? 6 : t <= 60 ? 8 : t <= 130 ? 12 : 16);

/* ---------- 좌석 상태 생성 (시드 고정 → 화면 간 일관성) ---------- */
function seededRng(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += h << 13; h ^= h >>> 7; h += h << 3; h ^= h >>> 17; h += h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
}
function getSeats(bId, floor, zone) {
  const rnd = seededRng(`${bId}/${floor}/${zone.id}`);
  const total = zone.total, used = zone.used;
  // 전체 좌석 중 정확히 `used`개를 무작위(시드 고정)로 사용 중 처리
  const idx = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const usedSet = new Set(idx.slice(0, used));
  const seats = [];
  for (let i = 0; i < total; i++) {
    const isUsed = usedSet.has(i);
    seats.push({ no: i + 1, status: isUsed ? "used" : "free", remain: isUsed ? Math.round(15 + rnd() * 165) : 0 });
  }
  return seats;
}
const zoneStat = (bId, floor, zone) => ({ free: zone.total - zone.used, total: zone.total });
const floorStat = (bId, floor) => {
  const L = layoutOf(bId, floor);
  return L.zones.reduce((a, z) => {
    const s = zoneStat(bId, floor, z);
    return { free: a.free + s.free, total: a.total + s.total };
  }, { free: 0, total: 0 });
};
const buildingStat = (b) =>
  b.floors.reduce((a, f) => {
    const s = floorStat(b.id, f);
    return { free: a.free + s.free, total: a.total + s.total };
  }, { free: 0, total: 0 });

const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

/* ---------- 공용 소품 ---------- */
function OccupancyBar({ free, total, height = 6 }) {
  const p = total ? free / total : 0;
  const color = p > 0.4 ? C.green600 : p > 0.15 ? C.amber : C.red;
  return (
    <div style={{ background: C.usedSoft, borderRadius: 99, height }} className="w-full overflow-hidden">
      <div style={{ width: `${p * 100}%`, background: color, height: "100%", borderRadius: 99, transition: "width .3s" }} />
    </div>
  );
}
function Badge({ children, tone = "leaf" }) {
  const map = {
    leaf:  { bg: C.leafSoft,  fg: C.green800 },
    amber: { bg: C.amberSoft, fg: "#8A5A14" },
    gray:  { bg: C.usedSoft,  fg: C.sub },
  }[tone];
  return (
    <span style={{ background: map.bg, color: map.fg, fontSize: 11, fontWeight: 700 }}
      className="px-2 py-0.5 rounded-full whitespace-nowrap">{children}</span>
  );
}

/* ============================================================ */
export default function App() {
  /* path = 현재 위치 (React Router라면 URL 파라미터에 해당) */
  const [path, setPath] = useState({ b: null, f: null, z: null });
  const [picked, setPicked] = useState(null);          // 선택한 좌석 번호
  const [mySeat, setMySeat] = useState(null);          // { b,f,z,no, remain }
  const [toast, setToast] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);   // 모바일 하단 시트

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const on = () => setIsMobile(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const building = BUILDINGS.find(b => b.id === path.b) || null;
  const layout   = building && path.f ? layoutOf(path.b, path.f) : null;
  const zone     = layout && path.z ? layout.zones.find(z => z.id === path.z) : null;
  const seats    = useMemo(() => (zone ? getSeats(path.b, path.f, zone) : []), [path.b, path.f, zone]);

  const go = (next) => { setPath(next); setPicked(null); setSheetOpen(false); };

  const reserve = () => {
    if (picked == null) return;
    setMySeat({ b: path.b, f: path.f, z: path.z, zName: zone.label, no: picked, remain: 240 });
    setPicked(null); setSheetOpen(false);
    setToast(`${building.name} ${path.f} ${zone.label} ${picked}번 좌석이 예약되었습니다.`);
  };
  const release = () => { setMySeat(null); setToast("좌석을 반납했습니다."); };

  const isMine = (no) =>
    mySeat && mySeat.b === path.b && mySeat.f === path.f && mySeat.z === path.z && mySeat.no === no;

  /* ---------- 브레드크럼 (노트 2번: 어디 있는지 항상 표시 + 즉시 점프) ---------- */
  const Crumb = () => {
    const item = (label, onClick, active) => (
      <button onClick={onClick} disabled={active}
        style={{ color: active ? C.ink : C.sub, fontWeight: active ? 800 : 600, fontSize: isMobile ? 13 : 14, fontFamily: FONT }}
        className={`px-1 ${active ? "" : "hover:underline"}`}>{label}</button>
    );
    return (
      <nav className="flex items-center flex-wrap gap-0.5" aria-label="현재 위치">
        <Home size={14} style={{ color: C.sub }} />
        {item("홈", () => go({ b: null, f: null, z: null }), !path.b)}
        {path.b && <><ChevronRight size={13} style={{ color: C.used }} />
          {item(building.name, () => go({ b: path.b, f: null, z: null }), !path.f)}</>}
        {path.f && <><ChevronRight size={13} style={{ color: C.used }} />
          {item(path.f, () => go({ b: path.b, f: path.f, z: null }), !path.z)}</>}
        {path.z && <><ChevronRight size={13} style={{ color: C.used }} />
          {item(`${zone.label} 좌석배치도`, () => {}, true)}</>}
      </nav>
    );
  };

  /* ---------- 형제 전환 탭 (노트: 다른 열람실로 뒤로가기 없이 바로 전환) ---------- */
  const SiblingTabs = () => {
    if (!path.b) return null;
    const tab = (label, active, onClick, sub) => (
      <button key={label} onClick={onClick}
        style={{
          fontFamily: FONT, fontSize: 13, fontWeight: 700,
          background: active ? C.green800 : C.card,
          color: active ? "#fff" : C.ink,
          border: `1px solid ${active ? C.green800 : C.line}`,
        }}
        className="px-3 py-1.5 rounded-full flex items-center gap-1.5 whitespace-nowrap">
        {label}
        {sub != null && (
          <span style={{ fontSize: 11, fontWeight: 700, color: active ? C.leaf : C.green600 }}>{sub}</span>
        )}
      </button>
    );
    return (
      <div className="flex gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
        {!path.f
          ? building.floors.map(f => { const s = floorStat(path.b, f);
              return tab(f, false, () => go({ b: path.b, f, z: null }), `${s.free}`); })
          : !path.z
            ? building.floors.map(f => tab(f, f === path.f, () => go({ b: path.b, f, z: null })))
            : layoutOf(path.b, path.f).zones.map(z => { const s = zoneStat(path.b, path.f, z);
                return tab(z.label, z.id === path.z, () => go({ b: path.b, f: path.f, z: z.id }), `${s.free}/${s.total}`); })}
      </div>
    );
  };

  /* ---------- 홈: 캠퍼스 전체 현황 ---------- */
  const HomeView = () => (
    <div>
      <h2 style={{ fontFamily: FONT, fontSize: isMobile ? 18 : 21, fontWeight: 800, color: C.ink }} className="mb-1">
        지금 어디에서 공부할까요?
      </h2>
      <p style={{ color: C.sub, fontSize: 13, fontFamily: FONT }} className="mb-4">
        건물을 선택하면 층 › 열람실 › 좌석 순서로 들어갑니다. 잔여 좌석은 실시간으로 표시돼요.
      </p>
      <div className={`grid gap-3 ${isMobile ? "grid-cols-1" : "grid-cols-2 xl:grid-cols-3"}`}>
        {BUILDINGS.map(b => {
          const s = buildingStat(b);
          return (
            <button key={b.id} onClick={() => go({ b: b.id, f: null, z: null })}
              style={{ background: C.card, border: `1px solid ${C.line}`, fontFamily: FONT }}
              className="text-left rounded-2xl p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>{b.name}</div>
                  <div style={{ fontSize: 12, color: C.sub }} className="flex items-center gap-1 mt-0.5">
                    <MapPin size={11} /> {b.tag} · {b.floors.length}개 층
                  </div>
                </div>
                <Badge tone={s.free / s.total > 0.4 ? "leaf" : s.free / s.total > 0.15 ? "amber" : "gray"}>
                  잔여 {s.free}석
                </Badge>
              </div>
              <OccupancyBar free={s.free} total={s.total} />
              <div style={{ fontSize: 11, color: C.sub }} className="mt-1.5">총 {s.total}석 중 이용 가능</div>
            </button>
          );
        })}
      </div>
    </div>
  );

  /* ---------- 건물: 단면도 (층·구역을 목록이 아닌 공간 그대로) ---------- */
  const BuildingView = () => {
    const floorsTop = [...building.floors].reverse(); // 위층 → 아래층
    const firstUnder = floorsTop.find(f => f.startsWith("B"));
    return (
      <div>
        <h2 style={{ fontFamily: FONT, fontSize: isMobile ? 17 : 20, fontWeight: 800, color: C.ink }} className="mb-1">
          {building.name} · 건물 단면도
        </h2>
        <p style={{ color: C.sub, fontSize: 12.5, fontFamily: FONT }} className="mb-3">
          층 이름을 누르면 층 구조도로, 단면도 속 열람실 블록을 누르면 좌석배치도로 바로 이동합니다.
          블록 너비는 좌석 수에 비례해요.
        </p>
        <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-3 sm:p-5">
          {/* 옥상선 */}
          <div style={{ borderTop: `3px solid ${C.green950}` }} className="mb-1.5 mx-12 sm:mx-16" />
          {floorsTop.map((f) => {
            const s = floorStat(path.b, f);
            const L = layoutOf(path.b, f);
            const under = f.startsWith("B");
            /* 층 단면: 구역 블록을 좌석 수 비례 폭으로 나란히 배치 */
            const totalSeats = L.zones.reduce((a, z) => a + z.total, 0);
            let acc = 0;
            const segs = [...L.zones]
              .sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y)
              .map(z => { const w = z.total / totalSeats * 100; const seg = { z, left: acc, width: w }; acc += w; return seg; });
            return (
              <div key={f}>
                {f === firstUnder && (
                  <div className="flex items-center gap-2 my-1.5">
                    <div style={{ flex: 1, borderTop: `2px dashed ${C.used}` }} />
                    <span style={{ fontSize: 10, fontWeight: 800, color: C.sub, fontFamily: FONT, letterSpacing: ".08em" }}>지면 GL</span>
                    <div style={{ flex: 1, borderTop: `2px dashed ${C.used}` }} />
                  </div>
                )}
                <div className="flex items-stretch gap-2 sm:gap-3 mb-1.5">
                  <button onClick={() => go({ b: path.b, f, z: null })}
                    title={`${f} 구역 구조도 보기`}
                    style={{
                      width: isMobile ? 42 : 54,
                      background: under ? C.usedSoft : C.leafSoft,
                      color: under ? C.sub : C.green800,
                      border: `1px solid ${under ? C.line : C.leaf}`,
                      fontWeight: 900, fontSize: isMobile ? 12 : 14, fontFamily: FONT,
                    }}
                    className="rounded-xl flex items-center justify-center shrink-0 hover:shadow-sm">
                    {f}
                  </button>
                  <div className="relative flex-1 rounded-xl"
                    style={{ height: isMobile ? 54 : 66, background: under ? "#EDEFEC" : "#F8FBF9", border: `1px solid ${C.line}` }}>
                    {segs.map(({ z, left, width }) => {
                      const zs = zoneStat(path.b, f, z);
                      const p = zs.free / zs.total;
                      return (
                        <button key={z.id} onClick={() => go({ b: path.b, f, z: z.id })}
                          title={`${f} ${z.label} (${z.desc}) · 잔여 ${zs.free}/${zs.total}석`}
                          style={{
                            position: "absolute", top: 5, bottom: 5,
                            left: `calc(${left}% + 3px)`, width: `calc(${width}% - 6px)`,
                            background: p > 0.4 ? C.leafSoft : p > 0.15 ? C.amberSoft : C.usedSoft,
                            border: `1.5px solid ${p > 0.4 ? C.leaf : p > 0.15 ? C.amber : C.used}`,
                            borderRadius: 8, fontFamily: FONT,
                          }}
                          className="flex flex-col items-center justify-center leading-tight hover:shadow-md transition-shadow">
                          <span style={{ fontWeight: 800, fontSize: isMobile ? 9.5 : 11.5, color: C.ink, textAlign: "center", lineHeight: 1.1, padding: "0 2px" }}>{z.label}</span>
                          <span style={{ fontSize: isMobile ? 9 : 10.5, fontWeight: 800, color: C.green800 }}>{zs.free}석</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="shrink-0 flex flex-col items-end justify-center" style={{ width: isMobile ? 54 : 84 }}>
                    <span style={{ fontSize: isMobile ? 11.5 : 13, fontWeight: 900, color: C.green800, fontFamily: FONT }}>{s.free}석</span>
                    <span style={{ fontSize: isMobile ? 9 : 10.5, color: C.sub, fontFamily: FONT }}>/ 총 {s.total}석</span>
                  </div>
                </div>
              </div>
            );
          })}
          {/* 범례 */}
          <div className="flex gap-3 mt-2" style={{ fontSize: 10.5, color: C.sub, fontFamily: FONT }}>
            <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.leafSoft, border: `1.5px solid ${C.leaf}`, borderRadius: 3, display: "inline-block" }} />여유</span>
            <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.amberSoft, border: `1.5px solid ${C.amber}`, borderRadius: 3, display: "inline-block" }} />혼잡</span>
            <span className="flex items-center gap-1"><i style={{ width: 9, height: 9, background: C.usedSoft, border: `1.5px solid ${C.used}`, borderRadius: 3, display: "inline-block" }} />만석 임박</span>
          </div>
        </div>
      </div>
    );
  };

  /* ---------- 층: 구역 구조도 (노트 3번: 레이어 맵핑) ---------- */
  const FloorPlanView = () => (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 style={{ fontFamily: FONT, fontSize: isMobile ? 16 : 19, fontWeight: 800, color: C.ink }}>
          {building.name} {path.f} · 층 구조도
        </h2>
        <span style={{ fontSize: 12, color: C.sub, fontFamily: FONT }} className="hidden sm:block">
          열람실을 클릭하면 좌석배치도로 이동
        </span>
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.line}` }}
        className="relative rounded-2xl w-full" >
        <div className="relative w-full" style={{ paddingTop: isMobile ? "88%" : "56%" }}>
          {layout.fixtures.map((fx, i) => (
            <div key={i} style={{
              position: "absolute", left: `${fx.rect.x}%`, top: `${fx.rect.y}%`,
              width: `${fx.rect.w}%`, height: `${fx.rect.h}%`,
              background: C.usedSoft, border: `1px dashed ${C.used}`,
              borderRadius: 10, color: C.sub, fontSize: 11, fontFamily: FONT,
            }} className="flex items-center justify-center">{fx.label}</div>
          ))}
          {layout.zones.map(z => {
            const s = zoneStat(path.b, path.f, z);
            const p = s.free / s.total;
            return (
              <button key={z.id} onClick={() => go({ b: path.b, f: path.f, z: z.id })}
                style={{
                  position: "absolute", left: `${z.rect.x}%`, top: `${z.rect.y}%`,
                  width: `${z.rect.w}%`, height: `${z.rect.h}%`,
                  background: p > 0.4 ? C.leafSoft : p > 0.15 ? C.amberSoft : C.usedSoft,
                  border: `1.5px solid ${p > 0.4 ? C.leaf : p > 0.15 ? C.amber : C.used}`,
                  borderRadius: 14, fontFamily: FONT,
                }}
                className="flex flex-col items-center justify-center gap-0.5 hover:shadow-md transition-shadow p-1">
                <span style={{ fontWeight: 800, fontSize: isMobile ? 13 : 15, color: C.ink }}>{z.label}</span>
                <span style={{ fontSize: isMobile ? 10 : 11, color: C.sub }}>{z.desc}</span>
                <span style={{ fontSize: isMobile ? 11 : 12, fontWeight: 800, color: C.green800 }}>
                  {s.free} / {s.total}석
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  /* ---------- 구역: 좌석배치도 ---------- */
  const seatColor = (st, mine, sel) => {
    if (mine) return { bg: C.amber, bd: C.amber, fg: "#fff" };
    if (sel)  return { bg: C.green800, bd: C.green800, fg: "#fff" };
    if (st === "free") return { bg: C.leafSoft, bd: C.leaf, fg: C.green800 };
    return { bg: C.usedSoft, bd: C.line, fg: C.used };
  };
  const SeatMapView = () => (
    <div>
      <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
        <h2 style={{ fontFamily: FONT, fontSize: isMobile ? 16 : 19, fontWeight: 800, color: C.ink }}>
          {zone.label} 좌석배치도 <span style={{ color: C.sub, fontWeight: 600, fontSize: 13 }}>· {zone.desc}</span>
        </h2>
        <div className="flex gap-3" style={{ fontSize: 11, color: C.sub, fontFamily: FONT }}>
          <span className="flex items-center gap-1"><i style={{ width: 10, height: 10, background: C.leafSoft, border: `1.5px solid ${C.leaf}`, borderRadius: 3, display: "inline-block" }} />이용 가능</span>
          <span className="flex items-center gap-1"><i style={{ width: 10, height: 10, background: C.usedSoft, border: `1.5px solid ${C.line}`, borderRadius: 3, display: "inline-block" }} />사용 중</span>
          <span className="flex items-center gap-1"><i style={{ width: 10, height: 10, background: C.amber, borderRadius: 3, display: "inline-block" }} />내 좌석</span>
        </div>
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-3 sm:p-5 overflow-x-auto">
        {(() => {
          const cols = colsFor(zone.total);
          const cell = zone.total > 130 ? (isMobile ? 26 : 32) : isMobile ? 30 : 38;
          const showTime = zone.total <= 130; // 대형 열람실은 시간 라벨 생략(혼잡)
          return (
            <div className="grid gap-1.5 sm:gap-2 mx-auto w-max"
              style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)` }}>
              {seats.map(s => {
                const mine = isMine(s.no);
                const sel = picked === s.no;
                const cc = seatColor(s.status, mine, sel);
                const clickable = s.status === "free" || mine;
                return (
                  <button key={s.no}
                    onClick={() => { if (!clickable) return; setPicked(sel ? null : s.no); if (isMobile) setSheetOpen(true); }}
                    title={s.status === "used" ? `사용 중 · 남은 시간 ${fmt(s.remain)}` : `${s.no}번 좌석`}
                    style={{
                      background: cc.bg, border: `1.5px solid ${cc.bd}`, color: cc.fg,
                      fontFamily: FONT, fontWeight: 800, fontSize: cell < 30 ? 9 : isMobile ? 10 : 11,
                      width: cell, height: cell, borderRadius: 7,
                      cursor: clickable ? "pointer" : "default",
                    }}
                    className="flex flex-col items-center justify-center leading-none gap-0.5">
                    {s.no}
                    {showTime && s.status === "used" && !mine && (
                      <span style={{ fontSize: isMobile ? 7 : 8, fontWeight: 600 }}>{fmt(s.remain)}</span>
                    )}
                    {mine && <span style={{ fontSize: 8 }}>MY</span>}
                  </button>
                );
              })}
            </div>
          );
        })()}
      </div>
    </div>
  );

  /* ---------- 사이드/시트 패널 (노트 2번: 페이지 이동 없이 예약 처리) ---------- */
  const Panel = ({ compact = false }) => {
    const pickedSeat = seats.find(s => s.no === picked);
    return (
      <div style={{ fontFamily: FONT }} className="flex flex-col gap-3">
        {/* 내 좌석 카드 */}
        <div style={{ background: mySeat ? C.amberSoft : C.card, border: `1px solid ${mySeat ? "#F0D9AE" : C.line}` }}
          className="rounded-2xl p-4">
          <div className="flex items-center gap-1.5 mb-1">
            <CalendarCheck size={14} style={{ color: mySeat ? "#8A5A14" : C.sub }} />
            <span style={{ fontSize: 12, fontWeight: 800, color: mySeat ? "#8A5A14" : C.sub }}>내 좌석</span>
          </div>
          {mySeat ? (
            <>
              <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>
                {BUILDINGS.find(b => b.id === mySeat.b).name} {mySeat.f} {mySeat.zName} {mySeat.no}번
              </div>
              <div style={{ fontSize: 12, color: C.sub }} className="flex items-center gap-1 mt-0.5">
                <Clock size={11} /> 남은 시간 {fmt(mySeat.remain)}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setMySeat(m => ({ ...m, remain: Math.min(m.remain + 120, 360) }))}
                  style={{ border: `1px solid ${C.line}`, background: C.card, color: C.ink, fontSize: 12, fontWeight: 700 }}
                  className="flex-1 py-2 rounded-xl flex items-center justify-center gap-1">
                  <RotateCcw size={12} /> 2시간 연장
                </button>
                <button onClick={release}
                  style={{ background: C.red, color: "#fff", fontSize: 12, fontWeight: 700 }}
                  className="flex-1 py-2 rounded-xl">반납하기</button>
              </div>
            </>
          ) : (
            <div style={{ fontSize: 12.5, color: C.sub }}>예약된 좌석이 없습니다. 좌석배치도에서 초록색 좌석을 선택하세요.</div>
          )}
        </div>

        {/* 선택 좌석 → 예약 */}
        {zone && (
          <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <Armchair size={14} style={{ color: C.green800 }} />
              <span style={{ fontSize: 12, fontWeight: 800, color: C.green800 }}>좌석 선택</span>
            </div>
            {pickedSeat ? (
              <>
                <div style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>
                  {building.name} {path.f} {zone.label} {pickedSeat.no}번
                </div>
                <div style={{ fontSize: 12, color: C.sub }} className="mt-0.5 mb-3">
                  기본 이용 4시간 · 최대 2회 연장
                </div>
                <button onClick={reserve}
                  style={{ background: C.green800, color: "#fff", fontWeight: 800, fontSize: 14 }}
                  className="w-full py-2.5 rounded-xl hover:opacity-90">이 좌석 예약하기</button>
              </>
            ) : (
              <div style={{ fontSize: 12.5, color: C.sub }}>
                배치도에서 좌석을 누르면 이곳에서 바로 예약할 수 있어요. 페이지가 이동하지 않으니 여러 좌석을 빠르게 비교해 보세요.
              </div>
            )}
          </div>
        )}

        {!compact && (
          <div style={{ background: C.card, border: `1px solid ${C.line}` }} className="rounded-2xl p-4">
            <div className="flex items-center gap-1.5 mb-1.5">
              <Info size={13} style={{ color: C.sub }} />
              <span style={{ fontSize: 12, fontWeight: 800, color: C.sub }}>이용 안내</span>
            </div>
            <ul style={{ fontSize: 12, color: C.sub, lineHeight: 1.7 }} className="list-disc pl-4">
              <li>퇴실 시 반드시 반납 처리를 해주세요.</li>
              <li>미사용 30분 경과 시 자동 반납됩니다.</li>
              <li>연장은 종료 1시간 전부터 가능합니다.</li>
            </ul>
          </div>
        )}
      </div>
    );
  };

  const main = !path.b ? <HomeView /> : !path.f ? <BuildingView /> : !path.z ? <FloorPlanView /> : <SeatMapView />;

  /* ============================ 렌더 ============================ */
  return (
    <div style={{ background: C.bg, minHeight: "100vh", fontFamily: FONT }}>
      {/* 헤더 */}
      <header style={{ background: C.green950 }} className="px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div style={{ background: C.leaf, width: 30, height: 30, borderRadius: 9, color: C.green950, fontWeight: 900, fontSize: 15 }}
            className="flex items-center justify-center">書</div>
          <div>
            <div style={{ color: "#fff", fontWeight: 800, fontSize: 15, letterSpacing: "-0.01em" }}>성균관대학교 도서관</div>
            <div style={{ color: C.leaf, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em" }}>좌석예약 SEAT RESERVATION</div>
          </div>
        </div>
        <div className="flex items-center gap-3" style={{ color: "#CFE5DA", fontSize: 12.5, fontWeight: 600 }}>
          <span className="hidden sm:flex items-center gap-1"><User size={13} /> 2024123456 김한빛</span>
          <button className="flex items-center gap-1 hover:opacity-80"><LogOut size={13} /><span className="hidden sm:inline">로그아웃</span></button>
        </div>
      </header>

      {/* 브레드크럼 + 형제 탭 — 항상 상단 고정 (스크롤 최소화) */}
      <div style={{ background: C.card, borderBottom: `1px solid ${C.line}`, position: "sticky", top: 0, zIndex: 30 }}
        className="px-4 sm:px-6 py-2.5 flex flex-col gap-2">
        <Crumb />
        <SiblingTabs />
      </div>

      {/* 본문 */}
      <div className="px-4 sm:px-6 py-4 sm:py-5 max-w-7xl mx-auto">
        {isMobile ? (
          <div className="flex flex-col gap-4 pb-28">
            {main}
            {!zone && <Panel compact />}
          </div>
        ) : (
          <div className="grid gap-5" style={{ gridTemplateColumns: "minmax(0,1fr) 300px" }}>
            <div>{main}</div>
            <aside style={{ position: "sticky", top: 88, alignSelf: "start" }}><Panel /></aside>
          </div>
        )}
      </div>

      {/* 모바일: 좌석 선택 하단 시트 */}
      {isMobile && zone && (
        <div style={{
          position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40,
          background: C.card, borderTop: `1px solid ${C.line}`,
          borderRadius: "18px 18px 0 0", boxShadow: "0 -8px 30px rgba(20,40,32,.12)",
          transform: sheetOpen || picked != null ? "translateY(0)" : "translateY(calc(100% - 58px))",
          transition: "transform .25s ease",
        }}>
          <button onClick={() => setSheetOpen(o => !o)} className="w-full flex flex-col items-center pt-2 pb-1">
            <div style={{ width: 36, height: 4, borderRadius: 99, background: C.used }} />
            <div style={{ fontSize: 12, fontWeight: 800, color: C.green800 }} className="mt-1.5">
              {picked ? `${zone.label} ${picked}번 선택됨` : "내 좌석 · 예약 패널"}
            </div>
          </button>
          <div className="px-4 pb-5 pt-1"><Panel compact /></div>
        </div>
      )}

      {/* 토스트 */}
      {toast && (
        <div style={{
          position: "fixed", bottom: isMobile ? 76 : 24, left: "50%", transform: "translateX(-50%)",
          background: C.green950, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: FONT,
          zIndex: 60, boxShadow: "0 10px 30px rgba(11,53,42,.35)",
        }} className="px-4 py-2.5 rounded-full flex items-center gap-2 whitespace-nowrap">
          {toast}
          <button onClick={() => setToast(null)}><X size={13} /></button>
        </div>
      )}
    </div>
  );
}
