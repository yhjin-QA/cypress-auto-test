// ==========================================================================
// [12-29 · 2.9.16.0 신규] 03_1_Depth 현황 · 보고 통계 정합성
//   2.9.16.0 에서 현황 · 보고 통계 로직이 전면 개편됨 → 로그캐치가 조회하는 수치끼리 서로 맞는지 비교 (사용자 기준, 12-29)
//   같은 기간(기본 : 지난달 1일 ~ 말일) · 같은 업무시스템으로 아래 값을 모아 한 줄씩 비교
//     이력(통합 「전체 건수」) · 현황(카드 · 차트 · 하단 표) · 보고서(생성된 보고서의 데이터셋 결과) · 통계 테이블 · 원본 로그(DB)
//   - 다르면 어느 쪽이 맞는지 정하지 않고 모든 값을 그대로 적은 뒤 실패로 표시
//   - 세는 대상이 다른 값(접속 건수 · 개인정보 접속 건수 · 개인정보 개수)은 따로 비교
//   - 부서 단위는 화면 안내대로 현황 = 모든 소속 부서, 보고서 = 대표 부서 기준이라 서로 비교하지 않음
//   - 화면은 조회 · 다운로드만, DB 는 SELECT 만 (저장 · 생성 · 재집계 안 함)
//   기록 : cypress/probe/D03S_*.json (비교표는 D03S_*_비교.json)
//   옵션 : --env STAT_FROM=2026-11-01,STAT_TO=2026-11-30  /  --env STAT_SYS=리눅스_VIP고객
// ==========================================================================
const A = require('../../support/anomaly');
const S = require('../../support/status2916');
const { compare14 } = require('../../support/report14');

const { vis, tx, toNum } = S;
const now = new Date();
const FROM = Cypress.env('STAT_FROM') || S.ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1));
const TO = Cypress.env('STAT_TO') || S.ymd(new Date(now.getFullYear(), now.getMonth(), 0));
const TODAY = S.ymd(now);
const nextDay = (d) => { const [y, m, dd] = d.split('-').map(Number); return S.ymd(new Date(y, m - 1, dd + 1)); };
// 리눅스_VIP고객 = 매일 접속 기록, JEUS_tester3 = 지난달 다운로드 기록이 있던 업무시스템
const SYSTEMS = Cypress.env('STAT_SYS') ? [Cypress.env('STAT_SYS')] : ['리눅스_VIP고객', 'JEUS_tester3'];

const save = (name, data) => cy.writeFile(`cypress/probe/D03S_${name}.json`, data, { log: false });
const pg = (sql) => cy.task('queryPostgresDB', sql, { timeout: 180000, log: false }).then((rows) => {
  if (!rows) throw new Error(`DB 조회 실패 : ${sql.replace(/\s+/g, ' ').slice(0, 160)}`);
  return rows;
});
const N = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const sum = (a) => a.reduce((x, y) => x + Number(y || 0), 0);

// ---- 비교표 ----
const newTable = () => {
  const rows = [];
  return {
    rows,
    // 값 = { 출처: 숫자 } (null 은 「값 없음」 으로 적고 비교에서 뺌)
    add(항목, 값, 메모) {
      const v = Object.entries(값).filter(([, x]) => x !== null && x !== undefined && !Number.isNaN(x));
      const 결과 = v.length < 2 ? '비교 못 함' : (new Set(v.map(([, x]) => x)).size === 1 ? '일치' : '다름');
      rows.push({ 항목, 결과, 값, ...(메모 ? { 메모 } : {}) });
      cy.log(`${{ 일치: '✅', 다름: '❌', '비교 못 함': '➖' }[결과]} ${항목} : ${Object.entries(값).map(([k, x]) => `${k} ${x === null || x === undefined ? '없음' : x}`).join(' / ')}`);
    },
    note(항목, 값, 메모) { rows.push({ 항목, 결과: '참고', 값, ...(메모 ? { 메모 } : {}) }); },
    finish(name, extra) {
      save(`${name}_비교`, { 시각: new Date().toISOString(), ...extra, 요약: rows.reduce((a, r) => { a[r.결과] = (a[r.결과] || 0) + 1; return a; }, {}), 비교: rows });
      const bad = rows.filter((r) => r.결과 === '다름').map((r) => `${r.항목} (${Object.entries(r.값).map(([k, x]) => `${k} ${x === null || x === undefined ? '없음' : x}`).join(' / ')})`);
      cy.then(() => {
        expect(rows.filter((r) => r.결과 === '일치' || r.결과 === '다름').length, '비교한 항목 수').to.be.greaterThan(0);
        expect(bad, `수치가 다른 항목 ${bad.length}개 — cypress/probe/D03S_${name}_비교.json`).to.deep.eq([]);
      });
    },
  };
};

// ---- DB ----
const between = (col) => `${col} between '${FROM}' and '${TO}'`;
const rawBetween = `access_date >= '${FROM}' and access_date < '${nextDay(TO)}'`;
const dbOf = (bsn) => {
  const D = {};
  pg(`select coalesce(sum(access_count),0)::text as access, coalesce(sum(privacy_access_count),0)::text as privacy_access, coalesce(sum(privacy_count),0)::text as privacy_count,
        coalesce(sum(download_count),0)::text as download, count(distinct nullif(user_ip,''))::text as ip
      from logcatch.statistics_access_usage where ${between('stats_date')} and bsn_id = ${bsn}`).then((r) => { D.통계 = r[0]; });
  pg(`select privacy_type::text as t, sum(privacy_type_count)::text as n from logcatch.statistics_privacy_usage where ${between('stats_date')} and bsn_id = ${bsn} group by 1`).then((r) => { D.유형통계 = r; });
  pg(`select coalesce(sum(alert_count),0)::text as n from logcatch.statistics_alert_usage where ${between('stats_date')} and bsn_id = ${bsn}`).then((r) => { D.경보통계 = r[0].n; });
  pg(`select count(*)::text as access, count(*) filter (where is_privacy)::text as privacy_access, count(*) filter (where is_file_download)::text as download, count(distinct nullif(user_ip::text,''))::text as ip
      from logcatch.access_log where ${rawBetween} and bsn_id = ${bsn}`).then((r) => { D.원본 = r[0]; });
  pg(`select privacy_type::text as t, count(*)::text as n from logcatch.statistics_privacy_use where ${rawBetween} and bsn_id = ${bsn} group by 1`).then((r) => { D.유형원본 = r; });
  return cy.then(() => cy.wrap(D, { log: false }));
};
// 원본 로그가 하나도 없으면(보관 기간이 지나 지워진 경우) 0 과 비교하지 않고 「값 없음」 으로 적음
const raw = (D, k) => (Number(D.원본.access) === 0 && Number(D.통계.access) > 0 ? null : N(D.원본[k]));

// 생성된 보고서의 데이터셋 결과 (가장 최근 완료분)
const reportSets = () => pg(`select distinct on (dataset_id) dataset_id, definition_json->>'name' as name, target_key, provisional, updated_at::text as made, result_json
    from logcatch.report_renewal_dataset_execution where period_start = '${FROM}' and period_end = '${TO}' and status = 'complete'
    order by dataset_id, updated_at desc`).then((rows) => {
  const M = {};
  rows.forEach((r) => {
    const j = typeof r.result_json === 'string' ? JSON.parse(r.result_json) : r.result_json;
    M[r.name] = { id: r.dataset_id, 생성: r.made, 임시: r.provisional, 대상: r.target_key, rows: ((j && j.rows) || []).map((x) => Object.fromEntries((j.columns || []).map((c, i) => [String(c).toLowerCase(), x[i]]))) };
  });
  return cy.wrap(M, { log: false });
});

// ---- 이력 > 접속기록 이력 > 통합 : 「개인정보」 토글을 끄고/켜고 「전체 건수」 ----
//   opt : { from, to, 칸, 이름, 보조 } — 부서/소속 · 정보 사용자 조건을 더할 때 (기간을 안 주면 지난달)
const historyTotals = (sys, opt = {}) => {
  const H = { 요청: [] };
  const tag = opt.이름 ? `${sys}_${opt.이름}` : sys;
  cy.intercept('GET', '**/api/v1/access-log*/**', (req) => { H.요청.push(decodeURIComponent(req.url.replace(/^https?:\/\/[^/]+/, '')).slice(0, 400)); });
  cy.intercept('GET', /\/api\/v1\/access-log\?/, (req) => { H.요청.push(decodeURIComponent(req.url.replace(/^https?:\/\/[^/]+/, '')).slice(0, 400)); });
  cy.contains('button', '이력').click({ force: true });
  cy.wait(2500);
  cy.get('.v-list__tile__title').filter((i, e) => vis(e) && tx(e) === '접속기록 이력').first().click({ force: true });
  cy.wait(3000);
  cy.get('.tab-btn').filter((i, e) => vis(e) && tx(e) === '통합').first().click({ force: true });
  cy.wait(3000);
  const setHDate = (i, d) => S.setDate(i, d);
  setHDate(0, opt.from || FROM);
  setHDate(1, opt.to || TO);
  // 업무시스템 선택칸은 화면마다 다름 (콤보박스 / 검색 · 체크 목록) → 열린 목록에서 글자가 같은 항목을 누름
  cy.get('input[aria-label="업무시스템"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().closest('.v-input').find('.v-input__slot').click({ force: true });
  cy.wait(1500);
  cy.get('.menuable__content__active', { timeout: 10000 }).filter(':visible').last().then(($m) => {
    const hit = [...$m[0].querySelectorAll('*')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === sys)[0];
    if (!hit) throw new Error(`이력 업무시스템 목록에 ${sys} 없음 — ${tx($m[0]).slice(0, 200)}`);
    cy.wrap(hit).scrollIntoView().click({ force: true });
  });
  cy.get('body').type('{esc}', { force: true });
  cy.wait(800);
  // [12-29 수행] 목록은 Esc 로 닫히지 않고 화면의 다른 곳을 실제 마우스로 눌러야 닫힘
  const closeList = () => {
    cy.get('.c-headline').filter((i, e) => vis(e) && tx(e) === '검색 조건').first().realClick();
    cy.wait(800);
    cy.get('body').should(($b) => expect($b.find('.menuable__content__active').filter(':visible').length, '열린 선택 목록 없음').to.eq(0));
  };
  closeList();
  if (opt.칸) {
    // 부서/소속 · 정보 사용자 : 칸을 누르면 검색칸이 있는 목록이 열림 (이름 = strong, 계정 = small)
    const field = () => cy.get(`input[aria-label="${opt.칸}"]`).filter((i, e) => vis(e.closest('.v-input') || e)).first().closest('.v-input');
    const popup = () => cy.get('.menuable__content__active', { timeout: 10000 }).filter(':visible').should('have.length', 1);
    field().find('.v-input__slot').click({ force: true });
    cy.wait(1500);
    popup().find('input[type="text"]').first().clear({ force: true }).type(opt.이름, { force: true });
    cy.wait(2000);
    popup().then(($m) => {
      const all = [...$m[0].querySelectorAll('[role="option"]')].map((e) => ({ e, 이름: tx(e.querySelector('strong')) || tx(e), 보조: tx(e.querySelector('small')) }));
      const same = all.filter((o) => o.이름 === opt.이름);
      H.목록 = all.slice(0, 20).map((o) => `${o.이름} | ${o.보조}`);
      const hit = same.find((o) => [opt.보조, opt.번호, `#${opt.번호}`].filter(Boolean).includes(o.보조)) || same[0];
      if (!hit) throw new Error(`이력 「${opt.칸}」 목록에 ${opt.이름} 없음 — ${H.목록.join(', ') || tx($m[0]).slice(0, 200)}`);
      H.고른항목 = `${hit.이름} | ${hit.보조}${same.length > 1 ? ` (같은 이름 ${same.length}개)` : ''}`;
      cy.wrap(hit.e).scrollIntoView().click({ force: true });
    });
    cy.wait(800);
    closeList();
    // 고른 이름은 글자가 아니라 입력칸 값으로 표시됨 (예 : 「사원_1 (20260001)」)
    field().should(($f) => expect(`${tx($f[0])} ${$f.find('input').toArray().map((e) => e.value).join(' ')}`, `이력 「${opt.칸}」 에 고른 값`).to.include(opt.이름));
  }
  const toggle = () => cy.get('label').filter((i, e) => vis(e) && tx(e) === '개인정보').first().closest('.v-input').find('input').first();
  const total = (key, on) => {
    toggle().then(($i) => { if (($i.attr('aria-checked') === 'true') !== on) { cy.wrap($i).click({ force: true }); cy.wait(800); } });
    toggle().should('have.attr', 'aria-checked', String(on));
    cy.get('button').filter((i, e) => vis(e) && /^(search\s*)?검색$/.test(tx(e))).first().click({ force: true });
    cy.wait(5000);
    cy.get('body').then(($b) => { H[`${key}_조회전글자`] = (tx($b[0]).match(/전체\s*:\s*\S+/) || [''])[0]; });
    cy.get('.v-btn__content').filter((i, e) => vis(e) && /전체 건수/.test(tx(e))).first().click({ force: true });
    cy.get('.v-dialog--active', { timeout: 10000 }).filter(':visible').last().contains('.v-btn__content', '확인').click({ force: true });
    cy.wait(8000); // 앞서 조회한 건수가 남아 있을 수 있어 넉넉히 기다림
    cy.contains('div:visible', /전체\s*:\s*[\d,]+/, { timeout: 60000 }).invoke('text').then((t) => { H[key] = toNum((t.match(/전체\s*:\s*([\d,]+)/) || [])[1]); });
    cy.screenshot(`D03S_이력_${tag}_${key}`, { capture: 'viewport', overwrite: true });
  };
  total('전체', false);
  total('개인정보', true);
  return cy.then(() => cy.wrap(H, { log: false }));
};

// 카드를 누르면 나오는 하단 표 : 건수 칸 합계 (쪽 크기를 가장 크게 바꾼 뒤 한 쪽에 다 보일 때만 비교)
const tableUnderCard = (card, name) => {
  const R = { 카드: card };
  S.clickCard(card);
  cy.get('body').then(($b) => {
    const sz = $b.find('.list-pager .list-pager-size').toArray().filter(vis).pop();
    if (!sz) return;
    cy.wrap(sz.querySelector('.v-input__slot'), { log: false }).click({ force: true });
    cy.wait(800);
    cy.get('body').then(($c) => {
      const o = $c.find('.menuable__content__active .v-list__tile__title').toArray().filter(vis).map((e) => ({ e, n: toNum(tx(e)) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0];
      if (o) { cy.wrap(o.e, { log: false }).click({ force: true }); cy.wait(3000); } else cy.get('body').type('{esc}', { force: true });
    });
  });
  cy.get('body').then(($b) => {
    const t = $b.find('table').toArray().filter((e) => vis(e) && !e.closest('.v-dialog__content:not(.v-dialog__content--active)')).pop();
    if (!t) { R.상태 = '표 없음'; return; }
    const head = [...t.querySelectorAll('thead tr:first-child th')].map((e) => tx(e).replace(/arrow_(upward|downward)/g, '').trim());
    const body = [...t.querySelectorAll('tbody tr')].filter((r) => r.children.length >= head.length - 1 && r.children.length > 1).map((r) => [...r.children].map(tx));
    const pager = $b.find('.list-pager-info').toArray().filter(vis).map(tx).pop() || '';
    const m = pager.match(/(\d+)\s*-\s*(\d+)\s*\/\s*(\d+)/);
    R.머리 = head; R.행수 = body.length; R.쪽 = pager; R.예 = body.slice(0, 5);
    R.다보임 = !m || Number(m[2]) === Number(m[3]);
    // [12-29 확인] 카드를 누르면 나오는 표의 숫자 칸은 「개인정보 검출 항목 수」 (접속 건수가 아니라 개인정보 개수) → 유형별 도넛 합계와 비교
    const i = head.findIndex((h) => h === '개인정보 검출 항목 수');
    R.칸 = i >= 0 ? head[i] : '(건수 칸을 못 정함)';
    R.합계 = i >= 0 && R.다보임 ? sum(body.map((r) => toNum(r[i]) || 0)) : null;
    // 여러 쪽이면 보이는 줄이 모두 1개씩일 때 전체 줄 수(「1-100 / N」 의 N)를 합계로 봄
    if (i >= 0 && !R.다보임 && body.length && body.every((r) => toNum(r[i]) === 1)) { R.합계 = Number(m[3]); R.합계방법 = '전체 줄 수'; }
  });
  cy.screenshot(`D03S_${name}`, { capture: 'viewport', overwrite: true });
  return cy.then(() => cy.wrap(R, { log: false }));
};

const goStatus = () => { cy.contains('button', '현황').click({ force: true }); cy.wait(3000); };

describe(`03_1_Depth 현황 · 보고 통계 정합성 (${FROM} ~ ${TO})`, () => {
  // 한 항목만 다시 볼 때 : --env STAT_ONLY=정보사용자 · 여러 개는 STAT_ONLY=부서/정보사용자 (제목이 이 글자로 시작하는 테스트만 수행)
  beforeEach(function () {
    const only = Cypress.env('STAT_ONLY');
    if (only && !String(only).split('/').some((k) => this.currentTest.title.startsWith(k))) this.skip();
  });

  beforeEach(() => { A.ignoreErrors(); });

  SYSTEMS.forEach((sys) => {
    it(`업무시스템 ${sys} : 이력 = 현황 = 보고서 = DB`, { retries: 0 }, () => {
      const T = newTable();
      const X = { 업무시스템: sys, 기간: `${FROM} ~ ${TO}` };
      pg(`select bsn_id::text as id from logcatch.tbr_bsn_system where nm = '${sys}' order by bsn_id desc limit 1`).then((r) => {
        expect(r.length, `DB 에 업무시스템 ${sys}`).to.eq(1);
        X.id = r[0].id;
      });

      A.loginAdmin();
      S.watch();

      // 1) 현황 > 업무시스템 별
      goStatus();
      S.goTab('업무시스템');
      S.setPeriod(FROM, TO);
      S.pick('업무시스템', sys);
      S.search(8000);
      S.cards().then((c) => { X.카드 = c; });
      cy.screenshot(`D03S_현황_${sys}`, { capture: 'viewport', overwrite: true });
      cy.then(() => {
        X.차트 = { 유형: S.chartMap('7'), 경보: S.chartMap('27'), 업무시스템: S.chartMap('10'), 일별: S.chartDays('9453') };
        X.요청조건 = (S.REC.chart['21'] || {}).조건;
        save(`현황_${sys}`, X);
        expect(X.요청조건 && X.요청조건.startDate, '현황 요청 시작일').to.eq(FROM.replace(/-/g, ''));
        expect(X.요청조건 && X.요청조건.endDate, '현황 요청 종료일').to.eq(TO.replace(/-/g, ''));
      });
      tableUnderCard('개인정보 접속 건수', `현황표_${sys}`).then((r) => { X.하단표 = r; });

      // 2) 이력
      historyTotals(sys).then((h) => { X.이력 = h; });

      // 3) DB · 보고서
      cy.then(() => dbOf(X.id).then((d) => { X.DB = d; }));
      reportSets().then((m) => { X.보고서 = m; });

      // 4) 비교
      cy.then(() => {
        const { 카드: C, 차트: G, DB: D, 이력: H, 보고서: P } = X;
        const day = (id) => (G.일별 ? sum(G.일별.filter((x) => x.id === id).map((x) => x.값)) : null);
        const bi = ((P.SQL_BusinessSystemLogInspection || {}).rows || []).find((r) => String(r.bsn_id) === X.id);
        const bn = ((P.SQL_BSNTotal || {}).rows || []).find((r) => String(r.bsnsystemid) === X.id || r.nm === sys);
        const 생성 = P.SQL_BusinessSystemLogInspection ? `보고서 데이터 생성 ${P.SQL_BusinessSystemLogInspection.생성}` : '이 기간의 보고서 데이터 없음';

        T.add('접속 건수', { 이력: H.전체, 현황카드: C['접속 건수'], 현황일별차트: day('usage'), 보고서_업무시스템현황: bn ? N(bn.requestcount) : null, 통계테이블: N(D.통계.access), 원본로그: raw(D, 'access') });
        T.add('개인정보 접속 건수', { 이력: H.개인정보, 현황카드: C['개인정보 접속 건수'], 현황도넛: G.업무시스템 ? sum(Object.values(G.업무시스템)) : null, 현황일별차트: day('privacy'), 보고서_로그현황: bi ? N(bi.privacy_access_count) : null, 보고서_업무시스템현황: bn ? N(bn.privacyaccesscount) : null, 통계테이블: N(D.통계.privacy_access), 원본로그: raw(D, 'privacy_access') }, 생성);
        T.add('다운로드 건수', { 현황카드: C['다운로드 건수'], 현황일별차트: day('download'), 보고서_로그현황: bi ? N(bi.privacy_download_count) + N(bi.non_privacy_download_count) : null, 통계테이블: N(D.통계.download), 원본로그: raw(D, 'download') });
        T.add('경보 건수', { 현황카드: C['경보 건수'], 현황도넛: G.경보 ? sum(Object.values(G.경보)) : null, 통계테이블: N(D.경보통계) });
        T.add('접근 IP 주소 수', { 현황카드: C['접근 IP 주소'], 통계테이블: N(D.통계.ip), 원본로그: raw(D, 'ip') });
        T.add('접근 업무시스템 수', { 현황카드: C['접근 업무시스템'], 선택한수: Number(D.통계.access) > 0 ? 1 : 0 });
        // 개인정보 유형별 개수
        const types = [...new Set([...Object.keys(G.유형 || {}), ...D.유형통계.map((r) => r.t), ...D.유형원본.map((r) => r.t)])];
        const get = (a, t) => { const r = a.find((x) => x.t === t); return r ? N(r.n) : 0; };
        const 원본있음 = D.유형원본.length > 0 || D.유형통계.length === 0;
        types.forEach((t) => T.add(`개인정보 유형별 개수 (유형 ${t})`, { 현황도넛: G.유형 ? (G.유형[t] || 0) : null, 통계테이블: get(D.유형통계, t), 원본: 원본있음 ? get(D.유형원본, t) : null }));
        T.add('개인정보 개수 합계', { 현황유형도넛합: G.유형 ? sum(Object.values(G.유형)) : null, 현황하단표합: X.하단표.합계, 보고서_업무시스템현황: bn ? N(bn.privacyusagecount) : null, 접속통계: N(D.통계.privacy_count), 유형통계합: sum(D.유형통계.map((r) => r.n)), 원본합: 원본있음 ? sum(D.유형원본.map((r) => r.n)) : null });
        if (bi) T.note('보고서 「업무시스템 로그현황」 행', bi);
        if (bn) T.note('보고서 「업무시스템 현황」 행', bn);
        T.note('현황 하단 표', X.하단표);
        save(`전체기록_${sys}`, X);
        T.finish(`업무시스템_${sys}`, { 업무시스템: sys, 기간: X.기간, 이력요청: H.요청.slice(-6) });
      });
    });
  });

  it('기간별 트렌드 : 차트 · 표 = 통계 테이블', { retries: 0 }, () => {
    const T = newTable();
    const X = {};
    A.loginAdmin();
    S.watch();
    goStatus();
    S.goTab('트렌드');
    S.search(7000);
    cy.screenshot('D03S_트렌드', { capture: 'viewport', overwrite: true });
    cy.then(() => {
      const c = (S.REC.chart['9202'] || {}).조건;
      expect(c && c.startDate, '기간별 트렌드 요청').to.match(/^\d{8}$/);
      const iso = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
      X.from = iso(c.startDate); X.to = iso(c.endDate);
      X.유형 = S.chartDays('9202'); X.경보 = S.chartDays('9203'); X.TOP = S.chartMap('9201');
      X.표 = (S.REC.list.filter((r) => /period-trend\/details/.test(r.url) && r.rows).pop() || {}).rows || [];
      const w = `stats_date between '${X.from}' and '${X.to}'`;
      pg(`select stats_date::text as d, privacy_type::text as t, sum(privacy_type_count)::text as n from logcatch.statistics_privacy_usage where ${w} group by 1,2`).then((r) => { X.db유형 = r; });
      pg(`select stats_date::text as d, policy_id::text as t, sum(alert_count)::text as n from logcatch.statistics_alert_usage where ${w} group by 1,2`).then((r) => { X.db경보 = r; });
    });
    cy.then(() => {
      save('트렌드_전체기록', X);
      const compare = (제목, 화면, db) => {
        if (!화면) { T.add(제목, { 화면: null, 통계테이블: null }); return; }
        const m = {};
        // 오늘 값은 집계가 계속 바뀌므로 어제까지만 비교
        화면.filter((x) => x.d < TODAY).forEach((x) => { m[`${x.d}|${x.id}`] = { 화면: x.값, 통계테이블: 0 }; });
        db.filter((x) => x.d < TODAY).forEach((x) => { const k = `${x.d}|${x.t}`; (m[k] = m[k] || { 화면: 0, 통계테이블: 0 }).통계테이블 = Number(x.n); });
        const bad = Object.entries(m).filter(([, v]) => v.화면 !== v.통계테이블);
        T.add(`${제목} 합계`, { 화면: sum(Object.values(m).map((v) => v.화면)), 통계테이블: sum(Object.values(m).map((v) => v.통계테이블)) });
        bad.slice(0, 20).forEach(([k, v]) => T.add(`${제목} ${k.replace('|', ' · ')}`, v));
      };
      compare('개인정보 유형별 현황(날짜 · 유형)', X.유형, X.db유형);
      compare('이상행위 발생 현황(날짜 · 정책)', X.경보, X.db경보);
      Object.entries(X.TOP || {}).forEach(([id, n]) => T.add(`정책별 이상행위 TOP10 (정책 ${id})`, { TOP10: n, 발생현황차트합: X.경보 ? sum(X.경보.filter((x) => x.id === id).map((x) => x.값)) : null, 통계테이블: sum(X.db경보.filter((x) => x.t === id).map((x) => x.n)) }));
      // 하단 표 : 전 기간 대비 = 이번 값 - 전 기간 값, 전 기간 값 = 바로 앞 날짜의 값
      const key = (r) => `${r.dimId || r.dimName}`;
      const by = {};
      X.표.forEach((r) => { by[`${key(r)}|${r.bucketDate}`] = r; });
      const prev = (s) => { const d = new Date(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)) - 1); return S.ymd(d).replace(/-/g, ''); };
      // 첫 날짜는 전 기간이 없어 전 기간 값 · 차이가 오지 않음 → 계산 확인에서 뺌
      const badDiff = X.표.filter((r) => r.prevCount !== undefined && r.prevCount !== null).filter((r) => Number(r.diff) !== Number(r.privacyCount) - Number(r.prevCount));
      const badPrev = X.표.filter((r) => { const p = by[`${key(r)}|${prev(r.bucketDate)}`]; return p && r.prevCount !== undefined && r.prevCount !== null && Number(p.privacyCount) !== Number(r.prevCount); });
      if (X.표.length) {
        T.add('하단 표 : 전 기간 대비 계산이 틀린 행 수', { 틀린행: badDiff.length, 기대: 0 });
        T.add('하단 표 : 전 기간 값이 앞 날짜 값과 다른 행 수', { 틀린행: badPrev.length, 기대: 0 });
        if (badDiff.length || badPrev.length) T.note('틀린 행 예', { 계산: badDiff.slice(0, 5), 전기간: badPrev.slice(0, 5) });
      } else T.add('하단 표', { 표: null, 기대: null });
      T.finish('트렌드', { 기간: `${X.from} ~ ${X.to} (비교는 어제까지)`, 표행수: X.표.length });
    });
  });

  // 부서 별 · 정보사용자 별
  //   [12-29 수행] 고정한 부서 · 사용자는 지난달 값이 모두 0 이었음 (11월 접속은 전부 미등록 부서, 부서 정보는 12-10 부터)
  //   → 최근 30일(어제까지) 통계에서 접속이 가장 많은 부서 · 사용자를 DB 에서 골라 비교, 값이 0 이면 비교가 안 된 것으로 보고 실패
  //   부서는 화면 안내대로 「모든 소속 부서」 기준 (dept_ids 에 그 부서가 들어 있으면 포함)
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const F2 = Cypress.env('STAT_FROM') || S.ymd(new Date(yest.getFullYear(), yest.getMonth(), yest.getDate() - 29));
  const T2 = Cypress.env('STAT_TO') || S.ymd(yest);
  const inDept = (id) => `(coalesce(dept_ids,'') ~ '(^|[^0-9])${id}([^0-9]|$)' or dept_id = ${id})`;
  const TOPS = {
    부서: (bsn) => `select g.id::text as id, g.group_name as name, sum(s.access_count)::text as n from logcatch.statistics_access_usage s
        join logcatch.tbr_opr_user_group g on (coalesce(s.dept_ids,'') ~ ('(^|[^0-9])' || g.id || '([^0-9]|$)') or s.dept_id = g.id)
        where s.stats_date between '${F2}' and '${T2}' and s.bsn_id = ${bsn} and coalesce(g.status_cd,1) <> -1 group by 1,2 order by sum(s.access_count) desc limit 5`,
    정보사용자: (bsn) => `select u.id::text as id, u.name as name, max(s.user_account) as account, sum(s.access_count)::text as n from logcatch.statistics_access_usage s
        join logcatch.tbr_opr_user u on u.id = s.user_id
        where s.stats_date between '${F2}' and '${T2}' and s.bsn_id = ${bsn} and s.user_id > 0 group by 1,2 order by sum(s.access_count) desc limit 5`,
  };
  [['부서', '부서', 'deptId', inDept], ['정보사용자', '정보 사용자', 'userId', (id) => `user_id = ${id}`]].forEach(([tab, label, param, cond]) => {
    it(`${tab} 별 : 이력 = 현황 = DB = 원본 로그 (${F2} ~ ${T2})`, { retries: 0 }, () => {
      const T = newTable();
      const X = { 탭: tab, 기간: `${F2} ~ ${T2}` };
      pg(`select bsn_id::text as id from logcatch.tbr_bsn_system where nm = '${SYSTEMS[0]}' order by bsn_id desc limit 1`).then((r) => { X.bsn = r[0].id; });
      cy.then(() => pg(TOPS[tab](X.bsn)).then((r) => { X.후보 = r; expect(r.length, `${F2} ~ ${T2} 접속이 있는 ${tab}`).to.be.greaterThan(0); }));
      A.loginAdmin();
      S.watch();
      goStatus();
      S.goTab(tab);
      S.setPeriod(F2, T2);
      S.pick('업무시스템', SYSTEMS[0]);
      cy.then(() => S.pick(label, X.후보[0].name, [X.후보[0].id, X.후보[0].account]).then((v) => { X.선택 = v; }));
      S.search(8000);
      S.cards().then((c) => { X.카드 = c; });
      cy.screenshot(`D03S_현황_${tab}`, { capture: 'viewport', overwrite: true });
      cy.then(() => {
        X.차트 = { 유형: S.chartMap('7'), 경보: S.chartMap('27'), 업무시스템: S.chartMap('10'), 일별: S.chartDays('9453') };
        X.요청조건 = (S.REC.chart['21'] || {}).조건;
        save(`현황_${tab}`, X);
      });
      tableUnderCard('개인정보 접속 건수', `현황표_${tab}`).then((r) => { X.하단표 = r; });
      // DB 는 화면이 실제로 보낸 부서 · 사용자 번호로 조회
      cy.then(() => {
        const id = String((X.요청조건 || {})[param] || '');
        expect(id, `현황 요청의 ${param}`).to.match(/^\d+$/);
        const w = `stats_date between '${F2}' and '${T2}' and bsn_id = ${X.bsn} and ${cond(id)}`;
        pg(`select coalesce(sum(access_count),0)::text as access, coalesce(sum(privacy_access_count),0)::text as privacy_access, coalesce(sum(privacy_count),0)::text as privacy_count, coalesce(sum(download_count),0)::text as download, count(distinct nullif(user_ip,''))::text as ip from logcatch.statistics_access_usage where ${w}`).then((r) => { X.통계 = r[0]; });
        pg(`select coalesce(sum(privacy_type_count),0)::text as n from logcatch.statistics_privacy_usage where ${w}`).then((r) => { X.유형통계 = r[0].n; });
        pg(`select coalesce(sum(alert_count),0)::text as n from logcatch.statistics_alert_usage where ${w}`).then((r) => { X.경보통계 = r[0].n; });
        // [12-29] 통계 테이블 자체가 중복 집계돼도 알 수 있게 원본 로그(access_log 한 줄 = 접속 1건)와 이력 화면 건수도 함께 비교
        const rd = `access_date >= '${F2}' and access_date < '${nextDay(T2)}' and bsn_id = ${X.bsn}`;
        const rw = `${rd} and ${tab === '부서' ? `(${id} = any(dept_ids) or dept_id = ${id})` : `user_id = ${id}`}`;
        const cols = `count(*)::text as access, count(distinct id)::text as ids, count(*) filter (where is_privacy)::text as privacy_access, count(*) filter (where is_file_download)::text as download, count(distinct nullif(user_ip::text,''))::text as ip`;
        pg(`select ${cols} from logcatch.access_log where ${rw}`).then((r) => { X.원본 = r[0]; });
        pg(`select count(*)::text as n from logcatch.statistics_privacy_use where ${rw}`).then((r) => { X.유형원본 = r[0].n; });
        pg(`select access_date::date::text as d, count(*)::text as n from logcatch.access_log where ${rw} group by 1 order by 1`).then((r) => { X.원본일별 = r; });
        // 부서 · 사용자 값의 관계를 볼 자료 : 날짜마다 접속한 사용자와 그때 기록된 소속 부서
        pg(`select access_date::date::text as d, user_id::text as user_id, dept_id::text as dept_id, dept_ids::text as dept_ids, count(*)::text as n from logcatch.access_log where ${rd} group by 1,2,3,4 order by 1,5 desc`).then((r) => { X.일별_사용자_부서 = r; });
        // 인사연동으로 부서가 새 번호로 다시 만들어지면(Mantis 0039028) 이전 번호로 쌓인 기록은 지금 부서로 조회되지 않음 → 로그에 있는 부서 번호의 이름 · 상태와 같은 이름 전체 건수도 기록
        if (tab === '부서') {
          pg(`select to_jsonb(g)::text as j from logcatch.tbr_opr_user_group g where g.id in (select distinct unnest(dept_ids) from logcatch.access_log where ${rd}) or g.group_name = (select group_name from logcatch.tbr_opr_user_group where id = ${id}) order by g.id`).then((r) => { X.부서목록 = r.map((x) => JSON.parse(x.j)); });
          pg(`select g.id::text as id, g.status_cd::text as status, count(a.id)::text as n, min(a.access_date)::text as first, max(a.access_date)::text as last from logcatch.tbr_opr_user_group g left join logcatch.access_log a on g.id = any(a.dept_ids) and a.access_date >= '${F2}' and a.access_date < '${nextDay(T2)}' and a.bsn_id = ${X.bsn}
            where g.group_name = (select group_name from logcatch.tbr_opr_user_group where id = ${id}) group by 1,2 order by 1`).then((r) => { X.같은이름부서 = r; });
        }
        cy.then(() => save(`원본로그_${tab}`, { 기간: X.기간, 부서목록: X.부서목록, 같은이름부서: X.같은이름부서, 통계: X.통계, 원본: X.원본, 유형원본: X.유형원본, 원본일별: X.원본일별, 일별_사용자_부서: X.일별_사용자_부서 }));
        const pickd = X.후보.find((c) => c.id === id) || X.후보[0];
        historyTotals(SYSTEMS[0], { from: F2, to: T2, 칸: tab === '부서' ? '부서/소속' : '정보 사용자', 이름: pickd.name, 보조: pickd.account, 번호: pickd.id }).then((h) => { X.이력 = h; });
      });
      cy.then(() => {
        const { 카드: C, 차트: G, 통계: D, 원본: O, 이력: H } = X;
        const day0 = (X.원본일별 || []).reduce((a, r) => { a[r.d] = Number(r.n); return a; }, {});
        const day = (k) => (G.일별 ? sum(G.일별.filter((x) => x.id === k).map((x) => x.값)) : null);
        T.add('접속 건수', { 현황카드: C['접속 건수'], 현황일별차트: day('usage'), 통계테이블: N(D.access), 원본로그: N(O.access), 원본로그_중복뺀수: N(O.ids), 이력: H.전체 });
        const diffDays = (G.일별 || []).filter((x) => x.id === 'usage' && x.값 !== (day0[x.d] || 0)).map((x) => `${x.d} 현황 ${x.값} 원본 ${day0[x.d] || 0}`);
        T.add('날짜별 접속 건수가 다른 날 수', { 현황_원본: diffDays.length, 기대: 0 }, diffDays.join(', ') || undefined);
        T.add('개인정보 접속 건수', { 현황카드: C['개인정보 접속 건수'], 현황도넛: G.업무시스템 ? sum(Object.values(G.업무시스템)) : null, 현황일별차트: day('privacy'), 통계테이블: N(D.privacy_access), 원본로그: N(O.privacy_access), 이력: H.개인정보 });
        T.add('다운로드 건수', { 현황카드: C['다운로드 건수'], 현황일별차트: day('download'), 통계테이블: N(D.download), 원본로그: N(O.download) });
        T.add('경보 건수', { 현황카드: C['경보 건수'], 현황도넛: G.경보 ? sum(Object.values(G.경보)) : null, 통계테이블: N(X.경보통계) });
        T.add('접근 IP 주소 수', { 현황카드: C['접근 IP 주소'], 통계테이블: N(D.ip), 원본로그: N(O.ip) });
        T.add('개인정보 개수 합계', { 현황유형도넛합: G.유형 ? sum(Object.values(G.유형)) : null, 현황하단표합: X.하단표.합계, 접속통계: N(D.privacy_count), 유형통계합: N(X.유형통계), 원본합: N(X.유형원본) });
        T.note('이력 조회 조건', { 고른항목: H.고른항목, 목록: H.목록, 요청: H.요청.filter((u) => /access-log\?/.test(u)) });
        if (X.같은이름부서) T.note('이름이 같은 부서별 원본 로그 건수', X.같은이름부서);
        T.note('현황 하단 표', X.하단표);
        save(`전체기록_${tab}`, X);
        T.finish(tab, { 선택: X.선택, 후보: X.후보, 기간: X.기간, 요청조건: X.요청조건 });
        cy.then(() => expect(C['접속 건수'], `${X.선택} 접속 건수 (0 이면 비교 의미 없음)`).to.be.greaterThan(0));
      });
    });
  });

  // [12-29] 「개인정보접속 종합 보고서」(14) : 2026-11 분은 데이터셋이 없어(0039652) 만들 수 없음 → 데이터셋이 모두 준비된 가장 최근 기간으로 비교
  //   기간에 집계한 날이 들어 있으면 그 뒤에 쌓인 접속은 보고서에 없음 → 기대값 = 전날까지의 통계 + 집계 시각까지의 원본 로그
  //   기대값과 달라도 「전날까지의 통계 ~ 지금 통계」 사이면 집계 시점 차이로 보고 판정하지 않음(참고)
  it('종합보고서 : 데이터셋 = 통계 테이블 = 원본 로그 (개인정보접속 종합 보고서)', { retries: 0 }, () => {
    const T = newTable();
    const X = {};
    pg(`select period_start::text as "from", period_end::text as "to", max(updated_at)::text as made, count(distinct dataset_id)::text as n
        from logcatch.report_renewal_dataset_execution where status = 'complete' and dataset_id = 'DS0054' group by 1,2 order by 2 desc, 1 desc limit 1`).then((r) => {
      expect(r.length, '「개인정보접속 종합 보고서」 데이터가 준비된 기간').to.eq(1);
      Object.assign(X, { from: r[0].from, to: r[0].to, 집계: r[0].made.slice(0, 19) });
    });
    cy.then(() => {
      pg(`select distinct on (dataset_id) dataset_id, definition_json, target_key, updated_at::text as made, result_json
          from logcatch.report_renewal_dataset_execution where period_start = '${X.from}' and period_end = '${X.to}' and status = 'complete' order by dataset_id, updated_at desc`).then((rows) => {
        const obj = (v) => (typeof v === 'string' ? JSON.parse(v) : v) || {};
        X.D = Object.fromEntries(rows.map((r) => { const j = obj(r.result_json); const f = obj(r.definition_json); return [r.dataset_id, { 이름: f.name, 생성: r.made, 대상: r.target_key, 열: j.columns, 잘림: j.truncated, 행수: (j.rows || []).length, rows: (j.rows || []).map((x) => Object.fromEntries((j.columns || []).map((c, i) => [String(c).toLowerCase(), x[i]]))), sql: f.generation_sql }]; }));
        X.대상 = JSON.parse(Object.values(X.D).find((d) => d.대상 && JSON.parse(d.대상).length).대상).join(',');
        // 데이터셋마다 집계 시각이 조금씩 다름 → 가장 이른 시각을 기준으로 함
        save('종합보고서_데이터셋', { 기간: `${X.from} ~ ${X.to}`, 집계: X.집계, 대상: X.대상, 데이터셋: X.D });
      });
    });
    cy.then(() => {
      const day = X.집계.slice(0, 10);
      X.부분 = day <= X.to; // 기간 안에 집계한 날이 들어 있음
      const inBsn = `coalesce(bsn_id,0) in (${X.대상})`;
      const cols = 'coalesce(sum(access_count),0)::text as access, coalesce(sum(privacy_access_count),0)::text as privacy_access, coalesce(sum(privacy_count),0)::text as privacy_count, coalesce(sum(download_count),0)::text as download';
      const usage = (k, cond) => pg(`select ${cols} from logcatch.statistics_access_usage where stats_date between '${X.from}' and '${X.to}' and ${inBsn} ${cond}`).then((r) => { X[k] = r[0]; });
      usage('지금통계', '');
      usage('전날까지통계', X.부분 ? `and stats_date < '${day}'` : '');
      pg(`select count(*)::text as access, count(*) filter (where is_privacy)::text as privacy_access, count(*) filter (where is_file_download)::text as download
          from logcatch.access_log where access_date >= '${day}' and access_date <= '${X.집계}' and ${inBsn}`).then((r) => { X.당일원본 = X.부분 ? r[0] : { access: '0', privacy_access: '0', download: '0' }; });
      pg(`select count(*)::text as n from logcatch.statistics_privacy_use where access_date >= '${day}' and access_date <= '${X.집계}' and ${inBsn}`).then((r) => { X.당일원본.privacy_count = X.부분 ? r[0].n : '0'; });
      pg(`select to_char(access_date, 'YYYY-MM-DD HH24') as h, bsn_id::text as bsn, count(*)::text as n from logcatch.access_log where access_date >= '${day}' and access_date < '${nextDay(day)}' group by 1,2 order by 1,2`).then((r) => { X.집계한날_시간별 = r; });
    });
    // 나머지 데이터셋을 맞춰 볼 수 있게 통계 원자료를 남김 (앞 달 1일부터)
    cy.then(() => {
      const [y, m] = X.from.split('-').map(Number);
      const since = S.ymd(new Date(y, m - 2, 1));
      X.S = {};
      const dump = (t) => pg(`select to_jsonb(s)::text as j from logcatch.${t} s where stats_date between '${since}' and '${X.to}' limit 60000`).then((r) => {
        expect(r.length, `${t} 행 수 (60000행에서 잘리지 않음)`).to.be.lessThan(60000);
        X.S[t.split('_')[1]] = r.map((x) => JSON.parse(x.j));
        save(`종합보고서_통계_${t}`, { since, to: X.to, 행수: r.length, rows: X.S[t.split('_')[1]] });
      });
      ['statistics_access_usage', 'statistics_privacy_usage', 'statistics_alert_usage'].forEach(dump);
      pg('select to_jsonb(g)::text as j from logcatch.tbr_opr_user_group g').then((r) => { X.부서 = r.map((x) => JSON.parse(x.j)); });
      // 보고서에 들어간 마지막 통계 날짜(집계한 날의 전날 또는 기간 끝)까지의 원본 로그와 누적 통계
      //   집계한 날의 접속이 이미 통계에 반영된 뒤 만들면 그날 수치도 보고서에 들어감 (12-29 17:26 분에서 확인)
      const day = X.집계.slice(0, 10);
      const d9 = ((X.D.DS0009 || {}).rows || [])[0];
      X.당일포함 = X.부분 && (((X.D.DS0054 || {}).rows || []).some((r) => r.statsdate === day) || (!!d9 && N(d9.access_count) > N(X.전날까지통계.access)));
      const end = X.부분 && !X.당일포함 ? day : nextDay(X.to);
      const raw = `access_date >= '${X.from}' and ${X.당일포함 ? `access_date <= '${X.집계}'` : `access_date < '${end}'`} and coalesce(bsn_id,0) in (${X.대상})`;
      pg(`select count(*) filter (where is_privacy)::text as privacy_access from logcatch.access_log where ${raw}`).then((r) => { X.원본 = r[0]; });
      pg(`select privacy_type::text as t, count(*)::text as n from logcatch.statistics_privacy_use where ${raw} group by 1`).then((r) => {
        X.유형원본 = Object.fromEntries(r.map((x) => [x.t, Number(x.n)]));
        X.원본.privacy_count = sum(r.map((x) => x.n));
      });
      pg(`select coalesce(bsn_id,0)::text as b, coalesce(sum(privacy_count),0)::text as n, coalesce(sum(access_count),0)::text as a from logcatch.statistics_access_usage
          where stats_date < '${end}' and coalesce(bsn_id,0) in (${X.대상}) group by 1`).then((r) => { X.누적 = Object.fromEntries(r.map((x) => [x.b, { n: Number(x.n), a: Number(x.a) }])); });
    });
    cy.then(() => {
      const f = ((X.D.DS0009 || {}).rows || [])[0];
      const bi = (X.D.BI0001 || {}).rows;
      const add = (항목, 보고서, k) => {
        const 전날 = N(X.전날까지통계[k]); const 지금 = N(X.지금통계[k]); const 기대 = 전날 + N(X.당일원본[k]);
        const v = { 보고서, 기대, 전날까지통계: 전날, 집계시각까지원본: N(X.당일원본[k]), 지금통계: 지금 };
        if (보고서 !== null && 보고서 !== 기대 && X.부분 && 보고서 >= 전날 && 보고서 <= 지금) T.note(항목, v, '집계 시점 차이 범위 안');
        else T.add(항목, { 보고서, 기대 }, JSON.stringify(v));
      };
      add('접속 건수', f ? N(f.access_count) : null, 'access');
      add('개인정보 접속 건수', f ? N(f.privacy_access_count) : null, 'privacy_access');
      add('개인정보 접속 건수 (업무시스템 행 합계)', bi ? sum(bi.map((r) => r.privacy_access_count)) : null, 'privacy_access');
      add('개인정보 개수', f ? N(f.privacy_count) : null, 'privacy_count');
      add('다운로드 건수', f ? N(f.download_count) : null, 'download');
      // 세부 항목 : 유형 · 업무시스템 · 부서 · 사용자 · 기간별 추이 · 이상행위 · 소명 · 누적
      //   집계 뒤에 그날 접속이 더 들어왔으면 지금 통계와는 맞지 않음 → 세부 비교는 하지 않고 이유를 남김 (보고서를 다시 만들고 수행)
      const 보고 = { access: f ? N(f.access_count) : null, privacy_access: f ? N(f.privacy_access_count) : null, privacy_count: f ? N(f.privacy_count) : null };
      const ks = Object.keys(보고).filter((k) => 보고[k] !== null);
      const 뒤에들어옴 = X.당일포함 && ks.every((k) => 보고[k] <= N(X.지금통계[k])) && ks.some((k) => 보고[k] < N(X.지금통계[k]));
      if (뒤에들어옴) T.note('세부 항목 비교 안 함', { 보고서: 보고, 지금통계: X.지금통계 }, '집계 뒤에 접속이 더 들어옴 : 보고서를 다시 만든 뒤 수행');
      const C = compare14(X.D, X.S, { from: X.from, to: X.to, day: X.집계.slice(0, 10), 부분: X.부분 && !X.당일포함, ids: X.대상.split(','), 부서: X.부서, 원본: X.원본, 유형원본: X.유형원본, 누적: X.누적 });
      if (!뒤에들어옴) C.rows.forEach((r) => T.add(r.항목, r.값, r.메모));
      // 부서 · 사용자 부분은 소속 부서마다 한 번씩 세어 보고서 전체보다 클 수 있음 → 판정하지 않고 값만 남김 (12-29 확인 중)
      T.note('사용자 부분 전체 ↔ 보고서 전체', { 개수_사용자부분: C.사용자전체, 개수_보고서전체: C.보고서전체, 접속_사용자부분: C.사용자전체접속, 접속_보고서전체: C.보고서전체접속 }, '여러 부서에 속한 사용자를 부서마다 한 번씩 셈');
      T.note('데이터셋별 행 수', Object.fromEntries(Object.entries(X.D).map(([id, d]) => [`${id} ${d.이름}`, d.행수])));
      save('종합보고서_전체기록', { ...X, D: undefined, S: undefined });
      T.finish('종합보고서', { 기간: `${X.from} ~ ${X.to}`, 집계: X.집계 });
    });
  });

  it('보고서 : 데이터셋끼리 · 통계 테이블 · 다운로드 파일', { retries: 0 }, () => {
    const T = newTable();
    const X = { 기간: `${FROM} ~ ${TO}` };
    pg(`select dataset_id, definition_json->>'name' as name, status, provisional::text as provisional, updated_at::text as at from logcatch.report_renewal_dataset_execution where period_start = '${FROM}' and period_end = '${TO}' order by 1`).then((r) => {
      save('보고서_데이터셋상태', { 기간: X.기간, 상태별: r.reduce((a, x) => { a[x.status] = (a[x.status] || 0) + 1; return a; }, {}), 목록: r });
    });
    reportSets().then((m) => {
      X.보고서 = m;
      save('보고서_데이터셋', m);
      expect(Object.keys(m).length, `${FROM} ~ ${TO} 보고서 데이터 (없으면 보고 > 보고서에서 해당 달 보고서를 먼저 만들어야 함)`).to.be.greaterThan(0);
    });
    cy.then(() => {
      const one = Object.values(X.보고서).find((d) => d.대상 && JSON.parse(d.대상).length);
      const ids = JSON.parse(one.대상).join(',');
      X.대상 = ids;
      const pf = new Date(Number(FROM.slice(0, 4)), Number(FROM.slice(5, 7)) - 2, 1);
      const pt = new Date(Number(FROM.slice(0, 4)), Number(FROM.slice(5, 7)) - 1, 0);
      const q = (a, b) => `stats_date between '${a}' and '${b}' and coalesce(bsn_id,0) in (${ids})`;
      const usage = (a, b, k) => pg(`select coalesce(sum(access_count),0)::text as access, coalesce(sum(privacy_access_count),0)::text as privacy_access, coalesce(sum(privacy_count),0)::text as privacy_count, coalesce(sum(download_count),0)::text as download from logcatch.statistics_access_usage where ${q(a, b)}`).then((r) => { X[k] = r[0]; });
      usage(FROM, TO, '이번달');
      usage(S.ymd(pf), S.ymd(pt), '지난달');
      pg(`select privacy_type::text as t, sum(privacy_type_count)::text as n from logcatch.statistics_privacy_usage where ${q(FROM, TO)} group by 1`).then((r) => { X.유형 = r; });
      pg(`select table_name as t, string_agg(column_name||':'||data_type, ', ' order by ordinal_position) as c from information_schema.columns where table_schema = 'logcatch' and table_name ilike '%anomaly_alert%' group by 1`).then((r) => { X.경보원본테이블 = r; });
    });
    cy.then(() => {
      const P = X.보고서;
      const item = (re) => ((P.SQL_PrivacyAccessStatus || {}).rows || []).find((r) => re.test(String(r.itemname).trim()));
      const mon = (r, k = 'monthcount') => (r ? N(r[k]) : null);
      const f = ((P.SQL_FileDownloadStatus || {}).rows || [])[0];
      const bi = (P.SQL_BusinessSystemLogInspection || {}).rows;
      T.add('접속 건수 (전체)', { 점검현황: mon(item(/^접속 건수/)), 다운로드현황: f ? N(f.access_count) : null, 통계테이블: N(X.이번달.access) });
      T.add('개인정보 접속 건수 (전체)', { 점검현황: mon(item(/^개인정보 접속 건수/)), 다운로드현황: f ? N(f.privacy_access_count) : null, 업무시스템행합계: bi ? sum(bi.map((r) => r.privacy_access_count)) : null, 통계테이블: N(X.이번달.privacy_access) });
      T.add('개인정보 개수 (전체)', { 다운로드현황: f ? N(f.privacy_count) : null, 유형별합계: P.SQL_PrivacyStatus ? sum(P.SQL_PrivacyStatus.rows.map((r) => r.monthcount)) : null, 통계테이블: N(X.이번달.privacy_count) });
      T.add('다운로드 건수 (전체)', { 다운로드현황: f ? N(f.download_count) : null, 다운로드현황_이번달: f ? N(f.monthcount) : null, 통계테이블: N(X.이번달.download) });
      T.add('지난달 접속 건수', { 점검현황: mon(item(/^접속 건수/), 'lastmonthcount'), 통계테이블: N(X.지난달.access) });
      T.add('지난달 개인정보 접속 건수', { 점검현황: mon(item(/^개인정보 접속 건수/), 'lastmonthcount'), 통계테이블: N(X.지난달.privacy_access) });
      T.add('지난달 다운로드 건수', { 다운로드현황: f ? N(f.lastmonthcount) : null, 통계테이블: N(X.지난달.download) });
      ((P.SQL_PrivacyStatus || {}).rows || []).forEach((r) => { const d = X.유형.find((x) => x.t === String(r.privacytypecd)); T.add(`개인정보 유형별 (${r.itemname})`, { 보고서: N(r.monthcount), 통계테이블: d ? N(d.n) : 0 }); });
      if (P.SQL_PrivacyStatus) X.유형.filter((x) => !P.SQL_PrivacyStatus.rows.some((r) => String(r.privacytypecd) === x.t)).forEach((x) => T.add(`개인정보 유형별 (유형 ${x.t})`, { 보고서: 0, 통계테이블: N(x.n) }, '보고서에 이 유형의 행이 없음'));
      const blank = Object.entries(P).flatMap(([n, d]) => d.rows.filter((r) => Object.entries(r).some(([k, v]) => /name$|^nm$/.test(k) && (v === null || /^(null|undefined)?( data)?$/i.test(String(v).trim())))).map(() => n));
      T.add('이름이 비었거나 null 인 행 수 (0039578)', { 보고서: blank.length, 기대: 0 }, blank.length ? `데이터셋 ${[...new Set(blank)].join(', ')}` : undefined);
      T.note('보고서 점검 현황 행', (P.SQL_PrivacyAccessStatus || {}).rows);
      T.note('보고서 데이터 생성 시각', Object.fromEntries(Object.entries(P).map(([n, d]) => [`${d.id} ${n}`, d.생성])), '생성 뒤에 통계가 다시 집계되면 차이가 날 수 있음');
    });

    // 화면 : 보고서 목록 → 준비된 보고서 PDF · PPTX 다운로드
    // 보고서마다 필요한 데이터셋과 상태 (2026-11 「개인정보접속 종합 보고서」 는 「통계 미집계」 인데 통계 데이터 화면에는 모두 「준비됨」 만 나옴 → 빠진 데이터셋 기록)
    const R = { 목록: [], 구성: [] };
    cy.intercept('GET', /\/report-renewal\/configurations(\/view\?.*|\?.*)?$/, (req) => {
      delete req.headers['if-none-match'];
      req.continue((res) => {
        try {
          const b = typeof res.body === 'string' ? JSON.parse(res.body) : res.body;
          if (/\/view\?/.test(req.url)) R.목록.push({ url: req.url.replace(/^https?:\/\/[^/]+/, ''), items: b.items || b }); else R.구성 = b.items || b.configurations || b;
        } catch (e) { R.오류 = String(e); }
      });
    });
    A.loginAdmin();
    cy.contains('button', '보고').click({ force: true });
    cy.wait(3500);
    cy.get('body').then(($b) => {
      const sub = $b.find('.v-list__tile__title').toArray().filter((e) => vis(e) && tx(e) === '보고서')[0];
      if (sub) { cy.wrap(sub).click({ force: true }); cy.wait(3000); }
    });
    cy.get('.tab-btn', { timeout: 30000 }).filter((i, e) => vis(e) && /^(정기 보고서|보고서)$/.test(tx(e))).should('have.length.at.least', 1);
    // 「보고서 관리」 탭을 열면 보고서 구성(필요한 데이터셋 번호)을 조회함 → 기록한 뒤 「보고서」 탭으로 돌아옴
    ['보고서 관리', '보고서'].forEach((t) => {
      cy.get('.tab-btn').filter((i, e) => vis(e) && (tx(e) === t || (t === '보고서' && tx(e) === '정기 보고서'))).first().click({ force: true });
      cy.wait(3000);
    });
    cy.get('tbody tr', { timeout: 20000 }).filter((i, e) => vis(e) && tx(e).includes(`${FROM} ~ ${TO}`)).first().find('button')
      .filter((i, e) => /보고서 목록/.test(tx(e))).first().click({ force: true });
    cy.wait(3000);
    cy.then(() => {
      const all = (Array.isArray(R.구성) ? R.구성 : []).map((c) => ({ id: c.id, 이름: c.name, 필요: c.datasetIds }));
      const out = R.목록.flatMap((v) => v.items.map((it) => ({ url: v.url, id: it.configurationId, 이름: it.name, 상태: it.status, 데이터상태: it.dataStatus,
        데이터셋: (it.datasets || []).map((d) => ({ id: d.datasetId || d.dataset_id, 이름: d.datasetName, 상태: d.status, 행: d.rowCount })) })));
      out.forEach((o) => {
        const c = all.find((x) => String(x.id) === String(o.id));
        if (c && c.필요) o.준비안됨 = [...new Set(c.필요)].filter((d) => !o.데이터셋.some((x) => x.id === d && x.상태 === 'ready'));
      });
      // [Mantis 0039652 · 2.9.16.0] 정기 생성 보고서에 필요한 데이터셋이 없는데 통계 데이터 화면에 「미생성」 으로 나오지 않음 → 판정하지 않고 빠진 데이터셋을 결과 표에 남김 (수정 버전에서 화면과 함께 재확인)
      const lack = Object.fromEntries(out.filter((o) => (o.준비안됨 || []).length).map((o) => [o.이름, o.준비안됨]));
      if (Object.keys(lack).length) T.note('데이터셋이 준비되지 않은 정기 생성 보고서 (0039652)', lack);
      save('보고서_필요데이터셋', { 기간: X.기간, 보고서별: out, 구성: all, 구성원문: all.length ? undefined : R.구성, 오류: R.오류 });
    });
    const dlg = () => cy.get('.v-dialog--active', { timeout: 15000 }).filter(':visible').last();
    X.파일 = [];
    ['PDF', 'PPTX'].forEach((fmt) => {
      dlg().find('.report-format-toggle button').filter((i, e) => tx(e) === fmt).first().click({ force: true });
      cy.wait(1000);
      cy.task('readDirectory', 'cypress/downloads').then((before) => {
        dlg().then(($d) => {
          const r = $d.find('tbody tr').toArray().filter((e) => vis(e) && /출력 가능/.test(tx(e)))[0];
          const b = r && [...r.querySelectorAll('button')].find((e) => /file_download/.test(tx(e)) && !e.disabled);
          if (r) X.보고서이름 = tx(r).slice(0, 80);
          if (!b) { cy.log(`⚠️ ${fmt} 로 받을 수 있는 보고서 없음`); return; }
          cy.wrap(b).click({ force: true });
        });
        const waitFile = (left) => cy.task('readDirectory', 'cypress/downloads', { log: false }).then((after) => {
          const n = after.filter((x) => !before.includes(x) && new RegExp(`\\.${fmt}$`, 'i').test(x))[0];
          if (n) return cy.wrap(n, { log: false });
          if (left <= 0) return cy.wrap(null, { log: false });
          cy.wait(2000, { log: false });
          return waitFile(left - 1);
        });
        waitFile(30).then((n) => {
          X.파일.push({ 형식: fmt, 이름: n });
          if (!n) return;
          cy.wait(1500);
          cy.task('reportFileInfo', `cypress/downloads/${n}`).then((info) => {
            Object.assign(X.파일[X.파일.length - 1], { 크기: info.size, 형식맞음: info.ok, 글자수: (info.text || '').length, 글자: (info.text || '').slice(0, 60000) });
          });
        });
      });
    });
    cy.screenshot('D03S_보고서목록', { capture: 'viewport', overwrite: true });
    cy.then(() => {
      save('보고서_전체기록', X);
      X.파일.forEach((f) => T.add(`${f.형식} 다운로드`, { 파일: f.이름 && f.형식맞음 && f.크기 > 1000 ? 1 : 0, 기대: 1 }, `${X.보고서이름} · ${f.이름 || '파일이 생기지 않음'} · ${f.크기 || 0} bytes`));
      // PPTX 안의 글자에 보고서 데이터 값이 그대로 있는지 (글자가 그림으로 들어가면 비교 못 함)
      const p = X.파일.find((f) => f.형식 === 'PPTX');
      const txt = p && p.글자 ? p.글자.replace(/,/g, '') : '';
      (((X.보고서.SQL_PrivacyAccessStatus || {}).rows) || []).forEach((r) => {
        if (!txt || !/월간 개인정보 처리행위/.test(X.보고서이름)) return;
        const has = new RegExp(`(^|\\D)${Number(r.monthcount)}(\\D|$)`).test(txt);
        T.add(`PPTX 글자에 「${r.itemname}」 값`, { 데이터: Number(r.monthcount), 파일: has ? Number(r.monthcount) : -1 }, has ? undefined : '파일 글자에서 못 찾음 (-1)');
      });
      T.finish('보고서', { 기간: X.기간, 대상업무시스템: X.대상, 보고서: X.보고서이름 });
    });
  });
});
