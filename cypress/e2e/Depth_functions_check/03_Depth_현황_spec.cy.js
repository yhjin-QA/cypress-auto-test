/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/*!********************************!*\
  !*** ./cypress/e2e/spec.cy.js ***!
  \********************************/
  // ▼ 1. 모든 에러 무시 설정 (강력한 방어막) ▼
  Cypress.on('uncaught:exception', (err, runnable) => {
    // 무시할 에러 메시지 목록
    const ignoredErrors = [
      'Navigation cancelled',
      'Cannot read properties',
      'resetValidation',
      'NavigationDuplicated', // [NEW] 중복 이동 에러 무시 추가
      'Redirected when going from', // ◀◀◀ 이 문구를 추가하세요!
      'navigation guard',           // ◀◀◀ 이 문구도 추가하세요!
      'Avoided redundant navigation',
      'Loading chunk',
      'Loading CSS chunk',           // ◀◀◀ [NEW] 이번에 발생한 CSS 청크 에러 무시 추가!
      'operate.task.packageManagement',
      'e is not defined',
      'Script error',
      'not valid JSON',
      'ChunkLoadError'
    ];

    // 위 목록 중 하나라도 포함되면 에러를 무시함
    if (ignoredErrors.some(e => err.message.includes(e))) {
      return false;
    }
  });

/**코드 시작  */

describe('로그캐치 Depth 배포점검목록 동작 테스트', () => {
  
  it('03_Depth_현황 자동화 시나리오', { retries: 0 }, () => {


    // ==========================================
    // STEP 1: 로그인
    // ==========================================
    // 1. 사이트 방문
    cy.visit('https://10.10.54.21:18443/logcatch/login');
    cy.wait(5000); // 로딩 대기


     ////////////새로고침코드//////
      cy.get('body').then(($body) => {
      // 만약 입력창이 안 보인다면? (흰 화면 상태라면?)
      if ($body.find('input[aria-label="사용자 계정"]').length === 0) {
        cy.log('🔴 화면 렌더링 실패 감지! 페이지를 새로고침합니다.');
    
      // 새로고침 실행
      cy.reload();
    
      // 다시 한번 안정화 대기
      cy.wait(2000);
      } else {
        cy.log('🟢 화면이 정상적으로 로드되었습니다.');
      }
     });
     //////////////////////////////////////

    // 2. 아이디 입력
    cy.get('input[aria-label="사용자 계정"]').should('exist').type('admin', { force: true });

    // 3. 비밀번호 입력
    cy.get('input[aria-label="패스워드"]').should('exist').type('Manager1!', { force: true }); 
    
    // 4. 로그인 실행 (버튼 클릭 대신 엔터키 사용)
    // 설명: 버튼 클릭보다 엔터키가 '중복 클릭'이나 '이동 에러'가 훨씬 적게 발생합니다.
    cy.get('input[aria-label="패스워드"]').type('{enter}', { force: true });

    

   // -----------------------------------------------------------
   // [추가된 부분] "이미 로그인" 알림창 처리 (조건부 로직)
   // -----------------------------------------------------------
   cy.wait(2000); // 팝업이 뜨는 찰나의 시간을 기다려줍니다.
   cy.get('body').then(($body) => {
    
    // 2. jQuery 문법(.find)으로 해당 요소가 있는지 '길이(length)'로 체크합니다.
    // 주의: 여기서는 cy.contains를 쓰면 안 됩니다!
    if ($body.find('.v-card__title:contains("이미 접속 중인 계정입니다."):visible').length > 0) {
        
        cy.log('⚠️ 알림창 발견! 확인 버튼을 클릭합니다.');

        // 3. 요소가 있다는 게 확실해졌으니, 이제 안심하고 Cypress 명령어를 씁니다.
        cy.contains('.v-card__title', '이미 접속 중인 계정입니다.')
          .closest('.v-card')
          .contains('확인')
          .click(); // 여기서 force: true를 주면 더 안전합니다.
          
        cy.wait(1000); // 팝업 닫힘 대기
    } else {
        cy.log('✅ 알림창이 없습니다. 넘어갑니다.');
    }
});

 // 5. [중요] 로그인 성공 검증 (URL 변경 확인)
    // 로그인이 성공해서 URL에서 '/login'이 빠질 때까지 최대 10초간 기다립니다.
    // 만약 여기서 실패한다면 "아이디/비번"이 틀렸거나 서버 문제(Access Deny)입니다.
    cy.url({ timeout: 10000 }).should('not.include', '/login');
// -----------------------------------------------------------

     
    //6. 화면 안정화 대기
     cy.wait(3000);
    
    //로그인 성공

    // ==========================================
    // STEP 4: 현황
    //   [12-29 · 2.9.16.0 통계 개편] 선택칸 · 카드 · 하단 표가 바뀌어 새 화면 도우미(cypress/support/status2916.js)로 다시 작성
    //   검색 4가지 (정보 사용자 · 아이피 · 부서 · 업무시스템) 마다
    //     카드 6개 숫자 · 차트 4개 표시 · 카드 값 = 차트 합계
    //     [0038639] 카드를 누르면 나오는 하단 표 : 한 줄 = 개인정보 1개 → 「1-25 / N」 의 N = 「개인정보 유형별 현황」 도넛 합계
    //   DB · 이력 · 보고서와의 비교는 03_1_Depth_현황보고_통계정합성
    //   기록 : cypress/probe/D03_현황조회.json
    // ==========================================
    const S = require('../../support/status2916');
    const now = new Date();
    const ago = (n) => S.ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
    const LAST_FROM = S.ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const LAST_TO = S.ymd(new Date(now.getFullYear(), now.getMonth(), 0));
    const CHARTS = ['개인정보 유형별 현황', '이상행위 유형별 현황', '업무시스템별 개인정보 접속 건수 현황', '일별 접속·다운로드·개인정보 접속 건수'];
    const add = (a) => a.reduce((x, y) => x + Number(y || 0), 0);
    const LOG = [];
    const check = (name, expectCards = {}) => {
      const r = { 검색: name };
      LOG.push(r);
      S.search(8000);
      S.cards().then((c) => { r.카드 = c; });
      CHARTS.forEach((t) => cy.get(`[title="${t}"]`).filter(':visible').should('have.length.at.least', 1));
      cy.then(() => {
        const days = S.chartDays('9453') || [];
        const day = (k) => add(days.filter((x) => x.id === k).map((x) => x.값));
        r.조건 = (S.REC.chart['21'] || {}).조건;
        r.차트 = { 접속: day('usage'), 개인정보접속: day('privacy'), 다운로드: day('download'), 유형별합: add(Object.values(S.chartMap('7') || {})), 업무시스템별합: add(Object.values(S.chartMap('10') || {})) };
        cy.writeFile('cypress/probe/D03_현황조회.json', LOG, { log: false });
        S.CARDS.forEach((n) => expect(r.카드[n], `${name} 카드 「${n}」 숫자`).to.be.a('number'));
        expect(r.카드['접속 건수'], `${name} 접속 건수 (0 이면 확인 의미 없음)`).to.be.greaterThan(0);
        Object.entries(expectCards).forEach(([n, v]) => expect(r.카드[n], `${name} 카드 「${n}」`).to.eq(v));
        expect(r.차트.접속, `${name} 일별 차트 접속 합 = 카드`).to.eq(r.카드['접속 건수']);
        expect(r.차트.개인정보접속, `${name} 일별 차트 개인정보 접속 합 = 카드`).to.eq(r.카드['개인정보 접속 건수']);
        expect(r.차트.다운로드, `${name} 일별 차트 다운로드 합 = 카드`).to.eq(r.카드['다운로드 건수']);
        expect(r.차트.업무시스템별합, `${name} 업무시스템별 도넛 합 = 개인정보 접속 건수 카드`).to.eq(r.카드['개인정보 접속 건수']);
        if (!r.카드['개인정보 접속 건수']) { cy.log(`ℹ️ ${name} 개인정보 접속 0건 — 하단 표 확인 생략`); return; }
        S.clickCard('개인정보 접속 건수');
        cy.get('.list-pager-info', { timeout: 30000 }).filter(':visible').should('have.length.at.least', 1);
        cy.get('body').then(($b) => {
          const info = $b.find('.list-pager-info').toArray().filter(S.vis).map(S.tx).pop() || '';
          const t = $b.find('table').toArray().filter(S.vis).pop();
          const head = [...t.querySelectorAll('thead tr:first-child th')].map((e) => S.tx(e).replace(/arrow_(upward|downward)/g, '').trim());
          const i = head.indexOf('개인정보 검출 항목 수');
          const cells = [...t.querySelectorAll('tbody tr')].filter((x) => x.children.length > 1).map((x) => S.toNum(S.tx(x.children[i])));
          r.하단표 = { 머리: head, 쪽: info, 전체: S.toNum((info.match(/\/\s*([\d,]+)/) || [])[1]), 첫쪽값: [...new Set(cells)] };
          cy.writeFile('cypress/probe/D03_현황조회.json', LOG, { log: false });
          expect(i, `${name} 하단 표 「개인정보 검출 항목 수」 칸`).to.be.gte(0);
          expect(r.하단표.첫쪽값, `${name} 하단 표 한 줄 = 개인정보 1개`).to.deep.eq([1]);
          expect(r.하단표.전체, `[0038639] ${name} 하단 표 전체 = 개인정보 유형별 합계`).to.eq(r.차트.유형별합);
        });
        cy.screenshot(`D03_${name.replace(/[^가-힣A-Za-z0-9_]/g, '_')}`, { capture: 'viewport', overwrite: true });
      });
      cy.then(() => cy.log(`✅ ${name} 확인 완료`));
    };

    S.watch();
    cy.contains('button', '현황').click({ force: true });
    cy.wait(3000);

    // 1) 정보사용자 별 : 정보 사용자로 검색
    S.goTab('정보사용자');
    S.setPeriod(ago(30), ago(1));
    S.pick('업무시스템', '리눅스_VIP고객');
    S.pick('정보 사용자', '사원_14', ['user014']);
    check('정보사용자 사원_14', { '접근 업무시스템': 1 });

    // 2) 정보사용자 별 : 추적 타입 「아이피」 (지난달 JEUS_tester3 에서 접속이 가장 많은 IP)
    S.goTab('정보사용자');
    S.setPeriod(LAST_FROM, LAST_TO);
    S.pick('업무시스템', 'JEUS_tester3');
    cy.get('input[aria-label="추적 타입"]').closest('.v-input').filter(':visible').first().find('.v-input__slot').click({ force: true });
    cy.wait(1000);
    cy.get('.menuable__content__active').filter(':visible').last().contains('.v-list__tile__title', '아이피').click({ force: true });
    cy.wait(1000);
    cy.task('queryPostgresDB', `select s.user_ip::text as ip, sum(s.access_count)::text as n from logcatch.statistics_access_usage s join logcatch.tbr_bsn_system b on b.bsn_id = s.bsn_id
      where b.nm = 'JEUS_tester3' and s.stats_date between '${LAST_FROM}' and '${LAST_TO}' and coalesce(s.user_ip::text,'') <> '' group by 1 order by sum(s.access_count) desc limit 1`).then((q) => {
      expect(q && q.length, `${LAST_FROM} ~ ${LAST_TO} JEUS_tester3 접속 IP`).to.eq(1);
      cy.get('input[aria-label="IP"]').filter(':visible').clear().type(q[0].ip);
    });
    check('아이피', { '접근 업무시스템': 1, '접근 IP 주소': 1 });

    // 3) 부서 별 (인사연동으로 부서가 다시 만들어져 없으면 목록 첫 부서)
    S.goTab('부서');
    S.setPeriod(ago(30), ago(1));
    S.pick('업무시스템', '리눅스_VIP고객');
    S.pick('부서', ['AI개발2팀', '개발그룹']);
    check('부서', { '접근 업무시스템': 1 });

    // 4) 업무시스템 별
    S.goTab('업무시스템');
    S.setPeriod(ago(30), ago(1));
    S.pick('업무시스템', '리눅스_VIP고객');
    check('업무시스템 리눅스_VIP고객', { '접근 업무시스템': 1 });

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 현황 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] 현황 상세 목록 쪽 크기 (!1533-6 · !1594-22 · Mantis 39126)
  //   카드(개인정보 접속 건수 · 경보 건수) 클릭 → 하단 표 첫 쪽 행 수 = 하단 「1-25 / N」 · 쪽 크기 25
  //   쪽 크기 10 → 1쪽 · 2쪽 모두 10건씩 (N 이 모자라면 남은 만큼) · 부서 별 · 업무 시스템 별 탭도 같은 확인
  //   조회 전용 · 기록 cypress/probe/D03P_39126.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString(), 확인: [] };
    const note = () => cy.writeFile('cypress/probe/D03P_39126.json', R, { log: false });
    const reInfo = /(\d+)\s*-\s*(\d+)\s*(?:\/|of)\s*([\d,]+)/;

    // 하단 표 = 보이는 쪽 표시(.list-pager)가 있는 영역의 표
    const readList = () => cy.get('body').then(($b) => {
      const pager = $b.find('.list-pager').filter((i, e) => vis(e) && !e.closest('.v-dialog')).last()[0];
      if (!pager) return { 없음: true };
      let box = pager.parentElement;
      while (box && !box.querySelector('table')) box = box.parentElement;
      const tbl = box ? [...box.querySelectorAll('table')].filter(vis).pop() : null;
      const rows = tbl ? [...tbl.querySelectorAll('tbody tr')].filter((r) => vis(r) && r.querySelectorAll('td').length > 1) : [];
      const info = tx(pager.querySelector('.list-pager-info'));
      const sz = tx(pager.querySelector('.list-pager-size .v-select__selection, .list-pager-size .v-select__selections'));
      const m = info.match(reInfo);
      return { 행수: rows.length, 표시: info, 쪽크기: sz, 시작: m ? +m[1] : null, 끝: m ? +m[2] : null, 전체: m ? +m[3].replace(/,/g, '') : null };
    });
    const setSize = (n) => cy.get('body').then(($b) => {
      const sz = $b.find('.list-pager .list-pager-size').filter((i, e) => vis(e) && !e.closest('.v-dialog')).last()[0];
      cy.wrap(sz).find('.v-select__slot, .v-input__slot').first().click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === String(n)).first().click({ force: true });
      cy.wait(2500);
    });
    const nextPage = () => cy.get('.list-pager-center button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /chevron_right/.test(tx(e))).last().click({ force: true });
    // [12-29 · 2.9.16.0] 카드 이름 · 선택칸 변경 → 새 화면 도우미 사용, 기간은 최근 30일
    const S = require('../../support/status2916');
    const pickDays = () => { const t = new Date(); const d = (n) => S.ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - n)); S.setPeriod(d(30), d(1)); };
    const checkCard = (tab, card) => {
      const r = { 탭: tab, 카드: card };
      R.확인.push(r);
      S.cards().then((c) => { r.카드값 = c[card]; });
      S.clickCard(card);
      readList().then((v) => { r.첫쪽 = v; note(); });
      cy.then(() => {
        if (!r.카드값 || !r.첫쪽 || r.첫쪽.없음 || !r.첫쪽.전체) return;
        setSize(10);
        readList().then((v) => { r.크기10_1쪽 = v; note(); });
        cy.then(() => {
          if (r.첫쪽.전체 <= 10) return;
          nextPage();
          cy.wait(2500);
          readList().then((v) => { r.크기10_2쪽 = v; note(); });
        });
        // 다음 카드를 위해 25 로 되돌림
        setSize(25);
      });
    };
    // 탭별 조건 (행이 25건을 넘는 리눅스_VIP고객)
    const CONDS = {
      정보사용자: () => { S.pick('업무시스템', '리눅스_VIP고객'); S.pick('정보 사용자', '사원_14', ['user014']); },
      부서: () => { S.pick('업무시스템', '리눅스_VIP고객'); S.pick('부서', ['AI개발2팀', '개발그룹']); },
      업무시스템: () => { S.pick('업무시스템', '리눅스_VIP고객'); },
    };

    it('[2.9.10.0] 현황 상세 목록 첫 쪽 크기 · 쪽 크기 변경 (!1533-6 · !1594-22 · 39126)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();
      cy.contains('button', '현황').click({ force: true });
      cy.wait(2500);
      [['정보사용자', ['개인정보 접속 건수', '경보 건수']], ['부서', ['개인정보 접속 건수']], ['업무시스템', ['개인정보 접속 건수', '경보 건수']]].forEach(([tab, cards]) => {
        S.goTab(tab);
        pickDays();
        CONDS[tab]();
        S.search(8000);
        cards.forEach((card) => checkCard(tab, card));
      });

      // ---------- 판정 ----------
      cy.then(() => {
        const done = R.확인.filter((r) => r.카드값 && r.첫쪽 && !r.첫쪽.없음 && r.첫쪽.전체);
        expect(done.length, '하단 표가 나온 카드 1건 이상 (없으면 기간 · 데이터 확인)').to.be.greaterThan(0);
        done.forEach((r) => {
          const k = `${r.탭}·${r.카드}`;
          const a = r.첫쪽;
          expect(a.시작, `[39126] ${k} 첫 쪽 시작 1`).to.eq(1);
          expect(a.끝, `[39126] ${k} 첫 쪽 표시 끝 = min(25, 전체)`).to.eq(Math.min(25, a.전체));
          expect(a.행수, `[39126] ${k} 첫 쪽 행 수 = 하단 표시 (${a.표시})`).to.eq(a.끝 - a.시작 + 1);
          const b = r.크기10_1쪽;
          expect(b.행수, `[39126] ${k} 쪽 크기 10 · 1쪽 행 수`).to.eq(Math.min(10, a.전체));
          expect(b.표시, `[39126] ${k} 쪽 크기 10 · 1쪽 표시`).to.match(new RegExp(`^1\\s*-\\s*${Math.min(10, a.전체)}\\b`));
          if (a.전체 > 10) {
            const c = r.크기10_2쪽;
            expect(c.행수, `[39126] ${k} 쪽 크기 10 · 2쪽 행 수`).to.eq(Math.min(10, a.전체 - 10));
            expect(c.시작, `[39126] ${k} 쪽 크기 10 · 2쪽 시작 11`).to.eq(11);
          }
        });
      });
    });
  }
});  

//코드마지막


 })()
;
