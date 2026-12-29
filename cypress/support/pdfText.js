// ==========================================================
// [12-29] 보고서 PDF 에서 글자 읽기 (새 패키지 없이 브라우저 기능 DecompressionStream 만 사용)
//   로그캐치 2.9.16.0 이 만드는 PDF(압축 안 된 객체 + FlateDecode 본문 + ToUnicode 표) 전용
//   pdfLines(bytes) → Promise<[{ 쪽, y, 글자 }]>  (같은 높이의 글자를 왼쪽부터 한 줄로 이음, 칸 사이는 「 | 」)
// ==========================================================
const latin = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
const inflate = async (u8) => {
  const ds = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(ds).arrayBuffer());
};
const pdfLines = async (bytes) => {
  const src = latin(bytes);
  const objs = {};
  const re = /(?:^|[\r\n])(\d+) 0 obj/g;
  for (let m = re.exec(src); m; m = re.exec(src)) objs[m[1]] = m.index + m[0].length;
  const head = (n) => { const a = objs[n]; const e = src.indexOf('endobj', a); const s = src.indexOf('stream', a); return src.slice(a, s > 0 && s < e ? s : e); };
  const stream = async (n) => {
    const h = head(n);
    let i = objs[n] + h.length + 6;
    if (src[i] === '\r') i += 1;
    if (src[i] === '\n') i += 1;
    const len = h.match(/\/Length (\d+)(?: 0 (R))?/);
    const size = len[2] ? Number(head(len[1]).trim()) : Number(len[1]);
    const raw = bytes.slice(i, i + size);
    return latin(/FlateDecode/.test(h) ? await inflate(raw) : raw);
  };
  const ref = (text, key) => (text.match(new RegExp(`/${key} (\\d+) 0 R`)) || [])[1];
  const uni = (hex) => (hex.match(/.{4}/g) || []).map((x) => String.fromCharCode(parseInt(x, 16))).join('');
  const maps = {};
  const cmap = async (fontObj) => {
    if (maps[fontObj]) return maps[fontObj];
    const M = {};
    const t = await stream(ref(head(fontObj), 'ToUnicode'));
    (t.match(/beginbfchar[\s\S]*?endbfchar/g) || []).forEach((b) => [...b.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)].forEach((x) => { M[parseInt(x[1], 16)] = uni(x[2]); }));
    (t.match(/beginbfrange[\s\S]*?endbfrange/g) || []).forEach((b) => [...b.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)].forEach((x) => {
      const a = parseInt(x[1], 16); const z = parseInt(x[2], 16); const d = parseInt(x[3], 16);
      for (let c = a; c <= z; c += 1) M[c] = String.fromCharCode(d + c - a);
    }));
    maps[fontObj] = M;
    return M;
  };
  const kids = [...src.matchAll(/\/Type \/Pages[\s\S]*?\/Kids \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/(\d+) 0 R/g)].map((x) => x[1])).filter((n) => /\/Type \/Page\b(?!s)/.test(head(n)));
  const out = [];
  for (let p = 0; p < kids.length; p += 1) {
    const h = head(kids[p]);
    const resId = ref(h, 'Resources');
    const res = resId ? head(resId) : h;
    const fId = ref(res, 'Font');
    const fonts = fId ? head(fId) : res;
    const F = {};
    for (const m of fonts.matchAll(/\/(F\d+) (\d+) 0 R/g)) F[m[1]] = await cmap(m[2]);
    const c = await stream(ref(h, 'Contents'));
    const items = [];
    let font = null; let x = 0; let y = 0; let i = 0; let nums = []; let str = null; let name = null;
    while (i < c.length) {
      const ch = c[i];
      if (ch === '(') {
        let s = ''; let depth = 1; i += 1;
        while (i < c.length && depth) {
          const k = c[i];
          if (k === '\\') {
            const o = c.slice(i + 1).match(/^[0-7]{1,3}/);
            if (o) { s += String.fromCharCode(parseInt(o[0], 8)); i += 1 + o[0].length; continue; }
            s += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' })[c[i + 1]] || c[i + 1]; i += 2; continue;
          }
          if (k === '(') depth += 1;
          if (k === ')') { depth -= 1; if (!depth) { i += 1; break; } }
          s += k; i += 1;
        }
        str = [...s].map((q) => q.charCodeAt(0));
      } else if (ch === '<' && c[i + 1] !== '<') {
        const e = c.indexOf('>', i);
        str = (c.slice(i + 1, e).replace(/\s/g, '').match(/../g) || []).map((q) => parseInt(q, 16));
        i = e + 1;
      } else if (/\s/.test(ch)) i += 1;
      else {
        const m = c.slice(i, i + 60).match(/^\/?[^\s()<>[\]/]+/);
        if (!m) { i += 1; continue; }
        const w = m[0]; i += w.length;
        if (w[0] === '/') name = w.slice(1);
        else if (/^[-+.\d]+$/.test(w)) nums.push(Number(w));
        else {
          if (w === 'BT') { x = 0; y = 0; }
          if (w === 'Tf') font = F[name];
          if (w === 'Td') { x += nums[nums.length - 2]; y += nums[nums.length - 1]; }
          if (w === 'Tj' && str) {
            let t = '';
            for (let k = 0; k + 1 < str.length; k += 2) t += (font && font[str[k] * 256 + str[k + 1]]) || '';
            items.push({ x, y, t }); str = null;
          }
          nums = [];
        }
      }
    }
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    let row = null;
    items.forEach((it) => {
      if (!row || Math.abs(row.y - it.y) > 2.5) { row = { 쪽: p + 1, y: it.y, 칸: [] }; out.push(row); }
      row.칸.push(it);
    });
  }
  return out.map((r) => ({ 쪽: r.쪽, y: Math.round(r.y), 글자: r.칸.sort((a, b) => a.x - b.x).map((q) => q.t.trim()).filter(Boolean).join(' | ') }));
};
module.exports = { pdfLines };
