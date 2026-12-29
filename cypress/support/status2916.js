// ==========================================================================
// [12-29 · 2.9.16.0] 현황 새 화면 공통 도우미 (통계 개편)
//   - 업무시스템 · 부서 · 정보 사용자 선택칸 : 콤보박스 → 버튼(.status-candidate-trigger) + 검색 목록([role=listbox])
//   - 카드 이름 : 개인정보 사용량 → 개인정보 접속 건수, 발생 이력 수 → 접속 건수,
//                다운로드 이력 수 → 다운로드 건수, 이상행위 발생 건수 → 경보 건수
//   - 구조 근거 : cypress/probe/P2916B_2_*.json
// ==========================================================================
const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
const toNum = (s) => { const t = String(s === null || s === undefined ? '' : s).replace(/[^0-9]/g, ''); return t === '' ? null : Number(t); };
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const TAB = { 트렌드: /^기간별 트렌드$/, 업무시스템: /^업무\s*시스템 별$/, 부서: /^부서 별$/, 정보사용자: /^정보사용자 별$/ };
const goTab = (key) => {
  const btn = () => cy.get('.tab-btn', { timeout: 20000 }).filter((i, e) => vis(e) && TAB[key].test(tx(e))).first();
  btn().click({ force: true });
  cy.wait(3000);
  btn().should('have.class', 'active');
};

// ---- 기간 (달력 아이콘이 있는 입력칸 : 0 = 시작, 1 = 종료) ----
const dateBoxes = () => cy.get('.v-input__icon--prepend-inner i.material-icons', { timeout: 20000 })
  .filter((i, e) => vis(e) && tx(e) === 'event').closest('.v-input');
const setDate = (idx, date) => {
  const [Y, M, D] = date.split('-').map(Number);
  // [12-29 수행] 날짜를 골라도 달력이 닫히지 않아 시작 · 종료 달력이 함께 열려 있을 수 있음 → 누른 칸 바로 아래 달력을 사용
  let boxLeft = 0;
  const picker = () => cy.get('.menuable__content__active .v-picker--date').filter(':visible').then(($p) => {
    const near = $p.toArray().sort((a, b) => Math.abs(a.getBoundingClientRect().left - boxLeft) - Math.abs(b.getBoundingClientRect().left - boxLeft))[0];
    return cy.wrap(near, { log: false });
  });
  dateBoxes().eq(idx).then(($b) => { boxLeft = $b[0].getBoundingClientRect().left; });
  dateBoxes().eq(idx).find('input').click({ force: true });
  cy.wait(600);
  const move = (left) => picker().find('.v-date-picker-header__value').invoke('text').then((t) => {
    const m = t.match(/(\d{4})\D+(\d{1,2})/);
    if (!m) throw new Error(`달력 제목을 읽지 못함 : ${t}`);
    const diff = (Y * 12 + M) - (Number(m[1]) * 12 + Number(m[2]));
    if (!diff) return;
    if (left <= 0) throw new Error(`달력 이동 실패 : ${t} → ${date}`);
    picker().find('.v-date-picker-header button').then(($b) => cy.wrap(diff < 0 ? $b.first() : $b.last()).click({ force: true }));
    cy.wait(450);
    move(left - 1);
  });
  move(36);
  picker().find('.v-date-picker-table--date button').filter((i, e) => vis(e) && toNum(tx(e)) === D && !e.disabled).first().click({ force: true });
  cy.wait(600);
  // 이력 화면은 값 뒤에 시각이 붙음 (2026-11-01 00:00:00)
  dateBoxes().eq(idx).find('input').should(($i) => expect(String($i.val()).slice(0, 10), '고른 날짜').to.eq(date));
  // 달력은 바깥을 실제 마우스로 눌러야 닫힘 (Esc 로는 안 닫힘)
  cy.get('.c-headline').filter((i, e) => vis(e) && tx(e) === '검색 조건').first().realClick();
  cy.wait(700);
};
const setPeriod = (from, to) => { setDate(0, from); setDate(1, to); dateBoxes().eq(0).find('input').should('have.value', from); };

// ---- 선택칸 (업무시스템 · 부서 · 정보 사용자) ----
const trigger = (label) => cy.get('button.status-candidate-trigger', { timeout: 20000 })
  .filter((i, e) => vis(e) && (e.getAttribute('aria-label') || '').split(':')[0].trim() === label).first();
const popupOf = (doc, label) => [...doc.querySelectorAll('.menuable__content__active')].filter((m) => vis(m) && m.querySelector(`[role="listbox"][aria-label="${label}"]`)).pop();
const openPicker = (label) => {
  cy.document({ log: false }).then((doc) => { if (!popupOf(doc, label)) trigger(label).click({ force: true }); });
  cy.document({ timeout: 15000 }).should((doc) => expect(!!popupOf(doc, label), `「${label}」 목록이 열림`).to.eq(true));
  cy.wait(1500);
};
const closePicker = (label) => {
  cy.get('body').type('{esc}', { force: true });
  cy.wait(500);
  cy.document({ log: false }).then((doc) => { if (popupOf(doc, label)) { trigger(label).click({ force: true }); cy.wait(700); } });
};
const optionsOf = (doc, label) => {
  const p = popupOf(doc, label);
  return p ? [...p.querySelectorAll('[role="option"]')].map((el) => ({ el, 이름: tx(el.querySelector('strong')), 보조: tx(el.querySelector('small')) })) : [];
};
// ids : 이름이 같은 항목이 여럿일 때 먼저 고를 보조 글자(번호 · 계정)
// want : 이름(또는 보조 글자) 하나, 후보 배열, 비우면 목록 첫 항목. 고른 이름을 돌려줌 (없으면 오류)
const pick = (label, want, ids = []) => {
  const wants = [].concat(want || []);
  let chosen = '';
  openPicker(label);
  // 이전에 고른 값 지우기 (한 번에 하나씩)
  const clear = (left) => cy.document({ log: false }).then((doc) => {
    const p = popupOf(doc, label);
    const x = p && p.querySelector('.v-chip__close');
    if (!x || left <= 0) return;
    cy.wrap(x.querySelector('i') || x, { log: false }).click({ force: true });
    cy.wait(500);
    openPicker(label);
    clear(left - 1);
  });
  clear(10);
  if (wants.length === 1) {
    cy.document({ log: false }).then((doc) => {
      const i = [...popupOf(doc, label).querySelectorAll('input')].find((e) => e.type !== 'checkbox' && vis(e)); // 검색칸 이름이 선택칸마다 다름 (사용자는 「사용자 ID 또는 이름 검색」)
      if (i) cy.wrap(i, { log: false }).clear({ force: true }).type(wants[0], { force: true });
    });
    cy.wait(1500);
  }
  cy.document({ log: false }).then((doc) => {
    const ops = optionsOf(doc, label);
    const byId = ops.find((o) => o.이름 === wants[0] && ids.some((x) => x && (o.보조 === String(x) || o.보조.replace(/^#/, '') === String(x) || o.보조.split(/[\s·(),]+/).includes(String(x)))));
    const hit = byId || wants.map((w) => ops.find((o) => o.이름 === w || o.보조 === w) || ops.find((o) => o.이름.includes(w) || o.보조.includes(w))).filter(Boolean)[0]
      || (wants.length === 1 ? null : ops[0]);
    if (!hit) throw new Error(`「${label}」 목록에 ${wants.join(', ') || '항목'} 없음 — 보이는 항목 : ${ops.slice(0, 15).map((o) => o.이름).join(', ') || '(없음)'}`);
    chosen = hit.이름;
    cy.wrap(hit.el, { log: false }).click({ force: true });
  });
  cy.wait(800);
  closePicker(label);
  return cy.then(() => {
    trigger(label).should('contain', chosen.slice(0, 6));
    cy.log(`「${label}」 = ${chosen}`);
    return cy.wrap(chosen, { log: false });
  });
};

// ---- 검색 · 응답 기록 ----
//   watch() 를 검색 전에 한 번 부르면 차트 · 표 요청의 응답이 REC 에 쌓임
const REC = { chart: {}, list: [] };
const watch = () => {
  REC.chart = {}; REC.list = [];
  cy.intercept('GET', '**/api/v1/chart-data/*', (req) => {
    req.on('response', (res) => {
      const u = new URL(req.url);
      const id = u.pathname.split('/').pop();
      const b = typeof res.body === 'string' ? (() => { try { return JSON.parse(res.body); } catch (e) { return null; } })() : res.body;
      REC.chart[id] = { status: res.statusCode, 조건: Object.fromEntries(u.searchParams), data: (b && b.etcData && b.etcData.chartDataSets) || null };
    });
  });
  cy.intercept('GET', '**/api/v1/statistics/**', (req) => {
    req.on('response', (res) => {
      const b = typeof res.body === 'string' ? (() => { try { return JSON.parse(res.body); } catch (e) { return null; } })() : res.body;
      REC.list.push({ url: req.url.replace(/^https?:\/\/[^/]+/, ''), status: res.statusCode, rows: (b && b.resultObject) || null, total: b && b.totalCount });
    });
  });
};
const search = (wait = 6000) => {
  cy.then(() => { REC.chart = {}; REC.list = []; });
  cy.get('button').filter((i, e) => vis(e) && /^(search\s*)?검색$/.test(tx(e))).first().click({ force: true });
  cy.wait(wait);
  cy.get('body').then(($b) => {
    const d = $b.find('.v-dialog--active').toArray().filter(vis).map(tx).filter((t) => /선택해 주세요/.test(t))[0];
    if (d) throw new Error(`검색 조건 안내 : ${d}`);
  });
};
// 도넛 · 막대 차트 응답 → { id: 값 }
const chartMap = (id) => {
  const c = REC.chart[id];
  if (!c || !c.data) return null;
  return c.data.reduce((a, s) => { a[s.id] = (a[s.id] || 0) + (s.chartDatas || []).reduce((x, p) => x + Number(p.data || 0), 0); return a; }, {});
};
// 날짜별 선 차트 응답 → [{ d: 'YYYY-MM-DD', id, 값 }]
const chartDays = (id) => {
  const c = REC.chart[id];
  if (!c || !c.data) return null;
  return c.data.flatMap((s) => (s.chartDatas || []).map((p) => ({ d: String(s.id).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'), id: String(p.id), 값: Number(p.data || 0) })));
};

// ---- 카드 ----
const CARDS = ['개인정보 접속 건수', '접속 건수', '다운로드 건수', '경보 건수', '접근 업무시스템', '접근 IP 주소'];
const cardEl = ($b, name) => $b.find('.kpi-card-caption').toArray().filter((e) => vis(e) && tx(e) === name)[0];
const cards = () => {
  cy.get('body', { timeout: 30000 }).should(($b) => {
    const miss = CARDS.filter((n) => !cardEl($b, n));
    expect(miss, '화면에 없는 카드').to.deep.eq([]);
  });
  return cy.get('body').then(($b) => Object.fromEntries(CARDS.map((n) => {
    const box = cardEl($b, n).closest('.v-card');
    return [n, toNum(tx(box.querySelector('.kpi-card-value b')))];
  })));
};
const clickCard = (name) => {
  cy.get('body').then(($b) => cy.wrap(cardEl($b, name).closest('.v-card').querySelector('.kpi-card-value b')).click({ force: true }));
  cy.wait(4000);
};

module.exports = { vis, tx, toNum, ymd, goTab, dateBoxes, setDate, setPeriod, trigger, openPicker, closePicker, optionsOf, pick, watch, search, REC, chartMap, chartDays, CARDS, cards, clickCard };
