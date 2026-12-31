/**
 * Suzie Pixel Studio — die-cut sticker family.
 *
 * Every sticker is drawn on a 200×200 artboard from three parts:
 *   cut  – silhouette paths. Repeated behind the art three times: a thick ink line around the drawing,
 *          the white vinyl border, and an ink edge where the sticker was cut.
 *   art  – flat colour artwork.
 *   face – shared eyes / cheeks / smile so the whole family has one expression.
 *
 *   npm run art:stickers  →  public/stickers/*.svg, and public/stickers/png/*.png for emails
 */
import { mkdirSync, writeFileSync } from "node:fs";

export const C = {
  cobalt: "#A9C2FF", ink: "#211D16", lav: "#E2D8FC", lavDeep: "#C6B5F5", butter: "#FFE494", butterDeep: "#FFCD6B",
  coral: "#FFAE8A", coralDeep: "#F98F66", pink: "#FFD6E0", pinkDeep: "#FFB3C6", mint: "#D2F0CB", mintDeep: "#9AD894",
  peach: "#FFE6D6", wood: "#FFE2BF", paper: "#FFFFFF", line: "#E8DFCD", sky: "#C5D6FF", brown: "#E9B98F", brownDeep: "#CF9566",
};

const face = (x, y, { s = 1, gap = 15, smile = "open", cheeks = true, look = 0 } = {}) => {
  const e = (cx) =>
    `<ellipse cx="${cx}" cy="${y}" rx="${4.6 * s}" ry="${6 * s}" fill="${C.ink}"/><circle cx="${cx + 1.6 * s}" cy="${y - 2.3 * s}" r="${1.7 * s}" fill="#fff"/>`;
  const mouth =
    smile === "open"
      ? `<path d="M${x - 7 * s} ${y + 7 * s}q${7 * s} ${3 * s} ${14 * s} 0q${-1.5 * s} ${10 * s} ${-7 * s} ${10 * s}t${-7 * s} ${-10 * s}z" fill="${C.ink}"/><path d="M${x - 3.6 * s} ${y + 14.6 * s}q${3.6 * s} ${-3.4 * s} ${7.2 * s} 0q${-3.6 * s} ${3.6 * s} ${-7.2 * s} 0z" fill="${C.coral}"/>`
      : `<path d="M${x - 6.5 * s} ${y + 8 * s}q${6.5 * s} ${7 * s} ${13 * s} 0" fill="none" stroke="${C.ink}" stroke-width="${3.4 * s}" stroke-linecap="round"/>`;
  const ch = cheeks
    ? `<ellipse cx="${x - (gap + 11) * s}" cy="${y + 9 * s}" rx="${6.4 * s}" ry="${4.4 * s}" fill="${C.pinkDeep}" opacity=".75"/><ellipse cx="${x + (gap + 11) * s}" cy="${y + 9 * s}" rx="${6.4 * s}" ry="${4.4 * s}" fill="${C.pinkDeep}" opacity=".75"/>`
    : "";
  return `<g>${ch}${e(x - gap * s + look)}${e(x + gap * s + look)}${mouth}</g>`;
};
const gloss = (d, w = 7, o = 0.55) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const heart = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 8C-14-2-10-13-4.5-13-1.5-13 0-10.500 0-9 0-10.500 1.500-13 4.500-13 10-13 14-2 0 8z" fill="${c}"/>`;
const rr = (x, y, w, h, r, f, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${extra}/>`;

const S = {};

S.apple = {
  title: "Smiling red apple",
  cut: ["M100 62C84 46 40 48 34 92c-5 38 22 80 48 82 9 1 12-4 18-4s9 5 18 4c26-2 53-44 48-82-6-44-50-46-66-30z", "M98 60C98 44 94 34 86 26", "M104 46c4-20 24-30 46-26-2 20-22 34-46 26z"],
  art: `<path d="M98 66C98 46 94 34 86 26" fill="none" stroke="${C.brownDeep}" stroke-width="8" stroke-linecap="round"/>
  <path d="M100 62C84 46 40 48 34 92c-5 38 22 80 48 82 9 1 12-4 18-4s9 5 18 4c26-2 53-44 48-82-6-44-50-46-66-30z" fill="${C.coral}"/>
  <path d="M166 92c5 38-22 80-48 82-9 1-12-4-18-4s-9 5-18 4c-9-1-18-6-26-14 34 10 84-4 92-98 10 6 16 16 18 30z" fill="${C.coralDeep}" opacity=".55"/>
  <path d="M104 46c4-20 24-30 46-26-2 20-22 34-46 26z" fill="${C.mintDeep}"/><path d="M110 42c10-4 20-10 30-17" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  ${gloss("M48 92c1-12 7-20 17-24", 8)}${face(98, 108, { s: 1.15 })}`,
};

S.pencil = {
  title: "Smiling yellow pencil",
  rot: 24,
  cut: ["M72 38a12 12 0 0 1 12-12h32a12 12 0 0 1 12 12v96l-28 48-28-48z"],
  art: `<path d="M72 48V38a14 14 0 0 1 14-14h28a14 14 0 0 1 14 14v10z" fill="${C.pinkDeep}"/>
  <rect x="72" y="46" width="56" height="14" fill="${C.sky}"/><path d="M82 46v14M94 46v14M106 46v14M118 46v14" stroke="#fff" stroke-width="3" opacity=".7"/>
  <rect x="72" y="60" width="56" height="76" fill="${C.butter}"/><rect x="110" y="60" width="18" height="76" fill="${C.butterDeep}" opacity=".75"/>
  <path d="M72 134q9 8 18 0t20 0q9 8 18 0l-28 48z" fill="${C.wood}"/><path d="M89 163h22l-11 19z" fill="${C.ink}"/>
  <rect x="78" y="66" width="6" height="34" rx="3" fill="#fff" opacity=".6"/>${face(99, 94, { s: 0.95, gap: 12 })}`,
};

S.clock = {
  title: "Cheerful blue alarm clock",
  cut: ["M100 46a64 64 0 1 0 .1 0z", "M42 54a20 20 0 0 1 34-20z", "M158 54a20 20 0 0 0-34-20z", "M62 160l-12 18M138 160l12 18", "M100 46V30M90 28h20"],
  art: `<path d="M64 158l-13 19M136 158l13 19" stroke="${C.ink}" stroke-width="12" stroke-linecap="round"/>
  <path d="M100 48V30M90 27h20" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
  <path d="M38 62C30 40 58 18 80 34z" fill="${C.butter}"/><path d="M162 62c8-22-20-44-42-28z" fill="${C.butter}"/><path d="M162 62c4-12-2-24-12-30-2 8-4 12-10 16z" fill="${C.butterDeep}"/>
  <circle cx="100" cy="110" r="64" fill="${C.cobalt}"/><path d="M164 110a64 64 0 0 1-118 34c40 20 96-4 100-79 11 12 18 27 18 45z" fill="${C.ink}" opacity=".12"/>
  <circle cx="100" cy="110" r="48" fill="#fff"/><path d="M100 68v7M100 145v7M58 110h7M135 110h7" stroke="${C.sky}" stroke-width="5" stroke-linecap="round"/>
  <path d="M100 100V82M100 100l14-9" stroke="${C.coral}" stroke-width="5.500" stroke-linecap="round"/><circle cx="100" cy="100" r="4.500" fill="${C.coral}"/>
  ${gloss("M46 96c4-14 11-23 22-30", 6, 0.5)}${face(100, 114, { s: 0.95, gap: 17 })}`,
};

S.popper = {
  title: "Party popper with confetti",
  cut: ["M34 172L70 82c22 4 44 26 50 48z", "M88 74c-4-18 4-30-6-44", "M118 92c10-22 30-20 40-42", "M126 118c16-6 24 4 42-4", "M112 58l8-26M146 88l26-10M60 58l-8-16"],
  art: `<path d="M34 172L70 82c22 4 44 26 50 48z" fill="${C.butter}"/><path d="M47 139l24 24-25 11q-14 5-12-6z" fill="${C.cobalt}"/><path d="M70 82l-6 14c18 6 32 22 40 40l16-6c-6-22-28-44-50-48z" fill="${C.cobalt}"/>
  <path d="M34 172l86-42c-3-9-7-17-12-24z" fill="${C.ink}" opacity=".12"/>
  <ellipse cx="96" cy="105" rx="35" ry="16" transform="rotate(44 96 105)" fill="${C.ink}"/><ellipse cx="97" cy="104" rx="27" ry="10" transform="rotate(44 97 104)" fill="${C.coral}"/>
  <path d="M90 92C74 70 102 56 82 28" fill="none" stroke="${C.coral}" stroke-width="9" stroke-linecap="round"/>
  <path d="M106 96c4-32 38-14 48-48" fill="none" stroke="${C.mintDeep}" stroke-width="9" stroke-linecap="round"/>
  <path d="M112 112c18-16 28 10 56 0" fill="none" stroke="${C.lavDeep}" stroke-width="9" stroke-linecap="round"/>
  <rect x="112" y="26" width="13" height="13" rx="2" transform="rotate(20 118 32)" fill="${C.butter}"/><rect x="163" y="72" width="13" height="13" rx="2" transform="rotate(-18 169 78)" fill="${C.coral}"/>
  <circle cx="112" cy="58" r="6" fill="${C.pinkDeep}"/><circle cx="146" cy="84" r="5.500" fill="${C.cobalt}"/><circle cx="54" cy="44" r="6" fill="${C.sky}"/><rect x="54" y="60" width="10" height="10" rx="2" transform="rotate(30 59 65)" fill="${C.butter}"/>
  ${gloss("M71 96L52 144", 5, 0.45)}<g transform="rotate(38 76 130)">${face(76, 124, { s: 0.74, gap: 12 })}</g>`,
};

S.books = {
  title: "Colourful stack of school books",
  cut: ["M30 142h136a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H30z", "M42 100h122v42H42z", "M36 58h120v42H36z", "M84 58l6-30 34 6-4 24z"],
  art: `<g transform="rotate(8 104 44)">${rr(80, 26, 44, 34, 5, C.butter)}<path d="M92 26v34" stroke="${C.butterDeep}" stroke-width="5"/></g>
  ${rr(26, 142, 146, 36, 9, C.cobalt)}<path d="M48 149h124v22H48a11 11 0 0 1 0-22z" fill="#fff"/><path d="M60 157h112M60 164h112" stroke="${C.line}" stroke-width="3"/>
  ${rr(38, 100, 130, 42, 9, C.coral)}<path d="M38 128h130v5a9 9 0 0 1-9 9H47a9 9 0 0 1-9-9z" fill="${C.coralDeep}" opacity=".55"/>
  ${rr(30, 58, 130, 42, 9, C.mint)}<path d="M52 66h108v26H52a13 13 0 0 1 0-26z" fill="#fff"/><path d="M66 75h94M66 83h94" stroke="${C.line}" stroke-width="3"/><path d="M116 60h16v32l-8-7-8 7z" fill="${C.pinkDeep}"/>
  ${gloss("M50 108h20", 5, 0.5)}${face(104, 116, { s: 0.98, gap: 16 })}`,
};

S.planner = {
  title: "Lavender planner with a heart",
  rot: -6,
  cut: ["M46 34h104a12 12 0 0 1 12 12v112a12 12 0 0 1-12 12H46a10 10 0 0 1-10-10V44a10 10 0 0 1 10-10z", "M34 58h16M34 86h16M34 114h16M34 142h16"],
  art: `${rr(48, 40, 118, 136, 12, C.lavDeep)}${rr(52, 38, 108, 132, 9, "#fff")}${rr(40, 30, 116, 138, 13, C.lav)}
  <path d="M40 43a13 13 0 0 1 13-13h9v138h-9a13 13 0 0 1-13-13z" fill="${C.lavDeep}"/>
  <path d="M32 58h22M32 86h22M32 114h22M32 142h22" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
  <path d="M134 30h10v40l-5-5-5 5z" fill="${C.coral}"/>${heart(108, 76, 1.75, C.coral)}${face(108, 112, { s: 1.05 })}${gloss("M74 42h22", 6, 0.6)}`,
};

S.worksheet = {
  title: "Friendly worksheet with writing lines",
  rot: 5,
  cut: ["M50 28h74l30 30v102a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10V38a10 10 0 0 1 10-10z"],
  art: `<path d="M50 28h74l30 30v104a10 10 0 0 1-10 10H50a10 10 0 0 1-10-10V38a10 10 0 0 1 10-10z" fill="#FFFBF3"/><path d="M124 28l30 30h-22a8 8 0 0 1-8-8z" fill="${C.sky}"/>
  <path d="M56 46h46" stroke="${C.cobalt}" stroke-width="9" stroke-linecap="round"/><path d="M56 122h82M56 138h82M56 154h52" stroke="${C.sky}" stroke-width="5" stroke-linecap="round"/>
  <path d="M56 122h30" stroke="${C.coral}" stroke-width="5" stroke-linecap="round"/><path d="M118 151l7 7 13-14" fill="none" stroke="${C.mintDeep}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${face(97, 80, { s: 1.12 })}`,
};

S.bear = {
  title: "Smiling teddy bear",
  cut: ["M58 62a20 20 0 1 1 .1 0zM142 62a20 20 0 1 1 .1 0z", "M100 34a48 46 0 1 0 .1 0z", "M100 112c-34 0-46 22-46 42 0 18 18 24 46 24s46-6 46-24c0-20-12-42-46-42z"],
  art: `<circle cx="58" cy="46" r="19" fill="${C.brown}"/><circle cx="142" cy="46" r="19" fill="${C.brown}"/><circle cx="58" cy="47" r="10" fill="${C.pink}"/><circle cx="142" cy="47" r="10" fill="${C.pink}"/>
  <path d="M100 112c-34 0-46 22-46 42 0 18 18 24 46 24s46-6 46-24c0-20-12-42-46-42z" fill="${C.brown}"/><ellipse cx="100" cy="156" rx="25" ry="19" fill="${C.wood}"/>
  <circle cx="60" cy="142" r="13" fill="${C.brownDeep}"/><circle cx="140" cy="142" r="13" fill="${C.brownDeep}"/>
  <ellipse cx="100" cy="82" rx="52" ry="47" fill="${C.brown}"/><path d="M151 90c-5 24-25 39-51 39s-45-14-50-35c30 24 80 18 95-31 5 8 7 17 6 27z" fill="${C.brownDeep}" opacity=".4"/>
  <ellipse cx="100" cy="98" rx="23" ry="18" fill="${C.wood}"/><ellipse cx="100" cy="90" rx="7" ry="5" fill="${C.ink}"/><path d="M91 100q9 9 18 0" fill="none" stroke="${C.ink}" stroke-width="3.800" stroke-linecap="round"/>
  <ellipse cx="78" cy="78" rx="5.300" ry="7" fill="${C.ink}"/><circle cx="80" cy="75" r="2" fill="#fff"/><ellipse cx="122" cy="78" rx="5.300" ry="7" fill="${C.ink}"/><circle cx="124" cy="75" r="2" fill="#fff"/>
  <ellipse cx="65" cy="93" rx="8" ry="5.500" fill="${C.pinkDeep}" opacity=".8"/><ellipse cx="135" cy="93" rx="8" ry="5.500" fill="${C.pinkDeep}" opacity=".8"/>
  <path d="M100 130l-20-9v20zM100 130l20-9v20z" fill="${C.cobalt}"/><circle cx="100" cy="130" r="6" fill="${C.sky}"/>${gloss("M66 56c5-6 11-10 18-12", 6, 0.35)}`,
};

S.certificate = {
  title: "Certificate with an award ribbon",
  rot: -4,
  cut: ["M36 42h128a8 8 0 0 1 8 8v84a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8V50a8 8 0 0 1 8-8z", "M138 116a24 24 0 1 1-.1 0z", "M124 152l-8 30 22-10 22 10-8-30z"],
  art: `${rr(26, 38, 148, 106, 9, C.butter)}${rr(36, 48, 128, 86, 5, "#fff")}<path d="M36 62V53a5 5 0 0 1 5-5h9M164 62V53a5 5 0 0 0-5-5h-9M36 120v9a5 5 0 0 0 5 5h9" fill="none" stroke="${C.butterDeep}" stroke-width="5"/>
  <path d="M66 62h68" stroke="${C.cobalt}" stroke-width="8" stroke-linecap="round"/><path d="M52 122h50" stroke="${C.sky}" stroke-width="5" stroke-linecap="round"/>${face(92, 84, { s: 1 })}
  <path d="M124 146l-8 38 22-11 22 11-8-38z" fill="${C.cobalt}"/><path d="M138 150v23l22 11-8-38z" fill="${C.ink}" opacity=".12"/>
  <path d="M138 110l7 6 9-2 4 9 9 3-1 9 6 7-6 7 1 9-9 3-4 9-9-2-7 6-7-6-9 2-4-9-9-3 1-9-6-7 6-7-1-9 9-3 4-9 9 2z" transform="translate(27.600 28.400) scale(.8)" fill="${C.coral}"/><circle cx="138" cy="142" r="14" fill="#fff"/>${heart(138, 144.500, 0.82, C.coral)}`,
};

S.cupcake = {
  title: "Cheerful cupcake",
  cut: ["M52 106h96l-12 62a10 10 0 0 1-10 8H74a10 10 0 0 1-10-8z", "M44 108c-10-20 4-34 16-34 0-20 18-26 28-24 4-14 28-12 28 4 18-2 28 12 24 22 16 2 24 18 16 32z", "M102 44a13 13 0 1 1 .1 0z"],
  art: `<path d="M52 104h96l-12 64a10 10 0 0 1-10 8H74a10 10 0 0 1-10-8z" fill="${C.sky}"/><path d="M74 108l6 66M100 108v68M126 108l-6 66" stroke="${C.cobalt}" stroke-width="5" opacity=".45"/>
  <path d="M46 112c-14-18 0-38 14-38 0-20 18-26 28-24 4-14 28-12 28 4 18-2 28 12 24 22 16 2 26 20 14 36-6 7-15 5-20-1-6 8-18 8-23 0-6 8-18 8-23 0-6 8-17 8-22 1-6 7-14 6-20 0z" fill="${C.pinkDeep}"/>
  <path d="M60 74c16 6 34 4 44-4M80 96c20 4 44-2 60-20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>
  <circle cx="102" cy="34" r="13" fill="${C.coral}"/><circle cx="98" cy="30" r="3.600" fill="#fff" opacity=".8"/><path d="M104 22c2-6 8-9 14-8" fill="none" stroke="${C.mintDeep}" stroke-width="4" stroke-linecap="round"/>
  <g stroke-width="5" stroke-linecap="round"><path d="M66 88l5 4" stroke="${C.butter}"/><path d="M92 62l6-3" stroke="${C.cobalt}"/><path d="M122 62l4 5" stroke="${C.butter}"/><path d="M142 92l5-4" stroke="${C.cobalt}"/><path d="M78 68l1-6" stroke="${C.mintDeep}"/></g>${face(100, 136, { s: 1 })}`,
};

S.calendar = {
  title: "Colourful calendar page",
  rot: 4,
  cut: ["M44 44h112a12 12 0 0 1 12 12v104a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12V56a12 12 0 0 1 12-12z", "M66 32v24M134 32v24"],
  art: `${rr(32, 42, 136, 130, 14, "#fff")}<path d="M32 158h136v0a14 14 0 0 1-14 14H46a14 14 0 0 1-14-14z" fill="${C.line}"/><path d="M32 78V56a14 14 0 0 1 14-14h108a14 14 0 0 1 14 14v22z" fill="${C.coral}"/>
  <path d="M66 32v24M134 32v24" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/><path d="M88 62h24" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
  ${[[46, C.butter], [68, C.mint], [118, C.lav], [140, C.sky]].map(([x, c]) => rr(x, 132, 15, 15, 4, c)).join("")}${rr(93, 132, 15, 15, 4, C.pinkDeep)}${face(100, 100, { s: 1.05 })}`,
};

S.gift = {
  title: "Smiling gift box with a ribbon",
  cut: ["M42 88h116v78a10 10 0 0 1-10 10H52a10 10 0 0 1-10-10z", "M34 66h132v28H34z", "M100 66C70 70 54 52 64 38s32 0 36 28zM100 66c30 4 46-14 36-28s-32 0-36 28z"],
  art: `${rr(42, 84, 116, 92, 11, C.mint)}<path d="M42 158h116v7a11 11 0 0 1-11 11H53a11 11 0 0 1-11-11z" fill="${C.mintDeep}" opacity=".6"/>
  <path d="M90 64C64 70 50 54 60 38s34-2 40 28z" fill="${C.coral}"/><path d="M110 64c26 6 40-10 30-26s-34-2-40 28z" fill="${C.coral}"/><path d="M92 62c-14 0-24-6-20-14s16 0 20 14zM108 62c14 0 24-6 20-14s-16 0-20 14z" fill="${C.coralDeep}"/>
  ${rr(32, 64, 136, 30, 9, C.mintDeep)}<path d="M88 64h24v30H88zM88 94h24v14c-4 4-8-3-12 1s-8 4-12 0z" fill="${C.coral}"/>${gloss("M44 74h22", 5, 0.5)}${face(100, 134, { s: 1.1 })}`,
};

S.magnifier = {
  title: "Magnifying glass",
  cut: ["M84 30a54 54 0 1 0 .1 0z", "M124 124l42 42M130 126l34 34M126 130l34 34"],
  art: `<path d="M124 124l42 42" stroke="${C.ink}" stroke-width="18" stroke-linecap="round"/><path d="M138 138l26 26" stroke="${C.coral}" stroke-width="18" stroke-linecap="round"/><path d="M144 138l18 18" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
  <circle cx="84" cy="84" r="55" fill="${C.cobalt}"/><circle cx="84" cy="84" r="40" fill="#FFFBF3"/><path d="M56 76c3-10 9-16 18-20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>${face(85, 82, { s: 0.95 })}`,
};

S.download = {
  title: "Folder with a download arrow",
  cut: ["M34 74h132v92a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z", "M34 78V58a8 8 0 0 1 8-8h38l12 14h64a10 10 0 0 1 10 10v10z", "M100 22v44M80 48l20 22 20-22"],
  art: `<path d="M30 160V58a10 10 0 0 1 10-10h38l12 14h70a10 10 0 0 1 10 10v88z" fill="${C.butterDeep}"/>${rr(46, 70, 108, 60, 5, "#fff")}
  <path d="M100 22v46M80 50l20 21 20-21" fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><path d="M100 22v46M80 50l20 21 20-21" fill="none" stroke="${C.cobalt}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M30 98a10 10 0 0 1 10-10h120a10 10 0 0 1 10 10v68a11 11 0 0 1-11 11H41a11 11 0 0 1-11-11z" fill="${C.butter}"/><path d="M30 160h140v6a11 11 0 0 1-11 11H41a11 11 0 0 1-11-11z" fill="${C.butterDeep}" opacity=".7"/>${gloss("M42 100h22", 6)}${face(100, 124, { s: 1.12 })}`,
};

S.printer = {
  title: "Smiling printer with a fresh page",
  cut: ["M58 26h84v50H58z", "M40 70h120a14 14 0 0 1 14 14v52a12 12 0 0 1-12 12H38a12 12 0 0 1-12-12V84a14 14 0 0 1 14-14z", "M56 140h88v36H56z"],
  art: `${rr(58, 24, 84, 60, 6, "#fff")}<path d="M58 30a6 6 0 0 1 6-6h72a6 6 0 0 1 6 6v8H58z" fill="${C.pink}"/><path d="M72 50h56M72 61h36" stroke="${C.line}" stroke-width="5" stroke-linecap="round"/>
  ${rr(26, 70, 148, 80, 15, C.cobalt)}<path d="M26 126h148v9a15 15 0 0 1-15 15H41a15 15 0 0 1-15-15z" fill="${C.ink}" opacity=".12"/><rect x="146" y="82" width="11" height="11" rx="2.500" fill="${C.butter}"/><rect x="128" y="82" width="11" height="11" rx="2.500" fill="${C.coral}"/>
  <rect x="46" y="128" width="108" height="12" rx="6" fill="${C.ink}"/><path d="M56 134h88v36a7 7 0 0 1-7 7H63a7 7 0 0 1-7-7z" fill="#fff"/><path d="M70 150h60" stroke="${C.coral}" stroke-width="6" stroke-linecap="round"/><path d="M70 163h38" stroke="${C.sky}" stroke-width="5" stroke-linecap="round"/>
  ${gloss("M40 82h18", 6, 0.5)}<g><ellipse cx="68" cy="112" rx="7" ry="4.600" fill="${C.pinkDeep}" opacity=".85"/><ellipse cx="124" cy="112" rx="7" ry="4.600" fill="${C.pinkDeep}" opacity=".85"/><ellipse cx="82" cy="102" rx="4.800" ry="6.200" fill="${C.ink}"/><ellipse cx="110" cy="102" rx="4.800" ry="6.200" fill="${C.ink}"/><path d="M89 110q7 7 14 0" fill="none" stroke="${C.ink}" stroke-width="3.600" stroke-linecap="round"/></g>`,
};

const rays = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 11) * Math.PI * 2 - Math.PI / 2, w = 0.2, r1 = 56, r2 = 84;
  const p = (r, t) => `${(100 + r * Math.cos(t)).toFixed(1)} ${(100 + r * Math.sin(t)).toFixed(1)}`;
  return `M${p(r1, a - w)}L${p(r2, a - 0.05)}Q${p(r2 + 5, a)} ${p(r2, a + 0.05)}L${p(r1, a + w)}z`;
}).join("");
S.sun = {
  title: "Smiling sunshine",
  cut: ["M100 46a54 54 0 1 0 .1 0z", rays],
  art: `<path d="${rays}" fill="${C.butterDeep}" stroke="${C.butterDeep}" stroke-width="6" stroke-linejoin="round"/><circle cx="100" cy="100" r="54" fill="${C.butter}"/><path d="M154 100a54 54 0 0 1-98 31c36 14 78-6 84-67 9 10 14 22 14 36z" fill="${C.butterDeep}" opacity=".5"/>${gloss("M58 86c4-10 10-17 19-21", 7, 0.7)}${face(100, 98, { s: 1.25 })}`,
};

S.envelope = {
  title: "Envelope with a heart seal",
  rot: -5,
  cut: ["M40 52h120a12 12 0 0 1 12 12v80a12 12 0 0 1-12 12H40a12 12 0 0 1-12-12V64a12 12 0 0 1 12-12z"],
  art: `${rr(28, 50, 144, 106, 13, C.pink)}<path d="M34 152l50-46h32l50 46q-3 4-7 4H41q-4 0-7-4z" fill="${C.pinkDeep}" opacity=".5"/><path d="M31 56q3-6 10-6h118q7 0 10 6l-58 46q-11 9-22 0z" fill="#FFEAF0"/><path d="M31 57l58 45q11 9 22 0l58-45" fill="none" stroke="${C.pinkDeep}" stroke-width="4"/>${heart(100, 104, 1.7, C.coral)}${gloss("M44 62h22", 5, 0.8)}
  <g transform="translate(0 -2)"><ellipse cx="78" cy="130" rx="4.500" ry="6" fill="${C.ink}"/><ellipse cx="122" cy="130" rx="4.500" ry="6" fill="${C.ink}"/><circle cx="79.500" cy="127.500" r="1.700" fill="#fff"/><circle cx="123.500" cy="127.500" r="1.700" fill="#fff"/><path d="M92 137q8 8 16 0" fill="none" stroke="${C.ink}" stroke-width="3.600" stroke-linecap="round"/></g>`,
};

S.bag = {
  title: "Smiling shopping bag",
  cut: ["M42 72h116l8 92a12 12 0 0 1-12 12H46a12 12 0 0 1-12-12z", "M72 80V58a28 28 0 0 1 56 0v22"],
  art: `<path d="M72 84V58a28 28 0 0 1 56 0v26" fill="none" stroke="${C.ink}" stroke-width="10" stroke-linecap="round"/><path d="M42 72h116l8 91a13 13 0 0 1-13 13H47a13 13 0 0 1-13-13z" fill="${C.cobalt}"/><path d="M35 154h130l1 9a13 13 0 0 1-13 13H47a13 13 0 0 1-13-13z" fill="${C.ink}" opacity=".12"/>
  <rect x="66" y="82" width="12" height="12" rx="2.500" fill="${C.butter}"/><rect x="122" y="82" width="12" height="12" rx="2.500" fill="${C.butter}"/>${gloss("M54 84l-4 44", 6, 0.35)}
  <ellipse cx="68" cy="131" rx="8" ry="5.200" fill="${C.pinkDeep}" opacity=".9"/><ellipse cx="132" cy="131" rx="8" ry="5.200" fill="${C.pinkDeep}" opacity=".9"/><ellipse cx="83" cy="120" rx="5.300" ry="7" fill="${C.ink}"/><ellipse cx="117" cy="120" rx="5.300" ry="7" fill="${C.ink}"/><path d="M91 130q9 9 18 0" fill="none" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/>`,
};

S.heart = {
  title: "Smiling heart",
  rot: -8,
  cut: ["M100 172C20 118 28 40 72 40c18 0 28 14 28 22 0-8 10-22 28-22 44 0 52 78-28 132z"],
  art: `<path d="M100 172C20 118 28 40 72 40c18 0 28 14 28 22 0-8 10-22 28-22 44 0 52 78-28 132z" fill="${C.pinkDeep}"/>${gloss("M50 80c1-11 8-19 18-21", 8)}${face(100, 96, { s: 1.2, cheeks: false })}`,
};

// The studio's own character: one pixel, out for a walk with a cursor in hand.
S.pixel = {
  title: "Pip, a walking pixel holding a cursor",
  cut: ["M62 40l78-8a10 10 0 0 1 11 9l8 74a10 10 0 0 1-9 11l-78 8a10 10 0 0 1-11-9l-8-74a10 10 0 0 1 9-11z", "M58 92C40 96 30 84 30 66M22 56a11 11 0 1 0 16 0z", "M156 88c14 2 20-4 22-14M168 28l2 44 10-9 14-1z", "M88 130l-8 34M66 166h22v12H60z", "M124 128l12 32M128 162h24v12h-26z"],
  art: `<path d="M88 126l-7 40M124 124l12 38" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
  <path d="M85 160c5 2 7 8 6 16H56c-1-9 9-10 14-12 4-1 5-4 7-6z" fill="${C.sky}" stroke="${C.ink}" stroke-width="4.500" stroke-linejoin="round"/><path d="M56 176h35" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
  <path d="M130 157c-4 3-5 9-3 16h35c0-9-10-9-15-11-4-1-6-4-8-7z" fill="${C.sky}" stroke="${C.ink}" stroke-width="4.500" stroke-linejoin="round"/><path d="M127 173h35" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
  <path d="M60 92C42 97 31 86 30 68" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
  <path d="M23 68c-6-5-5-13 0-16l-3-12q3-4 7 0l3 10 4-12q5-2 7 2l-3 14c4 5 2 13-3 16-4 2-9 1-12-2z" fill="#fff" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M62 40l78-8a10 10 0 0 1 11 9l8 74a10 10 0 0 1-9 11l-78 8a10 10 0 0 1-11-9l-8-74a10 10 0 0 1 9-11z" fill="${C.coral}" stroke="${C.ink}" stroke-width="5"/>
  <path d="M63 112l93-10 1.500 13a8 8 0 0 1-7 9l-78 8a8 8 0 0 1-9-7z" fill="${C.coralDeep}" opacity=".6"/><path d="M66 52l22-2" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/>
  <path d="M155 90c14 2 20-5 23-16" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
  <path d="M164 22l4 48 11-10 5 11 8-4-5-11 14-2z" fill="${C.butter}" stroke="${C.ink}" stroke-width="4.500" stroke-linejoin="round"/>
  <circle cx="177" cy="76" r="8.500" fill="#fff" stroke="${C.ink}" stroke-width="4"/><g transform="rotate(-6 106 80)">${face(106, 76, { s: 1.4, gap: 14 })}</g>`,
};

const { default: sharp } = await import("sharp");
mkdirSync("public/stickers/png", { recursive: true });
for (const [name, s] of Object.entries(S)) {
  const cut = s.cut.map((d) => `<path d="${d}"/>`).join(""), ring = (c, w) => `<g fill="${c}" stroke="${c}" stroke-width="${w}">${cut}</g>`;
  const body = `<g fill="none" stroke-linejoin="round" stroke-linecap="round">${ring(C.ink, 27)}${ring("#fff", 20)}<g stroke="${C.ink}" stroke-width="9">${cut}</g></g>${s.art}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img"><title>${s.title}</title><g transform="translate(100 100) scale(.92)${s.rot ? ` rotate(${s.rot})` : ""} translate(-100 -100)">${body}</g></svg>`.replace(/\n\s*/g, "").replace(/(\.\d)00\b/g, "$1");
  writeFileSync(`public/stickers/${name}.svg`, svg);
  await sharp(Buffer.from(svg), { density: 144 }).resize(176, 176).png({ palette: true }).toFile(`public/stickers/png/${name}.png`);
}
console.log(`${Object.keys(S).length} stickers written`);
