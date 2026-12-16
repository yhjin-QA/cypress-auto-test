// ==========================================================================
// [2.9.10.0 신규 · 12-08] 14_Depth_관리자페이지 관리_통계정책_날짜재구축
//   관리 > 데이터 시각화 관리 > 통계 정책 관리 — 「날짜 재구축」 선택 정책만 재집계 (!1633 · Mantis 39238 / !1594-9)
//   사용자 결정(12-08) : 실제 재구축 · 정책 1개 · 날짜 1일 · .21 전용
//
//   1회차 (지금) : 화면 구조 기록 — 데이터 변경 없음
//     - 활성 정책 목록 · 적재 건수가 가장 적은 활성 정책을 대상으로 고름
//     - 체크 없이 「날짜 재구축」 창 → 안내 배너 · 입력칸 · 단추 기록 → 닫기
//     - 대상 1개 체크 → 「날짜 재구축」 창 → 경고 배너(선택 건수 · 전체 활성 건수) 기록 → 닫기
//     - 대상 정책 「실행 이력」 창 기록 → 닫기
//     - [안전] 재구축 · 실행 성격 요청(POST · PUT)은 가로채 서버에 보내지 않음 (막은 요청이 0건이어야 함)
//   2회차 : 기록을 보고 실제 재구축 단계(이틀 전 하루) · 실행 이력 · 운영 이력 확인을 붙임
//   기록 : cypress/probe/D14S_재구축.json
//   [관련 Mantis] 0039435 (12-08) : 정책을 선택하면 일괄 작업 줄(N건 선택 · 즉시 실행 · 활성화 · 비활성화 · 삭제)이 목록 맨 아래에만 표시 (UI 개선 요청)
//                 0039438 (12-08) : 실행 이력 창이 오래된 실행부터(오름차순) 표시 → 최신순 개선 요청 (스크립트는 첫 쪽 · 마지막 쪽을 모두 읽어 정렬과 상관없이 찾음)
// ==========================================================================
const A = require('../../support/anomaly');

const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
const R = { 시각: new Date().toISOString(), 막은요청: [] };
const note = () => cy.writeFile('cypress/probe/D14S_재구축.json', R, { log: false });
const PAGE = '/logcatch/management/dataVisualization/statsPolicyManagement';

// 열린 창의 구성 (제목 · 배너 · 입력칸 · 단추 · 글자)
const dialogInfo = (key) => cy.get('body').then(($b) => {
  const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last()[0];
  if (!d) { R[key] = '(창 없음)'; note(); return; }
  R[key] = {
    제목: [...d.querySelectorAll('.c-headline, .v-card__title, .v-toolbar__title, .headline')].filter(vis).map(tx).slice(0, 5),
    배너: [...d.querySelectorAll('.v-alert, [class*="banner"], [class*="alert"], [class*="notice"], [class*="warn"]')].filter(vis).map((e) => ({ cls: String(e.className).slice(0, 80), 글자: tx(e).slice(0, 300) })).slice(0, 6),
    입력칸: [...d.querySelectorAll('input, textarea')].filter((e) => vis(e) || e.type === 'checkbox').map((e) => ({ type: e.type, aria: e.getAttribute('aria-label'), ph: e.getAttribute('placeholder'), val: e.value, ro: e.readOnly })).slice(0, 15),
    라벨: [...d.querySelectorAll('label')].filter(vis).map(tx).filter(Boolean).slice(0, 15),
    단추: [...d.querySelectorAll('button')].filter(vis).map(tx).filter(Boolean),
    글자: tx(d).slice(0, 1200),
  };
  note();
});
const closeDialog = () => cy.get('body').then(($b) => {
  const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
  if (!d.length) return;
  const c = d.find('button').filter((i, e) => vis(e) && /^(취소|닫기|✕|close)$/.test(tx(e)))[0];
  if (c) cy.wrap(c).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
  cy.wait(1200);
});
const rows = () => cy.get('body').then(($b) => {
  const trs = $b.find('.policy-table tbody tr').filter((i, e) => vis(e)).toArray();
  return cy.wrap(trs.map((tr) => ({
    id: tx(tr.querySelector('.policy-id-cell')),
    이름: tx(tr.querySelector('.policy-name-cell')),
    분류: tx(tr.querySelector('.policy-class-cell')),
    활성아이콘: tx(tr.querySelectorAll('td')[5]),
    당일집계아이콘: tx(tr.querySelectorAll('td')[6]),
    마지막실행: tx(tr.querySelector('.policy-exec-cell')),
    실행시각: tx(tr.querySelector('.policy-date-cell')),
    적재건수: Number(tx(tr.querySelector('.policy-rows-cell')).replace(/,/g, '')) || 0,
  })), { log: false });
});

// [12-08 개발자 답변 반영] 대상 정책은 접속기록 기반(분류 「전체 …」 · 「상세 …」) 정책에서 고름
//   - 이상행위 · 소명 기반 정책(예: ID 22)은 하루치 원본 집계가 0행이면 영향 행 수 0으로 끝나 「실제로 다시 집계했는지」 볼 수 없음
//   - 야간 정기 실행의 영향 행 수는 최근 30일 합계라 하루치 재구축 값과 비교하지 않음 (실행 이력 화면에 기간 표시 없음)
//   - 접속기록 기반 정책 하루치 재구축은 그날 접속기록이 있으면 영향 행 수 > 0 → 판정에 추가
const pool = (list) => { const a = list.filter((p) => /^(전체|상세)/.test(p.분류 || '')); return a.length >= 2 ? a : list; };

describe('14_Depth_관리자페이지 관리_통계정책_날짜재구축', () => {
  it('[2.9.10.0] 날짜 재구축 창 구조 기록 (1회차 · 데이터 변경 없음) — !1633 · !1594-9', { retries: 0 }, () => {
    A.ignoreErrors();
    // 재구축 · 실행 성격 요청은 서버에 보내지 않음 (1회차)
    cy.intercept({ method: /^(POST|PUT|DELETE)$/, url: /rebuild|re-build|execute|run|batch|recalc|rerun/i }, (req) => {
      R.막은요청.push({ method: req.method, url: req.url.replace(/^https?:\/\/[^/]+/, ''), body: JSON.stringify(req.body || '').slice(0, 300) });
      req.reply({ statusCode: 400, body: { message: 'blocked by cypress (D14S 1회차)' } });
    });
    A.loginAdmin();
    cy.visit(PAGE);
    cy.get('.policy-table', { timeout: 30000 }).should('exist');
    cy.wait(2500);

    // 활성 필터 → 활성 정책 목록 · 대상 고르기 (적재 건수가 가장 적은 활성 정책)
    cy.get('.severity-filter-group button.sev-filter-btn').filter((i, e) => tx(e) === '활성').first().click({ force: true });
    cy.wait(2500);
    rows().then((list) => {
      R.활성정책 = list;
      R.활성정책수 = list.length;
      const sorted = [...pool(list)].sort((a, b) => a.적재건수 - b.적재건수);
      R.대상후보 = sorted.slice(0, 3);
      R.대상 = sorted[0] || null;
      R.비교정책 = sorted.find((p) => p.id !== (sorted[0] || {}).id) || null;
      note();
    });

    // 1) 체크 없이 날짜 재구축 창
    cy.contains('button.action-btn', '날짜 재구축').click({ force: true });
    cy.wait(1500);
    dialogInfo('창_선택없음');
    closeDialog();

    // 2) 대상 1개 체크 → 날짜 재구축 창
    cy.then(() => {
      if (!R.대상) return;
      cy.get('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === R.대상.id).first()
        .find('td').eq(0).find('input[role="checkbox"], input[type="checkbox"]').first().click({ force: true });
      cy.wait(800);
      cy.get('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === R.대상.id).first()
        .find('td').eq(0).find('input').first().then(($i) => { R.대상체크 = $i.attr('aria-checked') || String($i.prop('checked')); note(); });
      // [12-16 · 2.9.12.0 Mantis 0039435 해결] 선택하면 일괄 작업 줄이 화면 아래에 떠서 보임 (목록 맨 아래가 아님)
      //   「1건 선택 · 선택 해제 · 즉시 실행 · 활성화 · 비활성화 · 삭제」 가 지금 보이는 화면 안에 있어야 함 (단추는 누르지 않음, 선택 해제만 아래에서 누름)
      const bulkBar = ($b) => {
        const un = $b.find('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '선택 해제')[0];
        if (!un) return null;
        let p = un.parentElement;
        while (p && !(/즉시 실행/.test(tx(p)) && /삭제/.test(tx(p)))) p = p.parentElement;
        return p;
      };
      cy.get('body').should(($b) => { expect(bulkBar($b), '[0039435] 일괄 작업 줄 (선택 해제 단추)').to.exist; }).then(($b) => {
        const bar = bulkBar($b); const rc = bar.getBoundingClientRect();
        R.일괄작업줄 = { 글자: tx(bar).slice(0, 120), top: Math.round(rc.top), bottom: Math.round(rc.bottom), 창높이: window.innerHeight, position: getComputedStyle(bar).position };
        note();
        expect(tx(bar), '[0039435] 선택 건수').to.match(/1\s*건\s*선택/);
        ['선택 해제', '즉시 실행', '활성화', '비활성화', '삭제'].forEach((l) => expect(tx(bar), `[0039435] 일괄 작업 줄 「${l}」`).to.include(l));
        const winH = bar.ownerDocument.defaultView.innerHeight;
        R.일괄작업줄.창높이 = winH; note();
        expect(rc.top >= 0 && rc.bottom <= winH + 1, `[0039435] 일괄 작업 줄이 지금 화면 안에 보임 (top ${Math.round(rc.top)} · bottom ${Math.round(rc.bottom)} · 창 ${winH})`).to.eq(true);
      });
      cy.contains('button.action-btn', '날짜 재구축').click({ force: true });
      cy.wait(1500);
      dialogInfo('창_1개선택');
      closeDialog();
      // 체크 풀기 — [12-16 · 0039435] 일괄 작업 줄의 「선택 해제」 로 풀고, 줄이 사라지고 체크가 풀렸는지 확인
      cy.get('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '선택 해제').first().click({ force: true });
      cy.wait(800);
      cy.get('body').should(($b) => {
        expect($b.find('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '선택 해제').length, '[0039435] 선택 해제 뒤 일괄 작업 줄 사라짐').to.eq(0);
      });
      cy.get('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === R.대상.id).first()
        .find('td').eq(0).find('input').first().then(($i) => {
          const on = $i.attr('aria-checked') || String($i.prop('checked'));
          R.선택해제뒤체크 = on; note();
          expect(on, '[0039435] 선택 해제 뒤 대상 체크 풀림').to.not.eq('true');
        });

      // 3) 대상 정책 실행 이력 창
      cy.get('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === R.대상.id).first()
        .find('.policy-action-cell button[title="실행 이력"]').click({ force: true });
      cy.wait(2000);
      dialogInfo('대상_실행이력');
      closeDialog();
    });

    // ---------- 판정 (1회차) ----------
    cy.then(() => {
      note();
      expect(R.활성정책수, '활성 통계 정책').to.be.greaterThan(0);
      expect(R.막은요청, '1회차는 재구축 · 실행 요청을 보내지 않음').to.deep.eq([]);
      expect(R.창_선택없음, '날짜 재구축 창 (선택 없음)').to.not.eq('(창 없음)');
      expect(R.창_1개선택, '날짜 재구축 창 (1개 선택)').to.not.eq('(창 없음)');
    });
  });
});

// ==========================================================================
// 2회차 : 실제 재구축 (12-08 사용자 화면 안내 반영)
//   창 구성 : 안내 배너(선택 없음 → 「해당 날짜의 모든 활성 통계 정책 데이터를 재구축합니다. 전체 활성 · 총 39건」)
//            「대상 날짜」 칸(달력 · 오늘 이후는 고를 수 없음) · 하단 「취소」 「날짜 재구축」(날짜를 고르기 전에는 비활성)
//   대상 : 접속기록 기반 활성 정책(분류 전체 · 상세) 중 적재 건수가 가장 적은 1개 · 비교 : 그다음 · 날짜 : 이틀 전 하루
//   판정 : 1개 선택 시 선택 정책 경고 배너(선택 건수) · 요청 정상 · 대상 정책만 실행 이력 / 실행 시각이 바뀜 · 고르지 않은 정책은 그대로
//   기록 : cypress/probe/D14S_재구축_실행.json
// ==========================================================================
describe('14_Depth_관리자페이지 관리_통계정책_날짜재구축 — 실행', () => {
  const R2 = { 시각: new Date().toISOString(), 요청: [] };
  const note2 = () => cy.writeFile('cypress/probe/D14S_재구축_실행.json', R2, { log: false });
  // [12-08 2차] 날짜를 「이틀 전」으로 고정하면 접속기록이 없는 날(2026-12-06 일요일 — 정기 실행도 영향 행 수 0)에 걸림
  //   → 대상 정책 실행 이력에서 「어제 이전 · 영향 행 수 > 0」 인 가장 최근 날짜를 고름 (없으면 이틀 전)
  const kst = (days) => new Date(Date.now() + 9 * 3600e3 - days * 86400e3).toISOString().slice(0, 10);
  const TODAY = kst(0);
  let TSTR = kst(2);
  let T = { y: Number(TSTR.slice(0, 4)), m: Number(TSTR.slice(5, 7)), d: Number(TSTR.slice(8, 10)) };
  const setDate = (ds) => { TSTR = ds; T = { y: Number(ds.slice(0, 4)), m: Number(ds.slice(5, 7)), d: Number(ds.slice(8, 10)) }; };
  const num = (v) => Number(String(v || '').replace(/,/g, '')) || 0;

  // [12-08 C안] 빌드가 바뀔 때마다 한 번만 실제 재구축 (통계 데이터를 매일 다시 쓰지 않도록 — 06 보고 통계확인 등 영향 방지)
  //   - 서버 버전(/logcatch/api/v1/version)을 저장소 밖 파일에 기록 : 러너는 checkout(clean: true)마다 저장소 안 파일이 지워짐
  //     러너 = <_work>/logcatch-cypress-state/ · 로컬 = C:\Users\user\logcatch-cypress-state\ (프로젝트 폴더 두 단계 위)
  //   - 같은 버전이면 건너뜀(pending) · 통과했을 때만 기록(실패하면 다음 실행에서 다시) · --env STATS_REBUILD=1 이면 항상 실행
  const STATE_DIR = '../../logcatch-cypress-state';
  const STATE = `${STATE_DIR}/D14S_마지막빌드.json`;
  let BUILD = '';
  before(function () {
    cy.request({ url: '/logcatch/api/v1/version', failOnStatusCode: false }).then((res) => {
      BUILD = JSON.stringify(res.body || '').slice(0, 300);
      R2.서버버전 = BUILD;
      cy.task('readDirectory', STATE_DIR).then((files) => {
        if (!files.includes('D14S_마지막빌드.json')) { R2.빌드판단 = '기록 없음 → 실행'; note2(); return; }
        cy.readFile(STATE).then((st) => {
          R2.이전기록 = st;
          const force = String(Cypress.env('STATS_REBUILD') || '') === '1';
          if (BUILD && st && st.버전 === BUILD && !force) {
            // 건너뛸 때도 기록을 먼저 남기고(쓰기 완료 뒤) 건너뜀 — 바로 skip 하면 줄 서 있던 기록이 실행되지 않음
            R2.빌드판단 = `이 빌드는 이미 확인함 (${st.확인일}) → 건너뜀`;
            cy.log(`⏭ 통계 정책 날짜 재구축 : 이 빌드는 ${st.확인일} 에 확인함 — 건너뜀 (다시 하려면 --env STATS_REBUILD=1)`);
            cy.writeFile('cypress/probe/D14S_재구축_건너뜀.json', { 시각: R2.시각, 서버버전: BUILD, 빌드판단: R2.빌드판단, 이전기록: st }, { log: false })
              .then(() => this.skip());
            return;
          }
          R2.빌드판단 = force ? 'STATS_REBUILD=1 → 실행' : '빌드 바뀜 → 실행'; note2();
        });
      });
    });
  });
  const rowOf = (id) => cy.get('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === String(id)).first();
  const snapRow = (id) => cy.get('body').then(($b) => {
    const tr = $b.find('.policy-table tbody tr').filter((i, e) => vis(e) && tx(e.querySelector('.policy-id-cell')) === String(id))[0];
    return cy.wrap(tr ? { 마지막실행: tx(tr.querySelector('.policy-exec-cell')), 실행시각: tx(tr.querySelector('.policy-date-cell')), 적재건수: tx(tr.querySelector('.policy-rows-cell')) } : null, { log: false });
  });
  const history = (id) => {
    rowOf(id).find('.policy-action-cell button[title="실행 이력"]').click({ force: true });
    cy.wait(2500);
    return cy.get('.v-dialog--active').filter(':visible').last().then(($d) => {
      const t = tx($d[0]);
      cy.wrap($d).find('button').filter((i, e) => vis(e) && /^(닫기|✕)$/.test(tx(e))).first().click({ force: true });
      cy.wait(1000);
      return cy.wrap(t.slice(0, 1500), { log: false });
    });
  };
  // 실행 이력 창 → 마지막 쪽까지 넘겨 행(실행 시각 · 대상 날짜 · 영향 행 수) 읽기
  //   [12-08] 「총 N건」은 오래된 기록이 빠지며 그대로일 수 있음(두 번째 실행 98 → 98) → 건수 대신 「대상 날짜 = 재구축 날짜 · 실행 시각 ≥ 요청 시각」 행으로 판정
  const lastRows = (id) => {
    rowOf(id).find('.policy-action-cell button[title="실행 이력"]').click({ force: true });
    cy.wait(2500);
    const readRows = ($d) => $d.find('tbody tr').filter((i, e) => vis(e) && e.querySelectorAll('td').length >= 4).toArray().map((tr) => {
      const td = tr.querySelectorAll('td');
      return { 실행시각: tx(td[0]), 대상날짜: tx(td[1]), 상태: tx(td[2]).replace(/check_circle_outline|error_outline|highlight_off/g, '').trim(), 영향행수: tx(td[3]) };
    });
    let FIRST = [];
    cy.get('.v-dialog--active').filter(':visible').last().then(($d) => { FIRST = readRows($d); });
    const toLast = (n = 0) => cy.get('.v-dialog--active').filter(':visible').last().then(($d) => {
      const nx = $d.find('button').filter((i, e) => vis(e) && tx(e) === 'chevron_right')[0];
      if (!nx || nx.disabled || nx.classList.contains('v-btn--disabled') || n >= 20) return;
      cy.wrap(nx).click({ force: true });
      cy.wait(800);
      toLast(n + 1);
    });
    toLast();
    return cy.get('.v-dialog--active').filter(':visible').last().then(($d) => {
      // 첫 쪽 + 마지막 쪽 (0039438 이 반영돼 최신순이 되어도 첫 쪽에서 찾음)
      const seen = new Set();
      const list = [...FIRST, ...readRows($d)].filter((r) => { const k = `${r.실행시각}|${r.대상날짜}`; if (seen.has(k)) return false; seen.add(k); return true; });
      const total = tx($d[0]).match(/총\s*([\d,]+)\s*건/);
      cy.wrap($d).find('button').filter((i, e) => vis(e) && /^(닫기|✕)$/.test(tx(e))).first().click({ force: true });
      cy.wait(1000);
      return cy.wrap({ 총: total ? total[1] : null, 행: list }, { log: false });
    });
  };
  const refresh = () => {
    cy.get('button.v-btn--icon .material-icons').filter((i, e) => vis(e) && tx(e) === 'refresh').first().closest('button').click({ force: true });
    cy.wait(3000);
  };

  it('[2.9.10.0] 정책 1개 · 접속기록이 있는 최근 날짜 재구축 → 그 정책만 재집계 (!1633)', { retries: 0 }, () => {
    A.ignoreErrors();
    A.loginAdmin();
    cy.visit(PAGE);
    cy.get('.policy-table', { timeout: 30000 }).should('exist');
    cy.wait(2500);
    cy.get('.severity-filter-group button.sev-filter-btn').filter((i, e) => tx(e) === '활성').first().click({ force: true });
    cy.wait(2500);
    rows().then((list) => {
      const sorted = [...pool(list)].sort((a, b) => a.적재건수 - b.적재건수);
      R2.대상 = sorted[0]; R2.비교 = sorted[1]; R2.날짜 = TSTR; R2.활성정책수 = list.length;
      note2();
      expect(R2.대상, '대상 정책').to.exist;
    });

    // 전 : 대상 · 비교 정책 행 · 실행 이력
    cy.then(() => snapRow(R2.대상.id)).then((v) => { R2.대상_전 = v; });
    cy.then(() => snapRow(R2.비교.id)).then((v) => { R2.비교_전 = v; });
    cy.then(() => lastRows(R2.대상.id)).then((t) => { R2.대상_이력_전 = t; note2(); });
    cy.then(() => lastRows(R2.비교.id)).then((t) => { R2.비교_이력_전 = t; note2(); });
    // 날짜 고르기 : 대상 정책 실행 이력 중 오늘 이전 · 영향 행 수 > 0 인 가장 최근 대상 날짜 (정기 실행 값도 기록)
    cy.then(() => {
      const rs = (R2.대상_이력_전 && R2.대상_이력_전.행) || [];
      const ok = rs.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.대상날짜) && r.대상날짜 < TODAY && num(r.영향행수) > 0).map((r) => r.대상날짜).sort();
      if (ok.length) setDate(ok[ok.length - 1]);
      R2.날짜 = TSTR; R2.날짜고른방법 = ok.length ? '실행 이력에서 영향 행 수 > 0 인 최근 날짜' : '이틀 전(이력에 데이터 있는 날 없음)';
      R2.정기실행_그날 = rs.filter((r) => r.대상날짜 === TSTR);
      note2();
    });

    // 대상 1개 체크 → 날짜 재구축 창
    cy.then(() => rowOf(R2.대상.id).find('td').eq(0).find('input[role="checkbox"], input[type="checkbox"]').first().click({ force: true }));
    cy.wait(800);
    cy.contains('button.action-btn', '날짜 재구축').click({ force: true });
    cy.wait(1500);
    cy.get('.v-dialog--active').filter(':visible').last().then(($d) => { R2.창글자 = tx($d[0]).slice(0, 500); note2(); });

    // 대상 날짜 : 달력에서 이틀 전 (달이 다르면 이전 달로)
    cy.get('.v-dialog--active').filter(':visible').last().find('input').filter((i, e) => vis(e) && e.type !== 'checkbox').first().click({ force: true });
    cy.wait(1000);
    cy.get('.v-date-picker-header__value').filter(':visible').last().invoke('text').then((h) => {
      const m = h.match(/(\d{4})년\s*(\d{1,2})월/);
      const diff = m ? (T.y - Number(m[1])) * 12 + (T.m - Number(m[2])) : 0;
      for (let i = 0; i < Math.abs(diff); i++) {
        cy.get('.v-date-picker-header').filter(':visible').last().find('i.material-icons').contains(diff < 0 ? 'chevron_left' : 'chevron_right').click({ force: true });
        cy.wait(400);
      }
    });
    cy.get('.v-date-picker-table--date').filter(':visible').last().find('button').filter((i, e) => tx(e).replace(/\D/g, '') === String(T.d) && !e.disabled).first().click({ force: true });
    cy.wait(800);
    cy.get('.v-dialog--active').filter(':visible').last().find('input').filter((i, e) => vis(e) && e.type !== 'checkbox').first().invoke('val').then((v) => { R2.고른날짜 = v; note2(); });

    // 실행 : 요청 기록 (막지 않음)
    cy.intercept({ method: /^(POST|PUT)$/, url: /stat|rebuild|policy/i }, (req) => {
      req.on('after:response', (res) => R2.요청.push({ method: req.method, url: req.url.replace(/^https?:\/\/[^/]+/, ''), body: JSON.stringify(req.body || '').slice(0, 400), 상태: res.statusCode, 응답: JSON.stringify(res.body || '').slice(0, 400) }));
    });
    cy.then(() => { const k2 = new Date(Date.now() + 9 * 3600e3 - 60000); R2.요청시각 = k2.toISOString().replace('T', ' ').slice(0, 16); note2(); });
    cy.get('.v-dialog--active').filter(':visible').last().find('button').filter((i, e) => vis(e) && /날짜 재구축/.test(tx(e)) && !e.disabled).last().click({ force: true });
    cy.wait(2500);
    cy.get('body').then(($b) => { R2.실행뒤안내 = $b.find('.v-snack__content, .v-dialog--active').filter((i, e) => vis(e)).toArray().map(tx).slice(0, 3); note2(); });
    cy.get('body').then(($b) => { const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last(); const ok = d.find('button').filter((i, e) => vis(e) && /^(확인|닫기)$/.test(tx(e)))[0]; if (ok) cy.wrap(ok).click({ force: true }); });

    // 후 : 대상 정책 실행 이력 마지막 쪽에 「대상 날짜 = 재구축 날짜 · 실행 시각 ≥ 요청 시각」 행이 생길 때까지 60초 간격 최대 12번
    //   [12-08 확인] 재구축은 바로 돌지 않고 몇 분 뒤 처리 (12:46 · 12:48 두 요청 → 12:50 실행 기록 1건)
    //   목록 「실행 시각」은 당일 집계로 모든 정책이 1분마다 바뀌어 판정에 쓰지 않음
    const hit = (rs) => (rs && rs.행 ? rs.행.filter((r) => r.대상날짜 === TSTR && r.실행시각 >= R2.요청시각) : []);
    const poll = (n = 0) => lastRows(R2.대상.id).then((rs) => {
      R2.대상_이력_후 = rs; R2.확인횟수 = n + 1; R2.대상_새기록 = hit(rs); note2();
      if (R2.대상_새기록.length || n >= 11) return;
      cy.wait(60000, { log: false });
      poll(n + 1);
    });
    cy.then(() => poll());
    cy.then(() => lastRows(R2.비교.id)).then((rs) => { R2.비교_이력_후 = rs; R2.비교_새기록 = hit(rs); note2(); });

    // ---------- 판정 ----------
    cy.then(() => {
      note2();
      expect(R2.창글자, '[!1594-9 · !1633] 1개 선택 시 선택 정책 안내 배너 (전체 활성 대상 안내가 아님)').to.match(/선택/);
      expect(R2.고른날짜, '대상 날짜').to.include(TSTR);
      expect(R2.요청.length, '재구축 요청').to.be.greaterThan(0);
      expect(R2.요청.every((r) => r.상태 === 200), '재구축 요청 응답 200').to.eq(true);
      expect(R2.대상_새기록.length, `[!1633] 선택한 정책 실행 이력에 ${TSTR} 재구축 기록 (${R2.요청시각} 이후)`).to.be.at.least(1);
      expect(R2.대상_새기록.every((r) => r.상태 === '성공'), '[!1633] 재구축 기록 상태 성공').to.eq(true);
      expect(R2.대상_새기록.some((r) => Number(String(r.영향행수).replace(/,/g, '')) > 0), `[!1633] 접속기록 기반 정책(${R2.대상.분류}) ${TSTR} 하루치 재집계 영향 행 수 > 0`).to.eq(true);
      expect(R2.비교_새기록, '[!1633] 고르지 않은 정책에는 그 날짜 재구축 기록 없음').to.deep.eq([]);
    });
    // [12-08 A안] 재구축 값 ≠ 그날 정기 실행 값이면 경고만 (늦게 들어온 접속기록 등으로 통계가 바뀜 → 다음 날 보고 통계확인 숫자가 달라질 수 있음)
    cy.then(() => {
      const re = Math.max(0, ...R2.대상_새기록.map((r) => num(r.영향행수)));
      const bt = Math.max(0, ...(R2.정기실행_그날 || []).map((r) => num(r.영향행수)));
      R2.재구축값 = re; R2.정기실행값 = bt;
      R2.경고 = re === bt ? '' : `통계 데이터가 바뀜 : ${TSTR} 재구축 ${re} ≠ 정기 실행 ${bt} — 이후 보고 통계확인 숫자가 달라질 수 있음`;
      note2();
      if (R2.경고) cy.log(`⚠️ ${R2.경고}`);
    });
    // 통과했을 때만 이 빌드 확인 기록
    cy.then(() => cy.writeFile(STATE, { 버전: BUILD, 확인일: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' '), 날짜: TSTR, 정책: R2.대상 && R2.대상.id, 재구축값: R2.재구축값, 정기실행값: R2.정기실행값 }));
  });
});
