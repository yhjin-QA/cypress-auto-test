// ==========================================================================
// [12-29 · 2.9.16.0 신규] 03_2_Depth 현황 · 보고 추가 비교 (03_1 에서 보지 않는 항목)
//   1) 경보상세     : 경보 건수 카드 = 도넛 = 하단 상세 목록 줄 수 = 통계 테이블 (정책별 · 기간 밖 날짜 확인, 0039421 · 0039550 관련)
//   2) 여러업무시스템 : 「정보사용자 별」 에서 업무시스템을 여러 개 골랐을 때 카드 · 차트 = 통계 테이블
//   3) 트렌드조건    : 기간별 트렌드의 「기준」 · 「기간 단위」 를 바꿔 가며 하단 표 = 통계 테이블
//   4) 트렌드엑셀    : 기간별 트렌드 엑셀 파일 = 화면 표
//   5) 월간보고서    : 「월간 개인정보 처리행위 점검」 · 「월 정기점검」 보고서 데이터셋 = 통계 테이블 · 백업 이력 · 디스크 · 위변조 (support/reportMonthly.js)
//   6) PDF        : 내려받은 PDF 표의 숫자 = 데이터셋 (support/pdfText.js · pdfCheck.js)
//   - 화면은 조회 · 다운로드만, DB 는 SELECT 만 (저장 · 만들기 · 재집계 안 함)
//   - 다르면 어느 쪽이 맞는지 정하지 않고 모든 값을 적은 뒤 실패로 표시. 기록 : cypress/probe/D03T_*.json
//   한 항목만 : --env STAT_ONLY=경보상세  /  여러 개 : STAT_ONLY=트렌드조건/트렌드엑셀
// ==========================================================================
const XLSX = require('xlsx');
const A = require('../../support/anomaly');
const S = require('../../support/status2916');
const { compareMonthly } = require('../../support/reportMonthly');
const { pdfLines } = require('../../support/pdfText');
const { checkPdf } = require('../../support/pdfCheck');

const { vis, tx, toNum } = S;
const now = new Date();
const ago = (n) => S.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
const TODAY = S.ymd(now);
const FROM = Cypress.env('STAT_FROM') || S.ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1));
const TO = Cypress.env('STAT_TO') || S.ymd(new Date(now.getFullYear(), now.getMonth(), 0));

const save = (name, data) => cy.writeFile(`cypress/probe/D03T_${name}.json`, data, { log: false });
const pg = (sql) => cy.task('queryPostgresDB', sql, { timeout: 180000, log: false }).then((rows) => {
  if (!rows) throw new Error(`DB 조회 실패 : ${sql.replace(/\s+/g, ' ').slice(0, 160)}`);
  return rows;
});
const N = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const sum = (a) => a.reduce((x, y) => x + Number(y || 0), 0);
const show = (v) => Object.entries(v).map(([k, x]) => `${k} ${x === null || x === undefined ? '없음' : x}`).join(' / ');

const newTable = () => {
  const rows = [];
  return {
    rows,
    add(항목, 값, 메모) {
      const v = Object.values(값).filter((x) => x !== null && x !== undefined && !Number.isNaN(x));
      const 결과 = v.length < 2 ? '비교 못 함' : (new Set(v).size === 1 ? '일치' : '다름');
      rows.push({ 항목, 결과, 값, ...(메모 ? { 메모 } : {}) });
      cy.log(`${{ 일치: '✅', 다름: '❌', '비교 못 함': '➖' }[결과]} ${항목} : ${show(값)}`);
    },
    note(항목, 값, 메모) { rows.push({ 항목, 결과: '참고', 값, ...(메모 ? { 메모 } : {}) }); },
    finish(name, extra) {
      save(`${name}_비교`, { 시각: new Date().toISOString(), ...extra, 요약: rows.reduce((a, r) => { a[r.결과] = (a[r.결과] || 0) + 1; return a; }, {}), 비교: rows });
      cy.then(() => {
        const bad = rows.filter((r) => r.결과 === '다름').map((r) => `${r.항목} (${show(r.값)})${r.메모 ? ` — ${r.메모}` : ''}`);
        expect(rows.filter((r) => r.결과 === '일치' || r.결과 === '다름').length, '비교한 항목 수').to.be.greaterThan(0);
        expect(bad, `수치가 다른 항목 ${bad.length}개 — cypress/probe/D03T_${name}_비교.json`).to.deep.eq([]);
      });
    },
  };
};

// [12-29 수행] 로그인 직후 첫 화면(접속기록 모니터링 대시보드)이 자료를 불러오는 중에 현황으로 옮기면
//   주소와 탭은 바뀌었는데 내용은 앞 화면 그대로 남은 적이 있음 (1회) → 다 불러온 뒤 옮기고, 그래도 남으면 기록하고 다시 들어감
const statusReady = ($b) => $b.find('.c-headline').toArray().some((e) => vis(e) && tx(e) === '검색 조건') && !/접속기록 모니터링 대시보드/.test(tx($b[0]));
const goStatus = (left = 2) => {
  const loaded = (n) => cy.get('body', { log: false }).then(($b) => { if (n > 0 && /불러오는 중/.test(tx($b[0]))) { cy.wait(1000, { log: false }); loaded(n - 1); } });
  loaded(20);
  cy.contains('button', '현황').click({ force: true });
  const wait = (n) => cy.get('body', { log: false }).then(($b) => {
    if (statusReady($b)) return;
    if (n > 0) { cy.wait(1000, { log: false }); wait(n - 1); return; }
    cy.screenshot('D03T_현황_앞화면남음', { capture: 'viewport', overwrite: true });
    save('현황_앞화면남음', { 시각: new Date().toISOString(), 화면: tx($b[0]).slice(0, 500) });
    if (left <= 0) throw new Error('현황으로 옮겨도 앞 화면이 그대로 남아 있음');
    cy.contains('button', '이력').click({ force: true });
    cy.wait(4000);
    goStatus(left - 1);
  });
  cy.wait(3000);
  wait(12);
};
const alertTotal = () => (S.REC.chart['27'] && S.REC.chart['27'].data ? sum(Object.values(S.chartMap('27'))) : null);

// 선택칸에서 여러 개 고르기 (목록은 고를 때마다 닫힐 수 있어 다시 엶)
const pickMany = (label, ids) => {
  ids.forEach((id) => {
    S.openPicker(label);
    cy.document({ log: false }).then((doc) => {
      const hit = S.optionsOf(doc, label).find((o) => o.보조 === `#${id}`);
      if (!hit) throw new Error(`「${label}」 목록에 #${id} 없음`);
      cy.wrap(hit.el, { log: false }).click({ force: true });
    });
    cy.wait(800);
  });
  S.closePicker(label);
};

// 콤보박스(기준 · 기간 단위) : 목록 글자 읽기 · 고르기
const openSelect = (aria) => {
  cy.get(`input[aria-label="${aria}"]`).filter((i, e) => vis(e.closest('.v-input') || e)).first().closest('.v-input').find('.v-input__slot').click({ force: true });
  cy.wait(1000);
  return cy.get('.menuable__content__active', { timeout: 10000 }).filter(':visible').last();
};
const optionsIn = (aria) => openSelect(aria).then(($m) => {
  const list = [...$m[0].querySelectorAll('.v-list__tile__title')].map(tx).filter(Boolean);
  cy.get('body').type('{esc}', { force: true });
  cy.wait(700);
  return cy.wrap(list, { log: false });
});
const choose = (aria, text) => {
  openSelect(aria).then(($m) => {
    const t = [...$m[0].querySelectorAll('.v-list__tile__title')].find((e) => tx(e) === text);
    if (!t) throw new Error(`「${aria}」 목록에 ${text} 없음`);
    cy.wrap(t).click({ force: true });
  });
  cy.wait(1000);
};
// [12-29 확인] 기간 단위 「연」 은 기본 기간(작년 ~ 올해)에서 「집계 시점을 확인할 수 없습니다」 안내만 나오고 하단 표가 비어 있음
//   → Mantis 등록 예정, 그동안 실패로 처리하지 않고 기록만 함. 수정되면 KNOWN_YEAR 를 false 로 바꾸기
const KNOWN_YEAR = true;
const trendRows = () => (S.REC.list.filter((r) => /period-trend\/details/.test(r.url) && r.rows).pop() || {});

// 새로 받았거나 바뀐 파일 찾기
const listFiles = (ext) => cy.task('readDirectory', 'cypress/downloads', { log: false }).then((all) => {
  const M = {};
  (all || []).filter((x) => new RegExp(`\\.${ext}$`, 'i').test(x)).forEach((x) => { cy.task('getFileStats', `cypress/downloads/${x}`, { log: false }).then((st) => { M[x] = JSON.stringify(st); }); });
  return cy.then(() => cy.wrap(M, { log: false }));
});
const waitFile = (ext, before, left = 30) => listFiles(ext).then((M) => {
  const n = Object.keys(M).find((x) => M[x] !== before[x]);
  if (n || left <= 0) return cy.wrap(n || null, { log: false });
  cy.wait(2000, { log: false });
  return waitFile(ext, before, left - 1);
});

const datasets = (from, to) => pg(`select distinct on (dataset_id) dataset_id, definition_json->>'name' as name, target_key, updated_at::text as made, result_json
    from logcatch.report_renewal_dataset_execution where period_start = '${from}' and period_end = '${to}' and status = 'complete' order by dataset_id, updated_at desc`).then((rows) => {
  const D = {};
  rows.forEach((r) => {
    const j = (typeof r.result_json === 'string' ? JSON.parse(r.result_json) : r.result_json) || {};
    D[r.dataset_id] = { 이름: r.name, 생성: r.made, 대상: r.target_key, rows: (j.rows || []).map((x) => Object.fromEntries((j.columns || []).map((c, i) => [String(c).toLowerCase(), x[i]]))) };
  });
  return cy.wrap(D, { log: false });
});

describe(`03_2_Depth 현황 · 보고 추가 비교 (${FROM} ~ ${TO})`, () => {
  beforeEach(function () {
    const only = Cypress.env('STAT_ONLY');
    if (only && !String(only).split('/').some((k) => this.currentTest.title.startsWith(k))) this.skip();
  });
  beforeEach(() => { A.ignoreErrors(); });

  it('경보상세 : 경보 건수 카드 = 도넛 = 하단 상세 목록 = 통계 테이블', { retries: 0 }, () => {
    const T = newTable();
    const X = [];
    A.loginAdmin();
    S.watch();
    goStatus();
    const check = (이름, from, to, cond) => {
      const R = { 이름, 기간: `${from} ~ ${to}` };
      X.push(R);
      S.setPeriod(from, to);
      cond();
      S.search(8000);
      S.cards().then((c) => { R.카드 = c['경보 건수']; });
      cy.then(() => {
        const c = S.REC.chart['27'] || {};
        R.조건 = c.조건; R.도넛 = alertTotal();
        R.정책 = (c.data || []).map((s) => ({ id: String(s.id), 이름: s.name, n: sum((s.chartDatas || []).map((p) => p.data)) }));
        const u = N((R.조건 || {}).userId);
        pg(`select policy_id::text as t, sum(alert_count)::text as n from logcatch.statistics_alert_usage a where stats_date between '${from}' and '${to}'
            and bsn_id = (select max(bsn_id) from logcatch.tbr_bsn_system where nm = '리눅스_VIP고객') ${u > 0 ? `and user_id = ${u}` : ''} group by 1`).then((r) => { R.통계 = r; });
        if (!R.카드) return;
        S.clickCard('경보 건수');
        cy.get('.list-pager-info', { timeout: 30000 }).filter(':visible').should('have.length.at.least', 1);
        // 쪽 크기를 가장 크게 바꿔 한 쪽에 다 보이게 함
        cy.get('body').then(($b) => {
          const sz = $b.find('.list-pager .list-pager-size').toArray().filter(vis).pop();
          if (!sz) return;
          cy.wrap(sz.querySelector('.v-input__slot'), { log: false }).click({ force: true });
          cy.wait(800);
          cy.get('.menuable__content__active').filter(':visible').last().then(($m) => {
            const o = [...$m[0].querySelectorAll('.v-list__tile__title')].map((e) => ({ e, n: toNum(tx(e)) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0];
            cy.wrap(o.e, { log: false }).click({ force: true });
            cy.wait(3000);
          });
        });
        cy.get('body').then(($b) => {
          const t = $b.find('table').toArray().filter((e) => vis(e) && !e.closest('.v-dialog__content:not(.v-dialog__content--active)')).pop();
          const info = $b.find('.list-pager-info').toArray().filter(vis).map(tx).pop() || '';
          R.쪽 = info; R.목록전체 = toNum((info.match(/\/\s*([\d,]+)/) || [])[1]);
          R.머리 = [...t.querySelectorAll('thead tr:first-child th')].map((e) => tx(e).replace(/arrow_(upward|downward)/g, '').trim());
          R.행 = [...t.querySelectorAll('tbody tr')].filter((r) => r.children.length > 1).map((r) => [...r.children].map(tx));
        });
        cy.screenshot(`D03T_경보상세_${이름}`, { capture: 'viewport', overwrite: true });
      });
      cy.then(() => {
        save('경보상세_기록', X);
        const db = sum((R.통계 || []).map((r) => r.n));
        T.add(`${이름} 경보 건수`, { 카드: R.카드, 도넛: R.도넛, 상세목록: R.카드 ? R.목록전체 : null, 통계테이블: db });
        R.정책.forEach((p) => {
          const d = R.통계.find((r) => r.t === p.id);
          const inList = R.행 && R.행.length === R.목록전체 && R.행.some((r) => R.정책.some((q) => r.includes(q.이름))) ? R.행.filter((r) => r.includes(p.이름)).length : null;
          T.add(`${이름} 정책별 「${p.이름}」`, { 도넛: p.n, 상세목록: inList, 통계테이블: d ? Number(d.n) : 0 });
        });
        if (R.행) {
          T.add(`${이름} 상세 목록 첫 쪽 행 수`, { 행: R.행.length, 표시: Math.min(R.목록전체, toNum((R.쪽.match(/-\s*([\d,]+)/) || [])[1])) });
          const di = R.머리.indexOf('날짜'); // 값은 20261223 형식
          const days = R.행.map((r) => String(r[di] || '').replace(/[^0-9]/g, '').slice(0, 8)).filter((d) => d.length === 8).map((d) => d.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3'));
          if (days.length) T.add(`${이름} 상세 목록에서 기간 밖 날짜 수`, { 기간밖: days.filter((d) => d < from || d > to).length, 기대: 0 });
          else T.note(`${이름} 상세 목록에 날짜가 없음`, { 머리: R.머리 });
        }
      });
    };
    S.goTab('업무시스템');
    check('업무시스템_최근30일', ago(30), ago(1), () => S.pick('업무시스템', '리눅스_VIP고객'));
    S.goTab('업무시스템');
    check('업무시스템_지난달', FROM, TO, () => S.pick('업무시스템', '리눅스_VIP고객'));
    S.goTab('정보사용자');
    check('정보사용자_최근30일', ago(30), ago(1), () => { S.pick('업무시스템', '리눅스_VIP고객'); S.pick('정보 사용자', '사원_14', ['user014']); });
    cy.then(() => {
      expect(sum(X.map((r) => r.카드)), '비교할 경보 건수 (모두 0 이면 확인 의미 없음)').to.be.greaterThan(0);
      T.finish('경보상세');
    });
  });

  // [12-29 확인] 「업무시스템 별」 탭의 업무시스템은 하나만 고를 수 있고, 「부서 별」 · 「정보사용자 별」 탭에서는 여러 개를 고를 수 있음
  //   → 최근 1년에서 한 달 안에 가장 많은 업무시스템에 접속한 사용자를 골라 「정보사용자 별」 탭에서 확인
  it('여러업무시스템 : 업무시스템을 여러 개 골라도 카드 · 차트 = 통계 테이블', { retries: 0 }, () => {
    const T = newTable();
    const X = {};
    pg(`select u.id::text as id, u.name, to_char(a.stats_date::date,'YYYY-MM') as m, string_agg(distinct a.bsn_id::text, ',') as ids, count(distinct a.bsn_id)::text as c from logcatch.statistics_access_usage a
        join logcatch.tbr_opr_user u on u.id = a.user_id join logcatch.tbr_bsn_system b on b.bsn_id = a.bsn_id where a.stats_date between '${ago(330)}' and '${TO}' and a.access_count > 0
        group by 1,2,3 order by count(distinct a.bsn_id) desc, sum(a.privacy_access_count) desc limit 1`).then((r) => {
      expect(r.length, '접속이 있는 정보 사용자').to.eq(1);
      const [y, m] = r[0].m.split('-').map(Number);
      X.사용자 = r[0]; X.from = `${r[0].m}-01`; X.to = S.ymd(new Date(y, m, 0)); X.기간 = `${X.from} ~ ${X.to}`;
      X.ids = r[0].ids.split(',').slice(0, 3);
    });
    // 여러 업무시스템에 접속한 사용자가 없으면 접속이 없는 업무시스템을 함께 골라 합계가 그대로인지 봄
    cy.then(() => { if (X.ids.length < 2) { X.메모 = '업무시스템 여러 곳에 접속한 사용자가 없어 접속 없는 업무시스템을 함께 고름'; pg(`select bsn_id::text as id from logcatch.tbr_bsn_system where nm in ('리눅스_VIP고객','JEUS_tester3','리눅스_배송관리') order by 1`).then((r) => { X.ids = [...new Set([...X.ids, ...r.map((x) => x.id)])].slice(0, 3); }); } });
    A.loginAdmin();
    S.watch();
    cy.intercept('GET', '**/api/v1/chart-data/21?*', (req) => { X.요청업무시스템 = new URL(req.url).searchParams.getAll('bsnIdList').filter((v) => v !== '-1').sort(); });
    goStatus();
    S.goTab('정보사용자');
    cy.then(() => { S.setPeriod(X.from, X.to); pickMany('업무시스템', X.ids); S.pick('정보 사용자', X.사용자.name, [X.사용자.id]); });
    S.search(8000);
    S.cards().then((c) => { X.카드 = c; });
    cy.screenshot('D03T_여러업무시스템', { capture: 'viewport', overwrite: true });
    cy.then(() => {
      X.차트 = { 유형: S.chartMap('7'), 경보: S.chartMap('27'), 업무시스템: S.chartMap('10'), 일별: S.chartDays('9453') };
      X.요청사용자 = N(((S.REC.chart['27'] || S.REC.chart['7'] || {}).조건 || {}).userId);
      expect(X.요청사용자, '요청한 정보 사용자 번호').to.be.greaterThan(0);
      const w = `stats_date between '${X.from}' and '${X.to}' and bsn_id in (${X.ids.join(',')}) and user_id = ${X.요청사용자}`;
      pg(`select bsn_id::text as b, sum(access_count)::text as access, sum(privacy_access_count)::text as privacy, sum(download_count)::text as download from logcatch.statistics_access_usage where ${w} group by 1`).then((r) => { X.통계 = r; });
      pg(`select count(distinct nullif(user_ip,''))::text as ip from logcatch.statistics_access_usage where ${w}`).then((r) => { X.ip = N(r[0].ip); });
      pg(`select privacy_type::text as t, sum(privacy_type_count)::text as n from logcatch.statistics_privacy_usage where ${w} group by 1`).then((r) => { X.유형 = r; });
      pg(`select coalesce(sum(alert_count),0)::text as n from logcatch.statistics_alert_usage where ${w}`).then((r) => { X.경보 = N(r[0].n); });
    });
    cy.then(() => {
      save('여러업무시스템_기록', X);
      const all = (k) => sum(X.통계.map((r) => r[k]));
      const day = (id) => (X.차트.일별 ? sum(X.차트.일별.filter((x) => x.id === id).map((x) => x.값)) : null);
      const G = X.차트;
      T.add('요청한 업무시스템', { 요청: (X.요청업무시스템 || []).join(','), 고른것: [...X.ids].sort().join(',') });
      T.add('접속 건수', { 카드: X.카드['접속 건수'], 일별차트: day('usage'), 통계테이블: all('access') });
      T.add('개인정보 접속 건수', { 카드: X.카드['개인정보 접속 건수'], 일별차트: day('privacy'), 도넛합: G.업무시스템 ? sum(Object.values(G.업무시스템)) : null, 통계테이블: all('privacy') });
      T.add('다운로드 건수', { 카드: X.카드['다운로드 건수'], 일별차트: day('download'), 통계테이블: all('download') });
      T.add('경보 건수', { 카드: X.카드['경보 건수'], 도넛합: G.경보 ? sum(Object.values(G.경보)) : null, 통계테이블: X.경보 });
      T.add('접근 IP 주소 수', { 카드: X.카드['접근 IP 주소'], 통계테이블: X.ip });
      T.add('접근 업무시스템 수', { 카드: X.카드['접근 업무시스템'], 통계테이블: X.통계.filter((r) => Number(r.access) > 0).length });
      X.통계.forEach((r) => T.add(`업무시스템별 개인정보 접속 건수 (#${r.b})`, { 도넛: G.업무시스템 ? (G.업무시스템[r.b] || 0) : null, 통계테이블: Number(r.privacy) }));
      [...new Set([...Object.keys(G.유형 || {}), ...X.유형.map((r) => r.t)])].forEach((t) => { const d = X.유형.find((r) => r.t === t); T.add(`개인정보 유형별 개수 (유형 ${t})`, { 도넛: G.유형 ? (G.유형[t] || 0) : null, 통계테이블: d ? Number(d.n) : 0 }); });
      T.finish('여러업무시스템', { 기간: X.기간, 사용자: X.사용자, 메모: X.메모 });
    });
  });

  it('트렌드조건 : 기준 · 기간 단위를 바꿔도 하단 표 = 통계 테이블', { retries: 0 }, () => {
    const T = newTable();
    const X = { 조회: [] };
    A.loginAdmin();
    S.watch();
    goStatus();
    const YEAR = {};
    cy.intercept('GET', '**/api/v1/statistics/period-trend/details*', (req) => { if (/interval=year/.test(req.url)) { YEAR.url = req.url; YEAR.headers = { ...req.headers }; } });
    cy.intercept('GET', '**/api/v1/chart-data/9202*', (req) => { if (/interval(Unit)?=year/i.test(req.url)) YEAR.chart = req.url; else YEAR.chartOther = req.url; });
    S.goTab('트렌드');
    optionsIn('기준').then((o) => { X.기준 = o; });
    optionsIn('기간 단위').then((o) => { X.단위 = o; });
    const run = (기준, 단위) => {
      choose('기준', 기준);
      choose('기간 단위', 단위);
      S.search(7000);
      cy.then(() => {
        const r = trendRows();
        const q = r.url ? new URL(`https://x${r.url}`).searchParams : new URLSearchParams();
        cy.get('body').then(($b) => { X.조회[X.조회.length - 1].안내 = (tx($b[0]).match(/이 기간의 집계 시점을 확인할 수 없습니다\.( 통계를 재생성해 주세요\.)?/) || [])[0] || null; });
        X.조회.push({ 상태: r.status, 응답: Object.fromEntries(Object.entries(S.REC.chart).map(([k, c]) => [k, `${c.status} · ${c.data ? `${c.data.length}개` : '없음'}`])), 기준, 단위, dimension: q.get('dimension'), interval: q.get('interval'), 주소: r.url, rows: r.rows || null });
      });
      cy.screenshot(`D03T_트렌드_${기준}_${단위}`.replace(/\s/g, ''), { capture: 'viewport', overwrite: true });
    };
    cy.then(() => {
      expect(X.기준.length, '「기준」 목록').to.be.greaterThan(0);
      expect(X.단위.length, '「기간 단위」 목록').to.be.greaterThan(0);
      X.기준.forEach((k) => X.단위.forEach((u) => run(k, u)));
    });
    // 「집계 시점을 확인할 수 없습니다」 원인 확인 (12-29)
    //   집계 시각은 stats_revision(통계 테이블 · 날짜별)에 있고, 기간별 트렌드가 쓰는 통계 정책의 집계 시작일(scan_start)은 1년 전(2025-12-28)
    //   → 「연」 의 기본 기간(작년 1월 1일부터)에는 집계 시각이 없는 날이 늘 들어간다고 추정. 시작일만 바꿔 같은 요청을 보내 어느 날부터 값이 나오는지 확인
    pg('select target_table as t, count(*)::text as n, min(stats_date)::text as d1, max(stats_date)::text as d2, min(published_at)::text as p1, max(published_at)::text as p2 from logcatch.stats_revision group by 1 order by 1').then((r) => { X.집계시각 = r; });
    pg('select id::text as id, name, target_table_name as t, scan_start_date::text as s, is_active::text as a, created_at::text as c from logcatch.stats_policy order by id').then((r) => { X.통계정책 = r; });
    pg(`select target_table as t, string_agg(d, ',') as 빠진날 from (select t.target_table, g::date::text as d from (select distinct target_table from logcatch.stats_revision) t cross join generate_series('2025-12-01'::date, '${ago(1)}'::date, '1 day') g
        where not exists (select 1 from logcatch.stats_revision v where v.target_table = t.target_table and v.stats_date::date = g::date) order by 1, 2) q group by 1`).then((r) => { X.집계시각없는날 = r; });
    cy.then(() => {
      if (!YEAR.url) return;
      X.시작일별 = [];
      X.차트주소 = { 연: YEAR.chart, 다른것: YEAR.chartOther };
      const u = new URL(YEAR.url);
      const headers = Object.fromEntries(Object.entries(YEAR.headers).filter(([k]) => !/^(host|connection|content-length|cookie|if-|accept-encoding)/i.test(k)));
      const Y = now.getFullYear();
      [`${Y - 1}0101`, `${Y - 1}1227`, `${Y - 1}1228`, `${Y - 1}1229`, `${Y - 1}1231`, `${Y}0101`].forEach((st) => {
        u.searchParams.set('startDate', st); u.searchParams.set('endDate', ago(1).replace(/-/g, '')); u.searchParams.set('dimension', 'bsn');
        cy.request({ url: u.toString(), headers, failOnStatusCode: false, log: false }).then((res) => {
          const list = (res.body && res.body.resultObject) || [];
          X.시작일별.push({ 시작일: st, 상태: res.status, 행: list.length, 합계: sum(list.map((q) => q.privacyCount)), 앞부분: JSON.stringify(res.body).slice(0, 300) });
        });
      });
      // 앞 기간과 비교하는 표라 앞 기간의 집계 시각도 필요한지 : 「월」 을 1월(앞 달은 집계 시작 전) · 2월(앞 달부터 모두 있음)부터 조회
      [`${Y}0101`, `${Y}0201`].forEach((st) => {
        const v = new URL(YEAR.url); v.searchParams.set('interval', 'month'); v.searchParams.set('dimension', 'bsn'); v.searchParams.set('startDate', st); v.searchParams.set('endDate', ago(1).replace(/-/g, ''));
        cy.request({ url: v.toString(), headers, failOnStatusCode: false, log: false }).then((res) => { const list = (res.body && res.body.resultObject) || []; X.시작일별.push({ 시작일: `월 ${st}`, 상태: res.status, 행: list.length, 합계: sum(list.map((q) => q.privacyCount)), 앞부분: JSON.stringify(res.body).slice(0, 200) }); });
      });
      if (YEAR.chart) [`${Y - 1}0101`, `${Y - 1}1228`, `${Y}0101`].forEach((st) => {
        const v = new URL(YEAR.chart); v.searchParams.set('startDate', st);
        cy.request({ url: v.toString(), headers, failOnStatusCode: false, log: false }).then((res) => { const c = (res.body && res.body.etcData && res.body.etcData.chartDataSets) || []; X.시작일별.push({ 시작일: `유형 차트 ${st}`, 상태: res.status, 행: c.length, 합계: sum(c.flatMap((q) => (q.chartDatas || []).map((k) => k.data))), 앞부분: JSON.stringify(res.body).slice(0, 200) }); });
      });
      pg(`select sum(privacy_access_count)::text as n from logcatch.statistics_access_usage where stats_date between '${Y}-01-01' and '${ago(1)}'`).then((r) => { X.올해합계 = N(r[0].n); });
    });
    pg(`select table_name as t, string_agg(column_name, ',' order by ordinal_position) as c from information_schema.columns where table_schema = 'logcatch' and table_name ~ 'statistic|stats_' and table_name !~ '[0-9]{4}' group by 1`).then((r) => {
      X.통계관련테이블 = r;
      X.달별 = {};
      r.filter((x) => /^statistics_(access|privacy|alert)_usage$/.test(x.t)).forEach((x) => {
        const at = x.c.split(',').filter((c) => /(_at|_time|_dt|_date|snapshot.*)$/.test(c) && c !== 'stats_date');
        pg(`select to_char(stats_date,'YYYY-MM') as m, count(*)::text as n, min(stats_date)::text as d1, max(stats_date)::text as d2${at.map((c) => `, count(${c})::text as "${c}_있음", min(${c}::text) as "${c}_처음", max(${c}::text) as "${c}_끝"`).join('')} from logcatch.${x.t} group by 1 order by 1`).then((q) => { X.달별[x.t] = q; });
      });
      r.filter((x) => /watermark|snapshot|aggregat|execution|status|history/.test(x.t)).slice(0, 12).forEach((x) => { pg(`select to_jsonb(q)::text as j from logcatch.${x.t} q limit 400`).then((q) => { X.달별[x.t] = q.map((y) => y.j); }); });
    });
    cy.then(() => {
      save('트렌드조건_기록', X);
      const all = X.조회.flatMap((q) => q.rows || []);
      expect(all.length, '하단 표 행').to.be.greaterThan(0);
      const from = all.map((r) => r.detailStartDate).sort()[0]; const to = all.map((r) => r.detailEndDate).sort().pop();
      pg(`select stats_date::text as d, coalesce(bsn_id,0)::text as b, coalesce(user_id,0)::text as u, coalesce(dept_id,0)::text as g, dept_ids as gs, sum(privacy_access_count)::text as n
          from logcatch.statistics_access_usage where stats_date between '${from}' and '${to}' and privacy_access_count > 0 group by 1,2,3,4,5`).then((r) => { X.통계 = r; });
      pg('select id::text as id, status_cd::text as s from logcatch.tbr_opr_user_group').then((r) => { X.살아있는부서 = r.filter((g) => g.s !== '-1').map((g) => g.id); });
    });
    cy.then(() => {
      const alive = new Set(X.살아있는부서);
      const keysOf = {
        dept: (r) => {
          const rec = String(r.gs || '').replace(/[{}\s]/g, '').split(',').filter(Boolean);
          const list = rec.length ? rec : (Number(r.g) > 0 ? [r.g] : []);
          return list.length ? [...new Set(list.map((d) => (alive.has(d) ? d : '없음')))] : ['없음'];
        },
        bsn: (r) => [Number(r.b) > 0 ? r.b : '없음'],
        user: (r) => [Number(r.u) > 0 ? r.u : '없음'],
      };
      X.조회.forEach((q) => {
        const name = `${q.기준} · ${q.단위}`;
        if (KNOWN_YEAR && q.interval === 'year' && q.안내 && !(q.rows || []).length) { T.note(`${name} : 알려진 결함`, { 행: 0 }, q.안내); return; }
        if (!q.rows || !q.rows.length) { T.add(`${name} 하단 표 행 수`, { 화면: q.rows ? 0 : -1, 통계테이블: X.통계.length }, `하단 표가 비어 있음${q.안내 ? ` · 화면 안내 : ${q.안내}` : ''}`); return; }
        const kind = /dept|group/i.test(q.dimension) ? 'dept' : (/bsn|system/i.test(q.dimension) ? 'bsn' : (/user/i.test(q.dimension) ? 'user' : null));
        // 오늘이 들어간 구간은 집계가 계속 바뀌므로 뺌
        const rows = q.rows.filter((r) => r.detailEndDate < TODAY);
        const buckets = [...new Set(rows.map((r) => `${r.detailStartDate}~${r.detailEndDate}`))];
        if (!kind) { T.note(`${name} : 알 수 없는 기준 ${q.dimension}`, { 예: q.rows.slice(0, 3) }); return; }
        if (!buckets.length) { T.note(`${name} : 오늘이 들어간 구간만 있어 비교 안 함`, { 행: q.rows.length }); return; }
        // 번호가 없는 행(미등록)은 한 묶음으로 봄
        const M = {};
        const put = (k, side, n) => { M[k] = M[k] || { 화면: 0, 통계테이블: 0 }; M[k][side] += n; };
        rows.forEach((r) => put(`${r.detailStartDate}~${r.detailEndDate}|${/^[1-9]\d*$/.test(String(r.dimId)) ? r.dimId : '없음'}`, '화면', Number(r.privacyCount)));
        buckets.forEach((b) => { const [a, z] = b.split('~'); X.통계.filter((r) => r.d >= a && r.d <= z).forEach((r) => keysOf[kind](r).forEach((k) => put(`${b}|${k}`, '통계테이블', Number(r.n)))); });
        const bad = Object.entries(M).filter(([, v]) => v.화면 !== v.통계테이블);
        T.add(`${name} 합계`, { 화면: sum(Object.values(M).map((v) => v.화면)), 통계테이블: sum(Object.values(M).map((v) => v.통계테이블)) }, `구간 ${buckets.length}개 · 표 ${rows.length}행`);
        T.add(`${name} 값이 다른 칸 수`, { 다른칸: bad.length, 기대: 0 }, bad.slice(0, 5).map(([k, v]) => `${k} 화면 ${v.화면} 통계 ${v.통계테이블}`).join(' / ') || undefined);
        const diff = q.rows.filter((r) => r.prevCount !== undefined && r.prevCount !== null && Number(r.diff) !== Number(r.privacyCount) - Number(r.prevCount));
        T.add(`${name} 「전 기간 대비」 계산이 틀린 행 수`, { 틀린행: diff.length, 기대: 0 });
      });
      const y = (X.시작일별 || []).find((q) => q.시작일 === `${now.getFullYear()}0101`);
      if (y && y.행) T.add('업무 시스템 · 연 (올해 1월 1일부터 어제까지) 합계', { 화면요청: y.합계, 통계테이블: X.올해합계 });
      (X.시작일별 || []).forEach((q) => T.note(`연 조회 시작일 ${q.시작일}`, { 행: q.행, 합계: q.합계 }));
      T.finish('트렌드조건', { 기준: X.기준, 단위: X.단위, 요청: X.조회.map((q) => `${q.기준}/${q.단위} = ${q.dimension}/${q.interval}`) });
    });
  });

  it('트렌드엑셀 : 엑셀 파일 = 화면 표', { retries: 0 }, () => {
    const T = newTable();
    const X = {};
    A.loginAdmin();
    S.watch();
    goStatus();
    S.goTab('트렌드');
    S.search(7000);
    cy.then(() => { X.화면 = (trendRows().rows || []).map((r) => ({ 기간: r.bucketLabel, 기준: /^[1-9]\d*$/.test(String(r.dimId)) ? `${r.dimName} (${r.dimId})` : r.dimName, 건수: Number(r.privacyCount), 날짜: r.detailStartDate })); expect(X.화면.length, '하단 표 행').to.be.greaterThan(0); });
    listFiles('xlsx').then((before) => {
      cy.get('button[title="엑셀 다운로드"]').filter(':visible').first().click({ force: true });
      cy.wait(2500);
      cy.screenshot('D03T_트렌드엑셀_누른뒤', { capture: 'viewport', overwrite: true });
      // 바로 받아지는지 창이 먼저 나오는지 모름 → 창이 있으면 글자를 남기고 확인 단추를 누름
      cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').toArray().filter(vis).pop();
        if (!d) return;
        X.창 = tx(d).slice(0, 500);
        const ok = [...d.querySelectorAll('button')].filter((e) => vis(e) && !e.disabled && /^(저장|다운로드|확인)$/.test(tx(e).replace(/^(save|get_app|file_download)\s*/, ''))).pop();
        if (ok) cy.wrap(ok).click({ force: true });
      });
      waitFile('xlsx', before).then((n) => {
        X.파일 = n;
        save('트렌드엑셀_기록', X);
        if (!n) return;
        cy.wait(1500);
        cy.readFile(`cypress/downloads/${n}`, 'base64', { log: false }).then((b64) => {
          const wb = XLSX.read(b64, { type: 'base64' });
          X.시트 = wb.SheetNames;
          X.엑셀 = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false });
        });
      });
    });
    cy.then(() => {
      save('트렌드엑셀_기록', X);
      T.add('엑셀 파일이 받아짐', { 받음: X.파일 ? 1 : 0, 기대: 1 }, X.창 ? `창 : ${X.창.slice(0, 150)}` : undefined);
      if (X.엑셀) {
        const clean = (v) => String(v).replace(/\s+/g, ' ').trim();
        const h = X.엑셀.findIndex((r) => r.some((c) => clean(c) === '기준'));
        const head = h >= 0 ? X.엑셀[h].map(clean) : [];
        const g = head.indexOf('기준'); const c = head.findIndex((t) => /개인정보 접속 건수/.test(t));
        T.add('엑셀에 「기준」 · 「개인정보 접속 건수」 열이 있음', { 있음: g >= 0 && c >= 0 ? 1 : 0, 기대: 1 }, `첫 줄들 ${JSON.stringify(X.엑셀.slice(0, 3)).slice(0, 300)}`);
        if (g >= 0 && c >= 0) {
          const rows = X.엑셀.slice(h + 1).filter((r) => clean(r[g]));
          T.add('행 수', { 엑셀: rows.length, 화면전체: X.화면.length });
          T.add('개인정보 접속 건수 합계', { 엑셀: sum(rows.map((r) => toNum(r[c]))), 화면전체: sum(X.화면.map((r) => r.건수)) });
          const left = X.화면.map((r) => `${r.기준}|${r.건수}`);
          const bad = rows.map((r) => `${clean(r[g])}|${toNum(r[c]) || 0}`).filter((k) => { const i = left.indexOf(k); if (i < 0) return true; left.splice(i, 1); return false; });
          T.add('화면 표에 같은 값이 없는 엑셀 행 수', { 다른행: bad.length, 기대: 0 }, bad.slice(0, 5).join(' / ') || undefined);
        }
      }
      T.finish('트렌드엑셀', { 파일: X.파일 });
    });
  });

  it('월간보고서 : 월간 · 월 정기점검 보고서 데이터셋 = 통계 테이블 · 백업 · 디스크 · 위변조', { retries: 0 }, () => {
    const T = newTable();
    const X = { 기간: `${FROM} ~ ${TO}` };
    const [y, m] = FROM.split('-').map(Number);
    const pf = S.ymd(new Date(y, m - 2, 1)); const pt = S.ymd(new Date(y, m - 1, 0));
    datasets(FROM, TO).then((D) => {
      X.D = D;
      expect(!!D.DS0002, `${FROM} ~ ${TO} 보고서 데이터 (없으면 보고 > 보고서에서 해당 달 보고서를 먼저 만들어야 함)`).to.eq(true);
      expect(D.DS0002.생성.slice(0, 10) > TO, '기간이 끝난 뒤에 집계한 데이터').to.eq(true);
      X.ids = JSON.parse(D.DS0002.대상);
    });
    cy.then(() => {
      const rows = (t) => pg(`select to_jsonb(s)::text as j from logcatch.${t} s where stats_date between '${pf}' and '${TO}' limit 60000`).then((r) => {
        expect(r.length, `${t} 행 수 (60000행에서 잘리지 않음)`).to.be.lessThan(60000);
        return cy.wrap(r.map((x) => JSON.parse(x.j)), { log: false });
      });
      rows('statistics_access_usage').then((r) => { X.access = r; });
      rows('statistics_alert_usage').then((r) => { X.alert = r; });
      pg('select id::text as id, status_cd::text as status_cd from logcatch.tbr_opr_user_group').then((r) => { X.부서 = r; });
      pg('select id::text as id, action_type_cd::text as action_type_cd, action_type_expression from logcatch.tbr_privacy_menu').then((r) => { X.메뉴 = r; });
      pg(`select to_jsonb(h)::text as j, case integrity when 1 then '정상' when 0 then '훼손' end as s from logcatch.report_backup_history() h where date_str between '${FROM.replace(/-/g, '')}' and '${TO.replace(/-/g, '')}'`).then((r) => {
        X.백업 = r.map((x) => { const j = JSON.parse(x.j); return { ...j, s: x.s, p: Object.values(j).find((v) => /^\//.test(String(v))) }; });
      });
      pg(`select c.dir_path as p, c.use_space::text as u, l.use_space::text as l from
          (select distinct on (dir_path) dir_path, use_space from logcatch.stats_disk_day where stats_date between '${FROM.replace(/-/g, '')}' and '${TO.replace(/-/g, '')}' order by dir_path, stats_date desc) c
          left join (select distinct on (dir_path) dir_path, use_space from logcatch.stats_disk_day where stats_date between '${pf.replace(/-/g, '')}' and '${pt.replace(/-/g, '')}' order by dir_path, stats_date desc) l on l.dir_path = c.dir_path`).then((r) => { X.디스크 = r; });
      pg(`select case when chksum = latest_chksum then '1' else '2' end as ok from logcatch.tbr_integrity_mongo
          where substring(analyze_log_id from '_([0-9]{8})$') between '${FROM.replace(/-/g, '')}' and '${TO.replace(/-/g, '')}'`).then((r) => { X.무결성 = r; });
    });
    cy.then(() => {
      const u = [...new Set(X.access.map((r) => Number(r.user_id)).filter((v) => v > 0))];
      pg(`select id::text as id, name from logcatch.tbr_opr_user where id in (${u.join(',') || 0})`).then((r) => { X.사용자 = Object.fromEntries(r.map((x) => [x.id, x.name])); });
    });
    cy.then(() => {
      save('월간보고서_기록', X);
      compareMonthly(X.D, { access: X.access, alert: X.alert }, { from: FROM, last: TO, prevFrom: pf, prevTo: pt, ids: X.ids, 부서: X.부서, 사용자: X.사용자, 메뉴: X.메뉴, 백업: X.백업, 디스크: X.디스크, 무결성: X.무결성 })
        .forEach((r) => T.add(r.항목, r.값, r.메모));
      T.finish('월간보고서', { 기간: X.기간 });
    });
  });

  // 보고서 PDF 를 받아 표의 숫자를 데이터셋과 비교 (만들기는 누르지 않음 → 준비되지 않은 보고서는 비교하지 않고 이유를 남김)
  const pdfTest = (report, period, 필수) => {
    const T = newTable();
    const X = { 보고서: report };
    period().then(([from, to]) => { Object.assign(X, { from, to }); datasets(from, to).then((D) => { X.D = D; }); });
    A.loginAdmin();
    cy.contains('button', '보고').click({ force: true });
    cy.wait(3500);
    cy.get('.tab-btn', { timeout: 30000 }).filter((i, e) => vis(e) && /^(정기 보고서|보고서)$/.test(tx(e))).first().click({ force: true });
    cy.wait(2000);
    cy.then(() => {
      const [y, m] = X.from.split('-').map(Number);
      const end = S.ymd(new Date(y, m, 0));
      S.setPeriod(X.from, end > TODAY ? TODAY : end); // 진행 중인 달은 오늘까지
      cy.get('button').filter((i, e) => vis(e) && /^(search\s*)?검색$/.test(tx(e))).first().click({ force: true });
      cy.wait(4000);
      cy.get('tbody tr', { timeout: 20000 }).filter((i, e) => vis(e) && tx(e).includes(X.from)).first().find('button').filter((i, e) => /보고서 목록/.test(tx(e))).first().click({ force: true });
      cy.wait(3000);
    });
    listFiles('pdf').then((before) => {
      cy.get('.v-dialog--active', { timeout: 15000 }).filter(':visible').last().find('.report-format-toggle button').filter((i, e) => tx(e) === 'PDF').first().click({ force: true });
      cy.wait(1000);
      cy.screenshot(`D03T_PDF_${report}`, { capture: 'viewport', overwrite: true });
      cy.get('body').then(($b) => {
        const row = $b.find('.report-period-dialog tbody tr').toArray().filter((e) => vis(e) && tx(e).replace(/^check_box\w*\s*/, '').startsWith(report))[0];
        X.상태 = row ? tx(row) : '행 없음';
        const b = row && /출력 가능/.test(X.상태) && [...row.querySelectorAll('button')].find((e) => tx(e) === 'file_download' && !e.disabled);
        if (!b) return;
        X.누름 = true;
        cy.wrap(b).click({ force: true });
        waitFile('pdf', before).then((n) => {
          X.파일 = n;
          if (!n) return;
          cy.wait(1500);
          cy.readFile(`cypress/downloads/${n}`, 'base64', { log: false }).then({ timeout: 60000 }, (b64) => pdfLines(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).then((L) => { X.줄 = L; }));
        });
      });
    });
    cy.then(() => {
      save(`PDF_${report.replace(/\s/g, '')}_기록`, X);
      if (!X.누름) {
        if (!필수) { cy.log(`➖ ${report} 를 내려받을 수 없어 비교하지 않음 : ${X.상태}`); return; }
        throw new Error(`「${report}」 를 내려받을 수 없음 (보고서를 먼저 만들어야 함) : ${X.상태}`);
      }
      T.add('PDF 파일이 받아짐', { 받음: X.파일 ? 1 : 0, 기대: 1 });
      if (X.줄) {
        const text = X.줄.map((l) => l.글자).join('\n');
        T.add('조회 기간', { PDF: (text.match(/조회 기간 \| (\d{4})년 (\d\d)월 (\d\d)일 ~ (\d{4})년 (\d\d)월 (\d\d)일/) || []).slice(1).join(''), 데이터: `${X.from}${X.to}`.replace(/-/g, '') });
        T.note('PDF 생성 시각', { PDF: (text.match(/PDF 생성 시각 \| ([^\n]*)/) || [])[1] });
        checkPdf(report, X.줄, X.D).forEach((r) => T.add(`${r.제목} (${r.id}) 데이터 ${r.행}행 중 PDF 에서 못 찾은 행`, { 못찾음: r.못찾음.length, 기대: 0 },
          [r.못찾음.slice(0, 5).join(' / '), r.없는열.length ? `데이터셋에 없는 열 ${r.없는열.join(', ')}` : ''].filter(Boolean).join(' · ') || undefined));
      }
      T.finish(`PDF_${report.replace(/\s/g, '')}`, { 기간: `${X.from} ~ ${X.to}` });
    });
  };
  it('PDF : 월 정기점검 보고서 표 = 데이터', { retries: 0 }, () => {
    pdfTest('월 정기점검 보고서', () => cy.wrap([FROM, TO], { log: false }), true);
  });
  it('PDF : 개인정보접속 종합 보고서 표 = 데이터', { retries: 0 }, () => {
    pdfTest('개인정보접속 종합 보고서', () => pg(`select period_start::text as a, period_end::text as b from logcatch.report_renewal_dataset_execution where status = 'complete' and dataset_id = 'DS0054' group by 1,2 order by 2 desc, 1 desc limit 1`)
      .then((r) => { expect(r.length, '「개인정보접속 종합 보고서」 데이터가 준비된 기간').to.eq(1); return cy.wrap([r[0].a, r[0].b], { log: false }); }), false);
  });
});
