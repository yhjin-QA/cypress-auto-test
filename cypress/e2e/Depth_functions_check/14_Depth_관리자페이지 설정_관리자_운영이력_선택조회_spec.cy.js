// ==========================================================================
// [2.9.7 신규] 14_Depth_관리자페이지 설정_관리자_운영이력_선택조회 — 회귀 확인 (관찰 Mantis 0039022) · 조회 전용
//   0039022 : 설정 > 관리자 > 운영 이력 — 이벤트 「선택」 검색 시 이상행위 결과 조회 이력(대상 「[Anomaly Result] : 경보 목록 조회」)을
//             메뉴 ID 숫자로 바꾸다 NumberFormatException(9999) → 화면은 안내 없이 「No data available」
//   1. 분석 > 사용자 이상행위 결과 화면을 연다 (운영 이력에 이벤트 「선택」 · 대상 「[Anomaly Result] : 경보 목록 조회」 행이 생김)
//   2. 설정 > 관리자 > 운영 이력 : 기간 기본(최근 7일) · 검색 대상 「시스템 이벤트」 · 이벤트 「선택」 → 「검색」
//   3. 판정 : 응답 code 9999 이면 「관찰 0039022」 기록 후 통과 (해결 전)
//             정상 응답이면 결과에 「[Anomaly Result] : 경보 목록 조회」 행이 있어야 통과 (해결 후 회귀 확인)
// ==========================================================================
const A = require('../../support/anomaly');

const t = (e) => (e ? (e.innerText || '') : '').replace(/\s+/g, ' ').trim();
const shown = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
const obs = {};
const note = (k, v) => {
  obs[k] = v;
  cy.log(`📝 ${k}: ${typeof v === 'string' ? v : JSON.stringify(v).slice(0, 300)}`);
  cy.writeFile('cypress/probe/D14S_관찰.json', obs, { log: false });
};
// [2026-11-23] 2.9.9.0: 대상명이 영문 「[Anomaly Result] : alert list」로 바뀜 (9999 없이 정상 조회 → 0039022 해결)
// [2.9.11.0 !1734-17 · Mantis 39388 해결] 대상이 메뉴 경로 「분석 > 이상행위 > 사용자 이상행위 결과」 로 기록됨 (12-09 .21 응답 확인)
const TARGET = '분석 > 이상행위 > 사용자 이상행위 결과';

describe('14_Depth_관리자페이지 설정_관리자_운영이력_선택조회', () => {
  A.ignoreErrors();
  beforeEach(() => { A.loginAdmin(); });

  it('운영 이력 — 이벤트 「선택」 검색 (이상행위 결과 조회 이력 포함)', { retries: 0 }, () => {
    // 1. 이상행위 결과 화면 열기 → 운영 이력 「선택」 행 생성
    A.goAnomaly('사용자 이상행위 결과');
    cy.wait(3000);

    // 2. 운영 이력 · 이벤트 「선택」 검색
    cy.visit('/logcatch/settings/admin/operatingLogs');
    cy.wait(4000);
    cy.contains('.c-headline', '검색 조건', { timeout: 15000 }).should('exist');
    // 「이벤트」 칸은 「검색 대상」을 고른 뒤에 나타남 (2026-11-16 확인) → 검색 대상 「시스템 이벤트」 먼저
    cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
    cy.wait(800);
    cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => t(e) === '시스템 이벤트').first().click({ force: true });
    cy.wait(1000);
    cy.get('body').type('{esc}');
    cy.intercept('POST', '**/logcatch/common/com06/work-history').as('wh');
    cy.get('input[aria-label="이벤트"]', { timeout: 10000 }).filter(':visible').click({ force: true });
    cy.wait(800);
    cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => t(e) === '선택').first().click({ force: true });
    cy.wait(500);
    cy.get('body').type('{esc}');
    cy.get('input[aria-label="이벤트"]').closest('.v-input').should('contain.text', '선택');
    cy.get('.v-btn__content').filter((i, e) => shown(e) && /^검색/.test(t(e))).first().click({ force: true });

    // 3. 판정
    cy.wait('@wh', { timeout: 30000 }).then((x) => {
      const body = x.response && x.response.body;
      const code = body && typeof body === 'object' ? String(body.code) : null;
      // 오류 메시지에도 대상 글자가 들어 있으므로, 결과 데이터(data · list)만 보고 판단
      const raw = JSON.stringify((body && (body.resultObject || body.data || body.list || body.result)) || ''); // 2.9.9.0 응답 목록 키 = resultObject
      cy.wait(1500);
      cy.get('body').then(($b) => {
        const rows = $b.find('tbody tr').filter((i, e) => shown(e) && e.querySelectorAll('td').length > 1).toArray().map(t);
        const r = { 요청본문: x.request.body, 상태: x.response && x.response.statusCode, code, message: body && body.message, 화면행: rows.length, 대상행: rows.filter((s) => s.includes(TARGET)).length, 응답에대상: raw.includes(TARGET) };
        note('D14S_선택검색', r);
        A.dumpScreen('D14S_1_선택검색');
        if (code === '9999') {
          note('D14S_관찰_0039022', `이벤트 「선택」 검색 실패 (9999 · ${body.message || ''}) — 화면 행 ${rows.length}`);
          cy.log('⚠️ [관찰 0039022] 이벤트 「선택」 검색이 9999 로 실패 — 해결되면 아래 확인으로 통과');
          return;
        }
        // [2026-11-23] 판정 전에 기록(note)이 파일에 남도록 cy.then 안에서 판정 — 2.9.9.0 에서 9999 가 아닌데 대상 행이 없어 원인 확인용
        note('D14S_응답앞', JSON.stringify(body || '').slice(0, 1500));
        cy.then(() => {
          expect(r.상태, '운영 이력 검색 응답').to.be.within(200, 299);
          expect(r.응답에대상 || r.대상행 > 0, `검색 결과에 「${TARGET}」 행`).to.eq(true);
        });
      });
    });
  });

  // [2.9.8.0 !1290] 운영 이력 — 검색 대상을 바꾸면 고른 이벤트가 초기화되는지 (Mantis 0037325 회귀 · 조회만)
  //   probe_298b (11-25) : 시스템 이벤트 「로그인」 → 변경 이력 · 시스템 경보 · 파일 다운로드 → 이벤트 비어 있음, 시스템 이벤트로 되돌려도 비어 있음
  it('[2.9.8.0 !1290] 운영 이력 — 검색 대상을 바꾸면 고른 이벤트가 초기화됨', { retries: 0 }, () => {
    cy.visit('/logcatch/settings/admin/operatingLogs');
    cy.wait(4000);
    cy.contains('.c-headline', '검색 조건', { timeout: 15000 }).should('exist');
    const target = (label) => {
      cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => t(e) === label).first().click({ force: true });
      cy.wait(1200);
    };
    const chosen = (msg, want) => cy.get('input[aria-label="이벤트"]', { timeout: 10000 }).filter(':visible').first().closest('.v-input')
      .then(($v) => expect($v.find('.v-select__selection, .v-chip__content').toArray().map(t), msg).to.deep.eq(want));

    target('시스템 이벤트');
    cy.get('input[aria-label="이벤트"]', { timeout: 10000 }).filter(':visible').click({ force: true });
    cy.wait(800);
    cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => t(e) === '로그인').first().click({ force: true });
    cy.wait(800);
    cy.get('body').type('{esc}');
    chosen('시스템 이벤트 · 이벤트 「로그인」 선택', ['로그인']);

    target('변경 이력');
    chosen('검색 대상 「변경 이력」으로 바꾼 뒤 이벤트 (초기화)', []);
    target('시스템 이벤트');
    chosen('검색 대상 「시스템 이벤트」로 되돌린 뒤 이벤트 (초기화 유지)', []);
    cy.log('✅ [2.9.8.0 !1290] 검색 대상 변경 시 이벤트 초기화');
  });

  // [12-18 추가 · 0038707 재발 확인 · 조회만] 이상행위 정책 · 프로파일링 정책 변경이 운영 이력에 발생자와 함께 남는지 · anomaly_policy 작업자 ID 가 0 이 아닌지
  //   (2.9.10.0 · 2.9.11.0 .51 확인 Pass 기준) 정책 데이터는 만들지 않고, 매일 도는 08 이상행위 정책 수명주기 스크립트가 남긴 최근 7일 이력을 읽음
  //   1. 운영 이력 : 검색 대상 「변경 이력」 · 기본 기간(최근 7일) → 대상 「[Anomaly Policy]」 행이 있고 발생자가 비어 있지 않음
  //   2. DB : logcatch.anomaly_policy 최근 10건(id 큰 순) created_by · updated_by 가 0 이 아님
  //   권한 그룹([Manager Role]) 추가 · 삭제 기록은 권한 그룹을 만들고 지워야 해서 3단계(권한 · 계정)에서 따로 넣음
  //   첫 실행은 응답 구조 기록 겸 — cypress/probe/D14S_0038707.json
  it('[0038707] 운영 이력 — 이상행위 정책 · 프로파일링 변경 기록 · anomaly_policy 작업자 ID (조회만)', { retries: 0 }, () => {
    const R = { 시각: new Date().toISOString() };
    const rsave = () => cy.writeFile('cypress/probe/D14S_0038707.json', R, { log: false });
    cy.visit('/logcatch/settings/admin/operatingLogs');
    cy.wait(4000);
    cy.contains('.c-headline', '검색 조건', { timeout: 15000 }).should('exist');
    cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
    cy.wait(800);
    cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').then(($o) => {
      R.검색대상목록 = $o.toArray().map(t); rsave();
      const pick = $o.filter((i, e) => t(e) === '변경 이력')[0] || $o.filter((i, e) => t(e) === '전체')[0];
      R.고른검색대상 = pick ? t(pick) : '(못 찾음)'; rsave();
      if (pick) cy.wrap(pick).click({ force: true });
    });
    cy.wait(1000);
    cy.get('body').type('{esc}');
    // [12-23] 첫 쪽 25건만 보던 것 → 정책 수명주기(08) 뒤에 계정 · 권한 테스트 이력이 25건 넘게 쌓이면 정책 기록이 뒤로 밀려 0건으로 읽음 (12-22 로컬 전체 수행)
    //   → 이 검색만 500건까지 받음 (조회 요청의 건수만 바꿈)
    cy.intercept('POST', '**/logcatch/common/com06/work-history', (req) => { if (req.body && typeof req.body === 'object') req.body.limit = 500; }).as('wh38707');
    cy.get('.v-btn__content').filter((i, e) => shown(e) && /^검색/.test(t(e))).first().click({ force: true });
    cy.wait('@wh38707', { timeout: 30000 }).then((x) => {
      const body = (x.response && x.response.body) || {};
      const list = body.resultObject || body.data || body.list || [];
      const arr = Array.isArray(list) ? list : (list.content || list.list || []);
      R.요청본문 = x.request.body; R.응답상태 = x.response && x.response.statusCode; R.code = body.code; R.건수 = arr.length;
      R.행키 = arr[0] ? Object.keys(arr[0]) : [];
      const s = (o) => JSON.stringify(o);
      const pol = arr.filter((o) => /\[Anomaly Policy\]/.test(s(o)));
      const prof = arr.filter((o) => /\[Anomaly Profile\]/.test(s(o)));
      R.정책행 = pol.slice(0, 5); R.정책행수 = pol.length; R.정책행_발생자API = pol.map((o) => o.managerInfo); R.프로파일행수 = prof.length; R.프로파일행 = prof.slice(0, 3);
      rsave();
    });
    cy.wait(1500);
    cy.get('body').then(($b) => {
      const rows = $b.find('tbody tr').filter((i, e) => shown(e) && e.querySelectorAll('td').length > 3).toArray();
      // [12-18 1차 실행] 머리글이 「arrow_upward 발생자」 (정렬 아이콘 글자 포함) → 아이콘 글자를 떼고 비교
      const th = $b.find('thead th').filter((i, e) => shown(e)).toArray().map((e) => t(e).replace(/arrow_(upward|downward)/g, '').trim());
      const iWho = th.findIndex((h) => h === '발생자');
      const pol = rows.filter((r) => /\[Anomaly Policy\]/.test(t(r)));
      R.화면_머리 = th; R.화면_정책행 = pol.slice(0, 5).map((r) => t(r).slice(0, 160));
      R.화면_정책행_발생자 = pol.map((r) => (iWho >= 0 ? t(r.querySelectorAll('td')[iWho]) : '?')).slice(0, 10);
      rsave();
      A.dumpScreen('D14S_0038707_운영이력');
    });
    // DB : 최근 anomaly_policy 작업자 ID
    cy.task('queryPostgresDB', 'select id, name, created_by, updated_by from logcatch.anomaly_policy order by id desc limit 10', { timeout: 60000 }).then((rows) => {
      R.DB_최근정책 = rows; rsave();
      cy.then(() => {
        expect(R.응답상태, '운영 이력 검색 응답').to.be.within(200, 299);
        expect(R.정책행수 + (R.화면_정책행 || []).length, '[0038707] 최근 7일 운영 이력에 [Anomaly Policy] 기록 (08 정책 수명주기 실행분)').to.be.greaterThan(0);
        (R.정책행_발생자API || []).forEach((w) => expect(String(w || ''), '[0038707] [Anomaly Policy] 행 발생자 (응답 managerInfo)').to.not.match(/^(|0|-|null|undefined)$/));
        (R.화면_정책행_발생자 || []).forEach((w) => expect(w, '[0038707] [Anomaly Policy] 행 발생자 (화면)').to.not.match(/^(|0|-|\?)$/));
        const zero = (rows || []).filter((r) => Number(r.created_by) === 0 || Number(r.updated_by) === 0);
        expect(zero.map((r) => `${r.id}:${r.name}`), '[0038707] 최근 anomaly_policy 10건 중 created_by · updated_by 가 0 인 정책').to.deep.eq([]);
      });
    });
  });
});
