import type { ReactNode } from 'react';
import { SCENE_LABEL, type Scene } from '../lib/scene.ts';

// Clear, flat pictures for chapters, drawn in code (no image files). Each is 320 x 120 and made of a few bold shapes so it reads at a glance.

function Sky({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill={`url(#${id})`} />
    </>
  );
}

const Sun = ({ x, y, r, c = '#ffd45e' }: { x: number; y: number; r: number; c?: string }) => (
  <>
    <circle cx={x} cy={y} r={r * 1.7} fill={c} opacity=".25" />
    <circle cx={x} cy={y} r={r} fill={c} />
  </>
);

const Star = ({ x, y, s = 1, c = '#fff6c9' }: { x: number; y: number; s?: number; c?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2 Z" fill={c} />
);

const Cloud = ({ x, y, s = 1, c = '#fff' }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={c} opacity=".92">
    <ellipse cx="0" cy="0" rx="20" ry="8" />
    <ellipse cx="-10" cy="-6" rx="11" ry="9" />
    <ellipse cx="8" cy="-8" rx="13" ry="10" />
  </g>
);

const Sheep = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-9" y="6" width="3" height="9" rx="1.5" fill="#3b3b3b" />
    <rect x="5" y="6" width="3" height="9" rx="1.5" fill="#3b3b3b" />
    <ellipse cx="0" cy="2" rx="14" ry="10" fill="#fff" />
    <circle cx="-8" cy="-4" r="6" fill="#fff" />
    <circle cx="6" cy="-5" r="6" fill="#fff" />
    <ellipse cx="16" cy="0" rx="6" ry="5.5" fill="#3b3b3b" />
  </g>
);

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 Q3 -22 0 -42" stroke="#6b4a2b" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[-60, -30, 0, 30, 60].map((a) => (
        <path key={a} transform={`translate(0 -42) rotate(${a})`} d="M0 0 Q4 -16 0 -28 Q-6 -16 0 0 Z" fill="#3f7d4a" />
      ))}
    </g>
  );
}

const Wave = ({ y, c, o = 1, ph = 0 }: { y: number; c: string; o?: number; ph?: number }) => (
  <path
    d={`M${-20 + ph} ${y} q20 -9 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V120 H${-20 + ph} Z`}
    fill={c}
    opacity={o}
  />
);

const SCENES_DRAW: Record<Scene, () => ReactNode> = {
  creation: () => (
    <>
      <Sky id="cr" top="#16275c" bottom="#f6b756" />
      {[[30, 22], [70, 40], [250, 18], [290, 44], [120, 14], [205, 36]].map(([x, y]) => <Star key={x} x={x} y={y} s={0.8} />)}
      <Sun x={160} y={72} r={26} />
      <path d="M0 96 Q80 72 160 90 T320 84 V120 H0 Z" fill="#3f9b57" />
      <path d="M0 108 Q90 96 170 108 T320 104 V120 H0 Z" fill="#2c7f8f" />
    </>
  ),
  garden: () => (
    <>
      <Sky id="ga" top="#bfe6d4" bottom="#f4f1c8" />
      <path d="M0 96 Q100 80 200 94 T320 90 V120 H0 Z" fill="#6fba68" />
      <path d="M146 100 L150 56 L170 56 L174 100 Z" fill="#7a5130" />
      <circle cx="160" cy="40" r="34" fill="#2f8a4b" />
      <circle cx="136" cy="52" r="20" fill="#3a9b57" />
      <circle cx="186" cy="50" r="22" fill="#3a9b57" />
      {[[146, 36], [172, 28], [182, 52], [138, 54], [160, 52]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#e0453a" />)}
      <path d="M246 104 q14 -2 12 -12 q-2 -8 6 -8" stroke="#3e8e3e" strokeWidth="5" fill="none" strokeLinecap="round" />
    </>
  ),
  flood: () => (
    <>
      <Sky id="fl" top="#7d93ad" bottom="#d9e4ef" />
      {['#e5483b', '#f19a3a', '#f4d44b', '#5bb765', '#4a8fd6', '#7b5cc4'].map((c, i) => <path key={c} d={`M30 98 A130 130 0 0 1 290 98`} transform={`translate(0 ${i * 4}) `} stroke={c} strokeWidth="4" fill="none" opacity=".85" />)}
      <Cloud x={60} y={22} s={1.1} c="#eef2f7" />
      <Cloud x={262} y={20} s={0.9} c="#eef2f7" />
      <path d="M100 86 H220 L204 106 H116 Z" fill="#8a5a33" />
      <rect x="140" y="62" width="40" height="24" fill="#b27b4a" />
      <path d="M134 62 L160 44 L186 62 Z" fill="#7a4a28" />
      <rect x="153" y="70" width="14" height="10" fill="#f6e7b4" />
      <Wave y={100} c="#3d77b5" />
      <Wave y={110} c="#2d5f9b" ph={20} />
    </>
  ),
  mountain: () => (
    <>
      <Sky id="mo" top="#f7b98a" bottom="#bcd9ef" />
      <Sun x={262} y={30} r={14} c="#fff1b0" />
      <path d="M20 108 L120 30 L182 78 L214 56 L304 108 Z" fill="#8c93a8" />
      <path d="M60 108 L160 18 L262 108 Z" fill="#6c7490" />
      <path d="M160 18 L138 38 L152 34 L160 44 L170 34 L182 38 Z" fill="#fff" />
      <path d="M0 106 Q160 92 320 106 V120 H0 Z" fill="#5f9c58" />
      {[110, 124, 138, 152, 168, 182, 196, 210].map((x, i) => <circle key={x} cx={x} cy={110 - (i % 2) * 2} r="3.5" fill="#3b3b4a" />)}
    </>
  ),
  sea: () => (
    <>
      <Sky id="se" top="#8cc6ee" bottom="#e7f4fb" />
      <Sun x={262} y={34} r={14} />
      <Wave y={84} c="#4b9fd8" />
      <path d="M100 82 H220 L200 100 H120 Z" fill="#8a5a33" />
      <rect x="158" y="24" width="4" height="58" fill="#5b3b20" />
      <path d="M164 26 Q214 44 206 78 H164 Z" fill="#fff" />
      <path d="M156 34 Q122 48 130 76 H156 Z" fill="#f6e7c4" />
      <Wave y={98} c="#2f7fc0" ph={12} />
      <Wave y={110} c="#1f629f" ph={30} />
    </>
  ),
  shepherd: () => (
    <>
      <Sky id="sh" top="#9bd2f0" bottom="#e9f6e1" />
      <Cloud x={70} y={26} s={1.1} />
      <Cloud x={250} y={36} s={0.8} />
      <path d="M0 84 Q80 60 170 82 T320 74 V120 H0 Z" fill="#7cc46b" />
      <path d="M0 102 Q120 86 320 100 V120 H0 Z" fill="#5aa853" />
      <Sheep x={70} y={96} />
      <Sheep x={118} y={104} s={0.85} />
      <Sheep x={196} y={98} />
      <path d="M262 108 V50 Q262 38 274 38 Q282 38 282 46" stroke="#7a5130" strokeWidth="5" fill="none" strokeLinecap="round" />
    </>
  ),
  desert: () => (
    <>
      <Sky id="de" top="#f9c06b" bottom="#fde9b8" />
      <Sun x={240} y={44} r={22} c="#ffe08a" />
      <path d="M0 92 Q70 62 150 88 T320 80 V120 H0 Z" fill="#e8b25e" />
      <path d="M0 106 Q110 84 220 104 T320 98 V120 H0 Z" fill="#d49a43" />
      <Palm x={64} y={96} />
    </>
  ),
  city: () => (
    <>
      <Sky id="ci" top="#3c4a86" bottom="#f1b27c" />
      <Star x={44} y={22} s={0.8} />
      <Star x={270} y={30} s={0.8} />
      <rect x="40" y="52" width="240" height="60" fill="#b99a6a" />
      {[40, 80, 120, 200, 240, 280].map((x) => <rect key={x} x={x - 8} y="44" width="14" height="10" fill="#b99a6a" />)}
      <rect x="22" y="30" width="34" height="82" fill="#a98a5a" />
      <rect x="264" y="30" width="34" height="82" fill="#a98a5a" />
      {[22, 34, 46].map((x) => <rect key={x} x={x} y="22" width="8" height="10" fill="#a98a5a" />)}
      {[264, 276, 288].map((x) => <rect key={x} x={x} y="22" width="8" height="10" fill="#a98a5a" />)}
      <path d="M132 112 V80 A28 28 0 0 1 188 80 V112 Z" fill="#4a3a28" />
      <path d="M142 112 V82 A18 18 0 0 1 178 82 V112 Z" fill="#f6d27a" />
    </>
  ),
  cross: () => (
    <>
      <Sky id="cs" top="#3a2a5c" bottom="#f08a4b" />
      <path d="M0 100 Q160 78 320 100 V120 H0 Z" fill="#2b2230" />
      <rect x="74" y="42" width="8" height="56" fill="#1b1520" />
      <rect x="62" y="52" width="32" height="7" fill="#1b1520" />
      <rect x="238" y="42" width="8" height="56" fill="#1b1520" />
      <rect x="226" y="52" width="32" height="7" fill="#1b1520" />
      <rect x="154" y="22" width="12" height="78" fill="#120d16" />
      <rect x="136" y="38" width="48" height="10" fill="#120d16" />
    </>
  ),
  tomb: () => (
    <>
      <Sky id="tm" top="#f6a6a0" bottom="#ffe9a8" />
      <Sun x={250} y={78} r={20} c="#fff1b0" />
      <path d="M0 96 Q120 76 320 98 V120 H0 Z" fill="#6aa65c" />
      <path d="M70 110 V70 Q70 30 130 30 Q190 30 190 70 V110 Z" fill="#9a9488" />
      <path d="M104 110 V78 Q104 56 130 56 Q156 56 156 78 V110 Z" fill="#2a2524" />
      <circle cx="208" cy="90" r="22" fill="#b3ad9f" />
      <circle cx="208" cy="90" r="22" fill="none" stroke="#8d8779" strokeWidth="3" />
    </>
  ),
  manger: () => (
    <>
      <Sky id="mg" top="#0f1d4a" bottom="#3a4f92" />
      {[[40, 30], [90, 60], [260, 28], [292, 62], [60, 84], [230, 70]].map(([x, y]) => <Star key={x} x={x} y={y} s={0.6} />)}
      <circle cx="160" cy="34" r="26" fill="#ffe27a" opacity=".25" />
      <Star x={160} y={34} s={2.4} c="#ffe27a" />
      <path d="M96 112 V74 L160 50 L224 74 V112 Z" fill="#8a5a33" />
      <path d="M86 76 L160 44 L234 76 Z" fill="#a8723f" />
      <path d="M126 112 V84 H194 V112 Z" fill="#2a1f18" />
      <path d="M132 104 H188 L182 96 H138 Z" fill="#e3b85a" />
      <ellipse cx="160" cy="95" rx="12" ry="5" fill="#f6efe0" />
    </>
  ),
  bread: () => (
    <>
      <rect width="320" height="120" fill="#f3e2c0" />
      <rect y="86" width="320" height="34" fill="#c49a64" />
      {[[70, 66], [122, 70]].map(([x, y]) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx="30" ry="17" fill="#d99a4a" />
          <path d={`M${x - 14} ${y - 8} q6 8 0 14 M${x} ${y - 10} q6 10 0 18 M${x + 14} ${y - 8} q6 8 0 14`} stroke="#a96a22" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <path d="M186 66 Q216 44 252 66 Q216 88 186 66 Z" fill="#5aa0c8" />
      <path d="M252 66 L274 50 L274 82 Z" fill="#4687ad" />
      <circle cx="204" cy="62" r="3" fill="#fff" />
      <path d="M284 40 H312 Q312 66 298 70 Q284 66 284 40 Z" fill="#b2323f" />
      <rect x="295" y="70" width="6" height="14" fill="#b2323f" />
      <rect x="288" y="84" width="20" height="5" rx="2" fill="#b2323f" />
    </>
  ),
  tablets: () => (
    <>
      <Sky id="tb" top="#9bb3d6" bottom="#e6eef8" />
      <Cloud x={46} y={28} s={1} />
      <Cloud x={276} y={22} s={0.9} />
      {[104, 170].map((x) => (
        <g key={x}>
          <path d={`M${x} 106 V44 A23 23 0 0 1 ${x + 46} 44 V106 Z`} fill="#c9c2b4" />
          <path d={`M${x} 106 V44 A23 23 0 0 1 ${x + 46} 44 V106 Z`} fill="none" stroke="#8b8576" strokeWidth="3" />
          {[48, 62, 76, 90].map((y) => <rect key={y} x={x + 9} y={y} width="28" height="4" rx="2" fill="#6f6a5c" />)}
        </g>
      ))}
    </>
  ),
  crown: () => (
    <>
      <Sky id="cw" top="#3b1f5e" bottom="#7d4aa0" />
      {[[40, 26], [280, 30], [70, 84], [262, 84]].map(([x, y]) => <Star key={x} x={x} y={y} s={0.7} />)}
      <path d="M96 88 L84 40 L124 62 L160 28 L196 62 L236 40 L224 88 Z" fill="#f2bf2f" />
      <rect x="96" y="88" width="128" height="14" rx="4" fill="#d89c13" />
      {[[84, 40], [160, 28], [236, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#e5483b" />)}
      {[124, 160, 196].map((x) => <circle key={x} cx={x} cy="95" r="4" fill="#4a8fd6" />)}
    </>
  ),
  battle: () => (
    <>
      <Sky id="bt" top="#5a2a2a" bottom="#e98a4c" />
      <path d="M0 102 Q160 88 320 102 V120 H0 Z" fill="#2c1c1c" />
      <path d="M160 16 L222 30 V68 Q222 98 160 112 Q98 98 98 68 V30 Z" fill="#8a96a8" stroke="#586172" strokeWidth="4" />
      <path d="M160 26 L212 37 V68 Q212 91 160 103 Z" fill="#a8b4c4" />
      <path d="M156 38 H164 V92 H156 Z M138 58 H182 V66 H138 Z" fill="#c4372d" />
      <path d="M56 96 L120 26" stroke="#d6dde6" strokeWidth="6" strokeLinecap="round" />
      <path d="M264 96 L200 26" stroke="#d6dde6" strokeWidth="6" strokeLinecap="round" />
      <path d="M50 102 L64 90 M270 102 L256 90" stroke="#7a5130" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  vine: () => (
    <>
      <Sky id="vn" top="#fbe3a0" bottom="#fff4d2" />
      <path d="M0 98 Q160 84 320 98 V120 H0 Z" fill="#cfa24a" />
      {[40, 66, 92].map((x) => (
        <g key={x}>
          <path d={`M${x} 106 Q${x - 3} 74 ${x} 44`} stroke="#b98a28" strokeWidth="3" fill="none" />
          {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={x + (i % 2 ? 5 : -5)} cy={52 + i * 9} rx="3.2" ry="6" fill="#e0b13d" transform={`rotate(${i % 2 ? 25 : -25} ${x} ${52 + i * 9})`} />)}
        </g>
      ))}
      <path d="M170 24 Q220 8 270 24" stroke="#6b8f3a" strokeWidth="4" fill="none" />
      <path d="M190 20 Q200 40 214 30 Q210 14 190 20 Z M240 18 Q250 38 264 28 Q258 12 240 18 Z" fill="#4f9a4b" />
      {[[206, 52], [220, 52], [213, 64], [200, 64], [226, 64], [207, 76], [220, 76], [213, 88]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7" fill="#6b3a8c" />)}
    </>
  ),
  dove: () => (
    <>
      <Sky id="dv" top="#9ed0f0" bottom="#eaf6fd" />
      <Cloud x={52} y={30} s={1.1} />
      <Cloud x={270} y={26} s={0.9} />
      <Wave y={92} c="#6fb2e2" />
      <Wave y={104} c="#4a95d0" ph={16} />
      <path d="M118 52 Q146 24 194 34 Q178 50 196 66 Q160 60 140 74 Q116 70 118 52 Z" fill="#fff" stroke="#c9d6e2" strokeWidth="2" />
      <path d="M150 46 Q168 12 214 14 Q194 34 190 52 Z" fill="#f4f8fc" stroke="#c9d6e2" strokeWidth="2" />
      <circle cx="124" cy="48" r="9" fill="#fff" stroke="#c9d6e2" strokeWidth="2" />
      <path d="M115 48 L102 52 L115 54 Z" fill="#f2a33a" />
      <circle cx="122" cy="46" r="1.8" fill="#222" />
      <path d="M100 56 Q84 64 74 58" stroke="#5a8a3a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M86 64 q-4 -8 4 -10 q6 4 -4 10 Z M76 58 q-6 -2 -4 -9 q8 0 4 9 Z" fill="#6ab04c" />
    </>
  ),
  fire: () => (
    <>
      <Sky id="fi" top="#1b1530" bottom="#4a2a3a" />
      {[[40, 30], [280, 40], [70, 80], [250, 84]].map(([x, y]) => <Star key={x} x={x} y={y} s={0.6} />)}
      <circle cx="160" cy="72" r="46" fill="#ff9a3a" opacity=".22" />
      <path d="M160 10 Q196 46 190 76 Q188 104 160 108 Q132 104 130 76 Q126 56 146 40 Q144 58 156 62 Q150 36 160 10 Z" fill="#f2552c" />
      <path d="M160 36 Q184 62 180 82 Q178 102 160 104 Q142 102 140 82 Q140 66 152 56 Q152 68 160 70 Q156 52 160 36 Z" fill="#ff9a2e" />
      <path d="M160 64 Q174 78 170 90 Q168 100 160 101 Q152 100 150 90 Q150 80 160 64 Z" fill="#ffe27a" />
    </>
  ),
  harp: () => (
    <>
      <Sky id="hp" top="#5b4a9c" bottom="#b9a6e8" />
      {[[40, 26], [280, 30], [262, 88], [54, 90]].map(([x, y]) => <Star key={x} x={x} y={y} s={0.7} />)}
      <path d="M118 104 Q104 40 140 22 Q184 18 196 44 Q200 70 188 104" stroke="#e0a63a" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M118 104 H196" stroke="#e0a63a" strokeWidth="9" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${128 + i * 11} ${102} L${136 + i * 9} ${28 + i * 5}`} stroke="#fff6d6" strokeWidth="2" />)}
    </>
  ),
  heart: () => (
    <>
      <Sky id="ht" top="#ffd6dc" bottom="#fff1ee" />
      {[[50, 30, 0.9], [270, 26, 0.7], [250, 90, 0.6], [66, 88, 0.6]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 8 C-14 -4 -10 -14 0 -8 C10 -14 14 -4 0 8 Z" fill="#f08aa0" />)}
      <path d="M160 100 C84 56 98 12 140 22 Q154 26 160 40 Q166 26 180 22 C222 12 236 56 160 100 Z" fill="#d93a58" />
      <path d="M120 38 Q126 28 138 30" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".6" />
    </>
  ),
  letter: () => (
    <>
      <rect width="320" height="120" fill="#efe0bd" />
      <rect y="92" width="320" height="28" fill="#c7a46a" />
      <path d="M96 30 H224 V90 H96 Z" fill="#fffaf0" stroke="#c9b68a" strokeWidth="3" />
      <path d="M96 30 L160 66 L224 30" fill="none" stroke="#c9b68a" strokeWidth="3" />
      <circle cx="160" cy="66" r="12" fill="#b2323f" />
      <path d="M160 60 L162 65 L167 66 L163 69 L164 74 L160 71 L156 74 L157 69 L153 66 L158 65 Z" fill="#f6d3d6" />
      <path d="M250 100 L270 54" stroke="#7a5130" strokeWidth="3" strokeLinecap="round" />
      <path d="M270 54 Q290 40 296 26 Q278 34 270 54 Z" fill="#f4f1ea" stroke="#c9c2b4" strokeWidth="1.5" />
    </>
  ),
  heaven: () => (
    <>
      <Sky id="hv" top="#ffe9a6" bottom="#fff8e0" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M160 70 L${20 + i * 35} -10 L${35 + i * 35} -10 Z`} fill="#fff2b8" opacity=".6" />)}
      <path d="M0 104 Q160 90 320 104 V120 H0 Z" fill="#bfe3a8" />
      <path d="M100 112 V58 A60 60 0 0 1 220 58 V112 Z" fill="#fffdf4" stroke="#e6cf8a" strokeWidth="4" />
      <path d="M126 112 V62 A34 34 0 0 1 194 62 V112 Z" fill="#ffe27a" />
      <path d="M160 28 V112" stroke="#e6cf8a" strokeWidth="3" />
      <rect x="84" y="50" width="16" height="62" fill="#f6efd6" stroke="#e6cf8a" strokeWidth="3" />
      <rect x="220" y="50" width="16" height="62" fill="#f6efd6" stroke="#e6cf8a" strokeWidth="3" />
    </>
  ),
  lamp: () => (
    <>
      <Sky id="lp" top="#2a2438" bottom="#4a3a52" />
      <circle cx="160" cy="58" r="52" fill="#ffcf5a" opacity=".2" />
      <path d="M160 6 Q180 30 176 46 Q172 58 160 58 Q148 58 144 46 Q142 32 160 6 Z" fill="#ff9a2e" />
      <path d="M160 26 Q170 40 168 48 Q166 54 160 54 Q154 54 152 48 Q152 40 160 26 Z" fill="#ffe27a" />
      <path d="M118 70 H196 Q196 98 160 100 Q122 98 118 70 Z" fill="#d89a2e" />
      <path d="M196 74 Q226 72 224 90 Q222 98 204 92" stroke="#d89a2e" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M118 72 Q104 66 96 74 Q108 76 118 82 Z" fill="#d89a2e" />
      <rect x="134" y="98" width="52" height="8" rx="4" fill="#b87d1c" />
      <path d="M150 70 V58 H170 V70 Z" fill="#c68a22" />
    </>
  ),
  scroll: () => (
    <>
      <Sky id="sc" top="#c9d9ee" bottom="#f2f5fb" />
      <rect x="70" y="26" width="180" height="70" fill="#fbf1d6" stroke="#cdb67a" strokeWidth="3" />
      <rect x="60" y="20" width="14" height="82" rx="7" fill="#c79a4a" />
      <rect x="246" y="20" width="14" height="82" rx="7" fill="#c79a4a" />
      {[40, 52, 64, 76].map((y, i) => <rect key={y} x="92" y={y} width={i === 3 ? 90 : 136} height="5" rx="2.5" fill="#9a8a62" />)}
    </>
  ),
};

/** The picture for a chapter's scene. Decorative, with a plain description for screen readers. */
export function ChapterIllustration({ scene, className = '' }: { scene: Scene; className?: string }) {
  return (
    <svg viewBox="0 0 320 120" role="img" aria-label={SCENE_LABEL[scene]} preserveAspectRatio="xMidYMid slice" className={`block w-full ${className}`}>
      {SCENES_DRAW[scene]()}
    </svg>
  );
}
