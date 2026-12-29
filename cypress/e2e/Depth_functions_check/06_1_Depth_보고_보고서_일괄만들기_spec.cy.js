// ==========================================================================
// [12-29 · 2.9.16.0 신규] 06_1_Depth 보고 > 보고서 : 선택 · 전체 만들기와 다운로드
//   1) 선택 : 지난달 보고서 목록에서 준비된 보고서를 골라 만들기 → 다운로드(PDF · PPTX), 단추가 켜지고 꺼지는 조건
//   2) 전체 : 이번 달(잠정) 보고서를 모두 만들기 → 전체 다운로드 → 바깥 목록의 다운로드(보관함 모양) 단추
//   - 받은 파일이 zip 이면 풀어서 보고서 수 · 이름 · 형식을 보고, PDF 표의 숫자를 보고서 데이터와 비교 (support/pdfText.js · pdfCheck.js)
//   - 「만들기」 는 통계 데이터와 보고서를 새로 만듦 (이번 달은 오늘까지의 잠정 통계). 정책 · 템플릿 · 데이터셋 정의는 바꾸지 않음
//   - 한 건 만들기 · 미리보기 · 한 건 다운로드는 Basic 06, 수치 비교는 Depth 03_1 · 03_2
//   한 항목만 : --env BULK_ONLY=선택  또는  BULK_ONLY=전체        기록 : cypress/probe/D06B_*.json
// ==========================================================================
const A = require('../../support/anomaly');
const S = require('../../support/status2916');
const { pdfLines } = require('../../support/pdfText');
const { checkPdf } = require('../../support/pdfCheck');

const { vis, tx } = S;
const now = new Date();
const TODAY = S.ymd(now);
const LAST = [S.ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), S.ymd(new Date(now.getFullYear(), now.getMonth(), 0))];
const THIS = [S.ymd(new Date(now.getFullYear(), now.getMonth(), 1)), TODAY];
const CHECKED = ['월 정기점검 보고서', '개인정보접속 종합 보고서']; // 표 비교가 되는 보고서
// [12-29] Mantis 0039652 재현 상태 보존 : 지난달 「개인정보접속 종합 보고서」 는 빠진 데이터셋이 채워질 수 있어 만들지 않음
//   (지난달은 준비된 다른 보고서만 「선택 항목 만들기」, 「전체 만들기」 는 이번 달만). 0039652 가 해결되면 이 목록을 비움
const KEEP_LAST = ['개인정보접속 종합 보고서'];
const datasetCount = (p) => pg(`select dataset_id, count(*)::text as n from logcatch.report_renewal_dataset_execution where period_start = '${p[0]}' and period_end = '${p[1]}' group by 1 order by 1`).then((r) => cy.wrap(r.map((x) => x.dataset_id), { log: false }));
const EXT = /\.(pdf|pptx|zip)$/i;

const save = (name, data) => cy.writeFile(`cypress/probe/D06B_${name}.json`, data, { log: false });
const pg = (sql) => cy.task('queryPostgresDB', sql, { timeout: 180000, log: false }).then((rows) => {
  if (!rows) throw new Error(`DB 조회 실패 : ${sql.replace(/\s+/g, ' ').slice(0, 160)}`);
  return rows;
});
const history = (p) => pg(`select count(*)::text as n, max(created_at)::text as at from logcatch.report_renewal_output_history where period_start = '${p[0]}'`).then((r) => cy.wrap(r[0], { log: false }));

// ---- 보고서 목록 창 ----
const rowsOf = ($b) => $b.find('.report-period-dialog tbody tr').toArray().filter((e) => vis(e) && e.children.length > 3).map((el) => {
  const c = [...el.children].map(tx);
  return { el, 이름: c[1].split('·')[0].trim(), 상태: c[2], 비고: c[3], 준비: /출력 가능/.test(c[2]), 고름: tx(el.children[0].querySelector('i')) === 'check_box' };
});
const plain = (rows) => rows.map(({ el, ...r }) => r);
const BTN = ['선택 항목 만들기', '선택 다운로드', '전체 만들기', '전체 다운로드'];
const btn = ($b, name) => $b.find('.report-period-dialog .report-toolbar-actions button').toArray().find((e) => tx(e).replace(/\s*\(\d+\)$/, '') === name); // 고르면 「선택 다운로드 (2)」 처럼 개수가 붙음
const buttons = ($b) => Object.fromEntries(BTN.map((n) => { const e = btn($b, n); return [n, e ? (e.disabled ? '꺼짐' : '켜짐') : '없음']; }));
const press = (name) => cy.get('body').then(($b) => {
  const e = btn($b, name);
  if (!e || e.disabled) throw new Error(`「${name}」 단추를 누를 수 없음 (${e ? '꺼짐' : '없음'})`);
  cy.wrap(e).click({ force: true });
});
const mark = (names) => {
  cy.get('body').then(($b) => {
    rowsOf($b).filter((r) => r.고름 !== names.includes(r.이름)).forEach((r) => {
      cy.wrap(r.el.children[0].querySelector('input'), { log: false }).click({ force: true });
      cy.wait(400);
    });
  });
  cy.get('body').should(($b) => expect(rowsOf($b).filter((r) => r.고름).map((r) => r.이름), '고른 보고서').to.deep.eq(rowsOf($b).map((r) => r.이름).filter((n) => names.includes(n))));
};
const format = (f) => {
  cy.get('.report-period-dialog .report-format-toggle button').filter((i, e) => tx(e) === f).first().click({ force: true });
  cy.wait(1000);
};
const openPeriod = (p) => {
  cy.contains('button', '보고').click({ force: true });
  cy.wait(3500);
  cy.get('.tab-btn', { timeout: 30000 }).filter((i, e) => vis(e) && /^(정기 보고서|보고서)$/.test(tx(e))).first().click({ force: true });
  cy.wait(2000);
  S.setPeriod(p[0], p[1]);
  cy.get('button').filter((i, e) => vis(e) && /^(search\s*)?검색$/.test(tx(e))).first().click({ force: true });
  cy.wait(4000);
  outerRow(p).find('button').filter((i, e) => /보고서 목록/.test(tx(e))).first().click({ force: true });
  cy.get('.report-period-dialog', { timeout: 20000 }).should('be.visible');
  cy.wait(2500);
};
const outerRow = (p) => cy.get('tbody tr', { timeout: 20000 }).filter((i, e) => vis(e) && !e.closest('.v-dialog') && tx(e).includes(p[0])).first();

// 확인 창이 뜨면 글자를 남기고 확인을 누름 (뜨는지 모르므로 있을 때만)
const confirmIfAny = (X, what) => {
  cy.wait(1200);
  cy.get('body').then(($b) => {
    const d = $b.find('.v-dialog--active').toArray().filter((e) => vis(e) && !e.querySelector('.report-period-dialog')).pop();
    if (!d) return;
    X.창 = X.창 || {}; X.창[what] = tx(d).slice(0, 400);
    const ok = [...d.querySelectorAll('button')].filter((e) => vis(e) && !e.disabled && /^(확인|예|만들기|다운로드)$/.test(tx(e))).pop();
    if (ok) cy.wrap(ok).click({ force: true });
  });
};

// ---- 만들기 : 요청이 모두 끝나고 상태가 더 바뀌지 않을 때까지 기다림 (최대 10분) ----
const REQ = [];
const watch = () => {
  REQ.length = 0;
  cy.intercept({ url: /\/report-renewal\// }, (req) => {
    if (req.method === 'GET') return;
    const r = { m: req.method, url: req.url.replace(/^https?:\/\/[^/]+/, ''), body: String(typeof req.body === 'string' ? req.body : JSON.stringify(req.body)).slice(0, 600), 시각: Date.now() };
    REQ.push(r);
    req.on('after:response', (res) => { r.status = res.statusCode; r.걸린초 = Math.round((Date.now() - r.시각) / 1000); r.종류 = String((res.headers || {})['content-type'] || ''); });
  });
};
const settle = (left = 200, same = 0, prev = '') => {
  cy.wait(3000, { log: false });
  cy.get('body', { log: false }).then(($b) => {
    const cur = JSON.stringify([plain(rowsOf($b)), REQ.length]);
    const busy = REQ.some((r) => !r.status) || $b.find('.v-dialog--active .v-progress-circular, .v-dialog--active .v-progress-linear').toArray().some((e) => e.offsetHeight > 0 && e.offsetWidth > 0) || /생성 중|만드는 중|처리 중|대기 중|진행 중/.test(rowsOf($b).map((r) => r.상태).join(' '));
    if (!busy && cur === prev && same >= 2) return;
    if (left <= 0) throw new Error(`10분 안에 끝나지 않음 : ${cur.slice(0, 600)}`);
    settle(left - 1, !busy && cur === prev ? same + 1 : 0, cur);
  });
};
const messages = (X, what) => cy.get('body').then(($b) => {
  const t = $b.find('.v-snack__content, .v-alert, .v-dialog--active .error--text').toArray().filter(vis).map(tx).filter(Boolean);
  if (t.length) { X.안내 = X.안내 || {}; X.안내[what] = t; }
});

// ---- 받은 파일 ----
const listFiles = () => cy.task('readDirectory', 'cypress/downloads', { log: false }).then((all) => {
  const M = {};
  (all || []).filter((x) => EXT.test(x)).forEach((x) => { cy.task('getFileStats', `cypress/downloads/${x}`, { log: false }).then((st) => { M[x] = JSON.stringify(st); }); });
  return cy.then(() => cy.wrap(M, { log: false }));
});
// 새 파일이 생기고 더 늘지 않을 때까지 (최대 2분) → 새 파일 이름 목록
const waitFiles = (before, left = 40, prev = '') => {
  cy.wait(3000, { log: false });
  return listFiles().then((M) => {
    const n = Object.keys(M).filter((x) => M[x] !== before[x]).sort();
    const cur = n.map((x) => x + M[x]).join('|');
    if ((n.length && cur === prev) || left <= 0) return cy.wrap(n, { log: false });
    return waitFiles(before, left - 1, cur);
  });
};
const inflateRaw = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const unzip = async (u8) => {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e -= 1;
  if (e < 0) throw new Error('zip 파일의 끝을 찾지 못함');
  const out = [];
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i -= 1) {
    const flag = v.getUint16(p + 8, true); const method = v.getUint16(p + 10, true); const size = v.getUint32(p + 20, true);
    const n = v.getUint16(p + 28, true); const at = v.getUint32(p + 42, true);
    const raw = u8.slice(p + 46, p + 46 + n);
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const body = u8.slice(from, from + size);
    out.push({ 이름: new TextDecoder(flag & 0x800 ? 'utf-8' : 'euc-kr').decode(raw), bytes: method === 8 ? await inflateRaw(body) : body });
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out.filter((f) => !f.이름.endsWith('/'));
};
// 받은 파일들 → [{ 파일, 이름, 크기, 형식, bytes }]  (zip 은 풀어서)
const readFiles = (names) => {
  const out = [];
  names.forEach((n) => {
    cy.readFile(`cypress/downloads/${n}`, 'base64', { log: false }).then({ timeout: 60000 }, async (b64) => {
      const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const list = /\.zip$/i.test(n) ? await unzip(u8) : [{ 이름: n, bytes: u8 }];
      list.forEach((f) => {
        const h = String.fromCharCode(...f.bytes.slice(0, 5));
        out.push({ 파일: n, 이름: f.이름, 크기: f.bytes.length, 형식: h === '%PDF-' ? 'PDF' : (h.startsWith('PK') ? 'PPTX' : `알 수 없음 ${h}`), bytes: f.bytes });
      });
    });
  });
  return cy.then(() => cy.wrap(out, { log: false }));
};
const fileInfo = (list) => list.map(({ bytes, ...f }) => f);
const download = (X, what, click) => listFiles().then((before) => {
  click();
  confirmIfAny(X, what);
  return waitFiles(before).then((names) => {
    messages(X, what);
    return readFiles(names).then((list) => { X[what] = fileInfo(list); return cy.wrap(list, { log: false }); });
  });
});

const datasets = (p) => pg(`select distinct on (dataset_id) dataset_id, period_end::text as pe, updated_at::text as made, result_json from logcatch.report_renewal_dataset_execution
    where period_start = '${p[0]}' and period_end = '${p[1]}' and status = 'complete' order by dataset_id, updated_at desc`).then((rows) => {
  const D = {};
  rows.forEach((r) => {
    const j = (typeof r.result_json === 'string' ? JSON.parse(r.result_json) : r.result_json) || {};
    D[r.dataset_id] = { 생성: r.made, rows: (j.rows || []).map((x) => Object.fromEntries((j.columns || []).map((c, i) => [String(c).toLowerCase(), x[i]]))) };
  });
  return cy.wrap(D, { log: false });
});

// 어떤 보고서인지 : zip 안의 파일 이름은 「순번-보고서번호-…」 (예 : 2-14--.pdf) → 번호로 찾음
//   [12-29 확인] 한글 보고서 이름이 빠져 「1-11--.pdf」 로 들어감 (한 건 다운로드는 「월 정기점검 보고서.pdf」)
//   → Mantis 0039642 (등록됨, 2.9.16.0). 수정 전까지 실패로 처리하지 않고 기록만 함. 수정되면 KNOWN_ZIPNAME 을 false 로 바꾸기
const KNOWN_ZIPNAME = true;
// Mantis 0039643 (.51 2.9.16.0 등록) : PPTX 를 골라도 「전체 다운로드」 가 PDF 로 받아짐 → .21 2.9.16.0 에서는 PPTX 로 받아져 재현되지 않음 (12-29 18:22) → 판정함
const KNOWN_ALLPPTX = false;
const REPORT_ID = { 11: '월간 개인정보 처리행위 점검 보고서', 14: '개인정보접속 종합 보고서', 16: '월 정기점검 보고서' };
const reportOf = (f) => Object.values(REPORT_ID).find((n) => norm(f.이름).includes(norm(n))) || REPORT_ID[(f.이름.match(/(?:^|\/)\d+-(\d+)-/) || [])[1]] || null;
const checkNames = (X, check, what, list, names) => {
  check(`${what} 고른 보고서가 모두 들어 있음`, list.map(reportOf).sort(), [...names].sort());
  const miss = names.filter((n) => !list.some((x) => norm(x.이름).includes(norm(n))));
  if (miss.length && KNOWN_ZIPNAME) { X.알려진결함 = X.알려진결함 || []; X.알려진결함.push(`${what} : 파일 이름에 보고서 이름이 없음 (${list.map((x) => x.이름).join(', ')})`); cy.log(`⚠️ 파일 이름에 보고서 이름이 없음 : ${list.map((x) => x.이름).join(', ')}`); return; }
  check(`${what} 파일 이름에 보고서 이름이 모두 있음`, miss, []);
};
const norm = (s) => String(s).replace(/[\s_·-]/g, '');

const run = (name, body) => it(name, { retries: 0 }, () => {
  const X = { 시각: new Date().toISOString() };
  const bad = [];
  let 수 = 0;
  const check = (항목, 실제, 기대) => {
    수 += 1;
    const ok = JSON.stringify(실제) === JSON.stringify(기대);
    X.판정 = X.판정 || []; X.판정.push({ 항목, 결과: ok ? '일치' : '다름', 실제, 기대 });
    cy.log(`${ok ? '✅' : '❌'} ${항목} : ${JSON.stringify(실제)}`);
    if (!ok) bad.push(`${항목} (실제 ${JSON.stringify(실제)} / 기대 ${JSON.stringify(기대)})`);
  };
  const file = name.split(' ')[0];
  A.loginAdmin();
  watch();
  body(X, check, () => save(file, { ...X, 요청: REQ }));
  cy.then(() => { save(file, { ...X, 요청: REQ }); });
  cy.then(() => {
    expect(수, '확인한 항목 수').to.be.greaterThan(0);
    expect(bad, `맞지 않는 항목 ${bad.length}개 — cypress/probe/D06B_${file}.json`).to.deep.eq([]);
  });
});

describe('06_1_Depth 보고 > 보고서 선택 · 전체 만들기와 다운로드', () => {
  beforeEach(function () {
    const only = Cypress.env('BULK_ONLY');
    if (only && !this.currentTest.title.startsWith(only)) this.skip();
  });
  beforeEach(() => { A.ignoreErrors(); });

  // 단추가 켜지는 조건 : 화면 안내문 「전체 다운로드는 모든 보고서가 PDF로 준비된 경우에만 …, 일부 보고서만 필요하면 준비된 항목을 선택하세요」
  const checkButtons = (check, 때) => cy.get('body').then(($b) => {
    const R = rowsOf($b); const B = buttons($b);
    const m = tx($b.find('.report-period-dialog .report-toolbar span')[0]).match(/(\d+)건 중 (\d+)건 다운로드 가능/) || [];
    check(`${때} 「N건 중 M건 다운로드 가능」 표시`, [Number(m[1]), Number(m[2])], [R.length, R.filter((r) => r.준비).length]);
    check(`${때} 전체 다운로드 단추`, B['전체 다운로드'], R.every((r) => r.준비) ? '켜짐' : '꺼짐');
    if (!R.some((r) => r.고름)) check(`${때} 고른 것이 없을 때 선택 단추`, [B['선택 항목 만들기'], B['선택 다운로드']], ['꺼짐', '꺼짐']);
  });

  run('선택 : 지난달 보고서를 골라 만들기 → 다운로드', (X, check, keep) => {
    X.기간 = LAST;
    openPeriod(LAST);
    cy.get('body').then(($b) => { X.처음 = plain(rowsOf($b)); X.처음단추 = buttons($b); });
    checkButtons(check, '처음');
    cy.then(() => {
      const ready = X.처음.filter((r) => r.준비 && !KEEP_LAST.includes(r.이름)).map((r) => r.이름);
      const not = X.처음.filter((r) => !r.준비).map((r) => r.이름);
      expect(ready.length, `${LAST.join(' ~ ')} 에 준비된 보고서 수 (없으면 보고서를 먼저 만들어야 함)`).to.be.greaterThan(0);
      if (not.length) {
        // 준비되지 않은 것만 골랐을 때 : 다운로드는 꺼져 있어야 함
        mark([not[0]]);
        cy.get('body').then(($b) => { X.미준비만고름 = buttons($b); check(`준비되지 않은 「${not[0]}」 만 고르면 선택 다운로드`, X.미준비만고름['선택 다운로드'], '꺼짐'); });
      }
      mark(ready);
      cy.get('body').then(($b) => { X.준비된것고름 = buttons($b); check('준비된 것을 고르면 선택 다운로드', X.준비된것고름['선택 다운로드'], '켜짐'); check('선택 다운로드 단추의 개수', tx(btn($b, '선택 다운로드')), `선택 다운로드 (${ready.length})`); check('준비된 것을 고르면 선택 항목 만들기', X.준비된것고름['선택 항목 만들기'], '켜짐'); });
      cy.screenshot('D06B_선택', { capture: 'viewport', overwrite: true });

      // 만들기
      history(LAST).then((h) => { X.생성기록_전 = h; });
      datasetCount(LAST).then((d) => { X.데이터셋_전 = d; });
      listFiles().then((before) => {
        cy.then(() => { REQ.length = 0; });
        cy.get('body').then(($b) => {
          const on = rowsOf($b).filter((r) => r.고름).map((r) => r.이름);
          if (!on.length || on.some((n) => KEEP_LAST.includes(n))) throw new Error(`만들면 안 되는 보고서가 골라져 있어 멈춤 : ${on.join(', ')}`);
        });
        press('선택 항목 만들기');
        confirmIfAny(X, '선택 항목 만들기');
        messages(X, '선택 항목 만들기');
        settle();
        listFiles().then((M) => { X.만들기때받은파일 = Object.keys(M).filter((n) => M[n] !== before[n]); });
      });
      history(LAST).then((h) => { X.생성기록_후 = h; });
      datasetCount(LAST).then((d) => { X.데이터셋_후 = d; check('만들기로 새로 생긴 지난달 데이터셋 (0039652 재현 상태 유지)', d.filter((x) => !X.데이터셋_전.includes(x)), []); });
      cy.get('body').then(($b) => {
        X.만들기요청 = REQ.slice();
        X.만든뒤 = plain(rowsOf($b));
        check('선택 항목 만들기 요청이 있음', X.만들기요청.length > 0, true);
        check('만들기 요청 응답', X.만들기요청.map((r) => r.status).filter((s) => s < 200 || s >= 300), []);
        check('만든 뒤에도 고른 보고서가 모두 「출력 가능」', X.만든뒤.filter((r) => r.준비 && ready.includes(r.이름)).map((r) => r.이름), ready);
      });
      cy.screenshot('D06B_선택_만든뒤', { capture: 'viewport', overwrite: true });
      cy.then(keep);

      // 다운로드 (PDF · PPTX)
      ['PDF', 'PPTX'].forEach((f) => {
        format(f);
        mark(ready);
        cy.get('body').then(($b) => {
          const b = btn($b, '선택 다운로드');
          X[`${f} 단추`] = buttons($b);
          check(`${f} 선택 다운로드 단추`, b && !b.disabled ? '켜짐' : '꺼짐', '켜짐');
          if (!b || b.disabled) return;
          download(X, `${f} 선택 다운로드`, () => press('선택 다운로드')).then((list) => {
            check(`${f} 받은 보고서 수`, list.length, ready.length);
            check(`${f} 형식`, list.map((x) => x.형식), ready.map(() => f));
            checkNames(X, check, `${f} 선택 다운로드`, list, ready);
            check(`${f} 빈 파일`, list.filter((x) => x.크기 < 1000).map((x) => x.이름), []);
          });
          cy.then(keep);
        });
      });
    });
  });

  run('전체 : 이번 달(잠정) 보고서를 모두 만들기 → 전체 다운로드', (X, check, keep) => {
    X.기간 = THIS;
    openPeriod(THIS);
    cy.get('body').then(($b) => { X.처음 = plain(rowsOf($b)); X.처음단추 = buttons($b); });
    checkButtons(check, '처음');
    history(THIS).then((h) => { X.생성기록_전 = h; });
    listFiles().then((before) => {
      cy.then(() => { REQ.length = 0; });
      press('전체 만들기');
      confirmIfAny(X, '전체 만들기');
      messages(X, '전체 만들기');
      settle();
      listFiles().then((M) => { X.만들기때받은파일 = Object.keys(M).filter((n) => M[n] !== before[n]); });
    });
    history(THIS).then((h) => { X.생성기록_후 = h; });
    cy.get('body').then(($b) => {
      X.만들기요청 = REQ.slice();
      X.만든뒤 = plain(rowsOf($b));
      check('전체 만들기 요청이 있음', X.만들기요청.length > 0, true);
      check('만들기 요청 응답', X.만들기요청.map((r) => r.status).filter((s) => s < 200 || s >= 300), []);
      check('만든 뒤 「출력 가능」 이 아닌 보고서', X.만든뒤.filter((r) => !r.준비).map((r) => `${r.이름} : ${r.상태}`), []);
    });
    checkButtons(check, '만든 뒤');
    cy.screenshot('D06B_전체_만든뒤', { capture: 'viewport', overwrite: true });
    cy.then(keep);

    const verify = (what, list) => {
      const names = X.만든뒤.map((r) => r.이름);
      check(`${what} 받은 보고서 수`, list.length, names.length);
      check(`${what} 형식`, list.map((x) => x.형식), names.map(() => 'PDF'));
      checkNames(X, check, what, list, names);
    };
    format('PDF');
    cy.get('body').then(($b) => {
      const b = btn($b, '전체 다운로드');
      if (!b || b.disabled) { X.생략 = '전체 다운로드 단추가 꺼져 있어 받지 못함 (위 판정 참고)'; return; }
      download(X, '전체 다운로드', () => press('전체 다운로드')).then((list) => {
        verify('전체 다운로드', list);
        // PDF 표 = 방금 만든 데이터
        datasets(THIS).then((D) => {
          CHECKED.forEach((n) => {
            const f = list.find((x) => reportOf(x) === n && x.형식 === 'PDF');
            if (!f) return;
            let L = null;
            cy.then({ timeout: 60000 }, () => pdfLines(f.bytes).then((l) => { L = l; }));
            cy.then(() => {
              const text = L.map((l) => l.글자).join('\n');
              const m = (text.match(/조회 기간 \| (\d{4})년 (\d\d)월 (\d\d)일\s*~\s*(\d{4})년 (\d\d)월 (\d\d)일/) || []).slice(1).join('');
              check(`${n} PDF 조회 기간`, m, THIS.join('').replace(/-/g, ''));
              checkPdf(n, L, D).forEach((r) => check(`${n} 「${r.제목}」 데이터 ${r.행}행 중 PDF 에서 못 찾은 행`, r.못찾음, []));
            });
          });
        });
      });
      // PPTX 를 고른 상태의 전체 다운로드 (0039643)
      format('PPTX');
      cy.get('body').then(($c) => {
        const q = btn($c, '전체 다운로드');
        if (!q || q.disabled) { X['PPTX 전체 다운로드'] = '단추 꺼짐'; return; }
        download(X, 'PPTX 전체 다운로드', () => press('전체 다운로드')).then((list) => {
          const got = [...new Set(list.map((x) => x.형식))];
          if (KNOWN_ALLPPTX && got.join() === 'PDF') { X.알려진결함 = X.알려진결함 || []; X.알려진결함.push('0039643 : PPTX 를 골라도 전체 다운로드가 PDF 로 받아짐'); cy.log('⚠️ 0039643 재현 : PPTX 를 골라도 PDF 로 받아짐'); return; }
          check('PPTX 전체 다운로드 형식', got, ['PPTX']);
        });
      });
      cy.then(keep);
      // 바깥 목록의 다운로드 단추
      cy.get('.v-dialog--active').filter(':visible').last().find('.close-btn-pos').first().click({ force: true });
      cy.wait(1500);
      outerRow(THIS).then(($r) => {
        const o = [...$r[0].querySelectorAll('button')].find((e) => tx(e) === 'archive');
        X.바깥행 = tx($r[0]);
        check('바깥 목록의 다운로드 단추', o && !o.disabled ? '켜짐' : '꺼짐', '켜짐');
        if (!o || o.disabled) return;
        download(X, '바깥 목록 다운로드', () => cy.wrap(o).click({ force: true })).then((list) => verify('바깥 목록 다운로드', list));
      });
    });
  });
});
