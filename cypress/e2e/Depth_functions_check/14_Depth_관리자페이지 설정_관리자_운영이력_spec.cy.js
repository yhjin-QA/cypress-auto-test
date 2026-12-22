// [12-11 · Mantis 0039517] 운영 이력 엑셀(work-history, fileDownloadGroup 31)도 같은 엑셀 다운로드 태스크(23104)에서 '20260201' 변환 오류 → 4G 로그
//   → 수정 빌드 전까지 엑셀 요청 · 내부 파일 다운로드 판정을 생략하고 기록만. 수정 확인되면 false 로 바꿀 것
const SKIP_EXCEL_0039517 = false; // [12-15] 2.9.12.0 확인 위해 원복 (다시 문제 생기면 true)
const skipExcel0039517 = (key, what) => {
  cy.log(`⏭️ [0039517] ${what} 생략 — 엑셀 다운로드 태스크 결함 (디스크 가득 참 장애 재발 방지)`);
  cy.writeFile(`cypress/probe/${key}_엑셀생략.json`, { 시각: new Date().toISOString(), 단계: what, 생략_0039517: '엑셀 다운로드 태스크 미종료·로그 수 GB 기록 결함으로 수정 빌드 전까지 생략' }, { log: false });
};

// [2.9.7 현행화] 기간 입력칸 helper — 2.9.5.0부터 aria-label="기간"/라벨 '기간'이 비어 있어 달력 아이콘(event)으로 찾음
const dateInputs = () =>
  cy.get('.v-input__icon--prepend-inner i.material-icons')
    .filter(':visible')
    .filter((i, el) => el.innerText.trim() === 'event')
    .closest('.v-input');

// [2026-11-12] 운영 이력 표에서 조건에 맞는 행이 있는 쪽으로 이동
//   소명·분석 자동화가 「추가」 운영 이력(이상행위 정책 생성·가져오기 등)을 하루에도 여러 건 남겨,
//   오토유저 추가/삭제 행이 1쪽(25행) 밖으로 밀릴 수 있음 → 다음 쪽(›)으로 넘기며 찾음 (최대 maxPages 쪽)
//   넘겨 본 쪽들의 행 글자는 cypress/probe/<name>_쪽별행.json 에 남김 (못 찾으면 그 파일로 원인 확인)
const goToPageWith = (match, name, maxPages = 15) => {
  const seen = [];
  const rowText = (tr) => tr.textContent.replace(/\s+/g, ' ').trim();
  const step = (page) => {
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').then(($rows) => {
      const rows = $rows.toArray();
      seen.push({ page, rows: rows.map(rowText) });
      if (rows.some((tr) => match(Cypress.$(tr)))) {
        cy.log(`🔎 운영 이력 ${page}쪽에서 대상 행 찾음`);
        cy.writeFile(`cypress/probe/${name}_쪽별행.json`, { found: page, seen });
        return;
      }
      const $next = Cypress.$('button:visible, .v-pagination__navigation:visible')
        .filter((i, e) => /^(chevron_right|navigate_next|keyboard_arrow_right|›|>)$/.test((e.innerText || '').trim())).last();
      const disabled = !$next.length || $next.is(':disabled') || $next.hasClass('v-btn--disabled') || $next.hasClass('v-pagination__navigation--disabled');
      if (disabled || page >= maxPages) {
        const pager = Cypress.$('button:visible').toArray().map((e) => (e.innerText || '').trim()).filter(Boolean).slice(-15);
        cy.writeFile(`cypress/probe/${name}_쪽별행.json`, { found: null, nextButton: $next.length ? 'disabled' : 'not found', pager, seen }).then(() => {
          throw new Error(`운영 이력 ${page}쪽까지 넘겨 봤지만 대상 행이 없습니다 — cypress/probe/${name}_쪽별행.json 확인`);
        });
        return;
      }
      const first = rowText(rows[0]);
      cy.wrap($next).click({ force: true });
      // 표가 다음 쪽 내용으로 바뀔 때까지
      cy.get('tbody tr', { timeout: 10000 }).filter(':visible').first().should(($r) => expect(rowText($r[0]), '다음 쪽으로 바뀜').not.to.eq(first));
      cy.wait(800);
      step(page + 1);
    });
  };
  step(1);
};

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
  
  it('14_Depth_관리자페이지 설정_관리자_운영이력 자동화 시나리오', () => {



    // ==========================================
    // STEP 1: 로그인
    // ==========================================
    // 1. 사이트 방문
    cy.visit('https://10.10.54.21:18443/logcatch/login');
    cy.wait(4000); // 로딩 대기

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
     cy.wait(5000);
    
    //로그인 성공

    
    //로그인 성공

    // ==========================================
    // STEP : 일반모드 -> 관리자페이지 탭 진입 (자동 복구 로직 적용)
    // ==========================================
    cy.log('🚀 관리자(톱니바퀴) 버튼 클릭 및 렌더링 대기');

    cy.get('body').then(($body) => {
        // 1차 방어: 화면에 톱니바퀴 아이콘이 아예 렌더링되지 않았다면?
        if ($body.find('.g-IConfig:visible').length === 0) {
            cy.log('🔴 톱니바퀴 아이콘 렌더링 실패 감지! 페이지 새로고침');
            cy.reload();
            cy.wait(3000);
        }
    });

    // 톱니바퀴 클릭
    cy.get('.g-IConfig').should('be.visible').click({ force: true });
    cy.wait(2000); // 청크 로딩 대기

    cy.get('body').then(($body) => {
        // 2차 방어: 클릭은 했는데 ChunkLoadError 때문에 '설정' 메뉴가 안 나타났다면?
        if ($body.find('button.side-menu:contains("설정"):visible').length === 0) {
            cy.log('🔴 ChunkLoadError 감지! (사이드 메뉴 렌더링 실패). 새로고침 후 재시도합니다.');
            cy.reload();
            cy.wait(3000);
            cy.get('.g-IConfig').should('be.visible').click({ force: true });
            cy.wait(2000);
        }
    });

    cy.log('✅ 관리자 메뉴 렌더링 및 클릭 완벽 성공');

    // =================================================
    // STEP 14: 관리자 - 설정 - 관리자 - 계정 정보  관리규칙탭
    // ==================================================
    //설정 클릭
    cy.log('--- [설정] 메뉴 클릭 ---');
    cy.contains('button.side-menu', '설정').should('be.visible').click({ force: true });
    // 설정 > 관리자  서브메뉴 클릭 
    cy.wait(2000)
    
    cy.log('--- 서브메뉴 [관리자] 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("관리자")').filter(':visible').click({ force: true });
    cy.wait(2000); // 화면 전환 대기

    // 설정 > 관리자 > [운영 이력] 탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('운영 이력').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘확인
    dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
    // 종료날짜 달력 아이콘확인
    cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    //검색 입력문구확인 
    cy.get('input[aria-label="관리자"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label="IP"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label="검색 대상"]').filter(':visible').should('be.visible'); 
    //검색버튼 확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    //표열 문구확인
    cy.get('th').filter(':visible').contains('순번').should('be.visible');
    cy.get('th').filter(':visible').contains('발생 일시').should('be.visible');
    cy.get('th').filter(':visible').contains('발생자').should('be.visible');
    cy.get('th').filter(':visible').contains('IP').should('be.visible');
    cy.get('th').filter(':visible').contains('이벤트').should('be.visible');
    cy.get('th').filter(':visible').contains('보안 객체').should('be.visible');
    cy.get('th').filter(':visible').contains('대상').should('be.visible');
    cy.get('th').filter(':visible').contains('설명').should('be.visible');
    cy.get('th').filter(':visible').contains('결과').should('be.visible');
    cy.log('✅ 설정 - 관리자 - [운영 이력] 출력 확인 완료');

    // ===================================================
    // [2.9.10.0 !1579 · Mantis 38935 · 38736 · 38737] 운영 이력 첫 진입 쪽 표시 · 엑셀 로그인 실패 표시 · 시스템 기록 포함
    //   기록 : cypress/probe/D14OL_1579.json · 엑셀은 판정 전 기간(기본 1주) · 검색 대상 「전체」 · 관리자 비움
    // ===================================================
    {
      const XLSX = require('xlsx');
      const R = { 시각: new Date().toISOString() };
      const n1579 = () => cy.writeFile('cypress/probe/D14OL_1579.json', R, { log: false });
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      // 1) 38935 : 첫 진입 하단 「1-25 / N」 (N > 0) · 다음 쪽 이동
      cy.get('.list-pager-info', { timeout: 20000 }).filter(':visible').first().should(($i) => {
        expect(tx($i[0]), '[38935] 운영 이력 첫 진입 쪽 표시').to.match(/^1\s*-\s*\d+\s*\/\s*[1-9]\d*$/);
      }).then(($i) => {
        const m = tx($i[0]).match(/^1\s*-\s*(\d+)\s*\/\s*(\d+)$/);
        R.첫진입 = tx($i[0]);
        n1579();
        if (Number(m[2]) > Number(m[1])) {
          cy.get('.list-pager-center button').filter(':visible').last().click({ force: true });
          cy.get('.list-pager-info').filter(':visible').first().should(($j) => expect(tx($j[0]), '[38935] 다음 쪽 이동').to.match(new RegExp(`^${Number(m[1]) + 1}\\s*-`)));
          cy.then(() => { R.다음쪽 = tx(Cypress.$('.list-pager-info:visible')[0]); n1579(); });
        }
      });
      // 2) 검색 대상 「전체」 로 검색 → 화면 첫 쪽 기록
      cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
      cy.wait(500);
      cy.get('.v-menu__content:visible').contains('.v-list__tile__title', /^\s*전체\s*$/).click({ force: true });
      cy.get('body').type('{esc}');
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      cy.wait(3000);
      cy.get('body').then(($b) => {
        const head = $b.find('thead th').filter((i, e) => vis(e)).toArray().map((e) => tx(e).replace(/arrow_(upward|downward)/g, '').trim());
        const rows = $b.find('tbody tr').filter((i, e) => vis(e) && e.querySelectorAll('td').length > 3).toArray().map((r) => [...r.querySelectorAll('td')].map(tx));
        const iWho = head.indexOf('발생자');
        R.화면_머리 = head;
        R.화면_시스템행 = rows.filter((r) => !r[iWho] || /^system/i.test(r[iWho])).length;
        R.화면_행수 = rows.length;
        R.화면_전체 = Number((tx($b.find('.list-pager-info').filter((i, e) => vis(e))[0]).match(/\/\s*(\d+)/) || [])[1] || 0);
        n1579();
      });
      if (!SKIP_EXCEL_0039517) {
      // 3) 엑셀 다운로드 요청 — 바로 내려오지 않고 「내부 파일 다운로드」에서 만들어짐 (12-07 확인 : 확인 창 「내부 파일 다운로드에서 생성한 파일을 확인 및 다운로드가 가능합니다.」)
      //    → 여기서는 요청만, 파일 받기 · 판정은 스펙 끝(내부 파일 다운로드 화면)에서
      cy.get('.v-btn__content').filter(':visible').filter((i, e) => /엑셀\s*다운로드/.test(tx(e))).first().click({ force: true });
      cy.wait(1500);
      cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
        R.엑셀창 = d.length ? tx(d[0]).slice(0, 200) : null;
        R.엑셀요청시각 = Date.now();
        n1579();
        if (d.length) {
          const ok = d.find('button, .v-btn').filter((i, e) => vis(e) && /^(확인|저장|다운로드)$/.test(tx(e)))[0];
          if (ok) cy.wrap(ok).click({ force: true });
        }
      });
      cy.wait(1500);
      } else { skipExcel0039517('D14OL_엑셀요청', '운영 이력 엑셀 다운로드 요청'); } // SKIP_EXCEL_0039517
      cy.wrap(R, { log: false }).as('R1579');
    }


    // ===================================================
    // Case1 : 계정관리 관리차 추가에 대한 운영이력 조회확인
    // ===================================================

     //기능확인
    //달력표를 펼침  월/일 지정  
    dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
    // 1. 상단 제목('2026년 2월')을 클릭하여 '월 선택 모드'로 바꿉니다.
    cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
    cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤

    // 2. '4월'이라는 글자를 찾아 클릭합니다.
    cy.get('.v-date-picker-table--month').filter(':visible').contains('4월').click({ force: true });
    // 달력 1일 클릭
    cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '1일').closest('.v-btn').click({ force: true });
    //달력창 닫기
    cy.get('body').type('{esc}');

    // // 관리자 선택 
    // //검색조건에서  Administrators IP 검색----------------------------------------------------
    // // '관리자' 콤보박스(input)를 찾아 클릭하여 리스트를 엽니다.
    //  cy.get('input[aria-label="관리자"]').click({ force: true });
    //  cy.wait(500);
    //  // 화면에 나타난 리스트 메뉴 중에서 'Administrators'을 선택
    //  cy.get('.v-menu__content:visible').contains('.v-list__tile__title', 'Administrators').should('be.visible').click({ force: true });
    //  cy.wait(500);
    //  // 선택한 컨텍스트 메뉴 닫기
    //  cy.get('body').type('{esc}'); 

    //  // IP 입력하기
    //  // IP입력값  '10.10.54.5'을 타이핑합니다.
    //  cy.get('input[aria-label="IP"][type="text"]').should('be.visible').clear().type('10.10.54.5');
    //  cy.wait(500);

     //검색대상 클릭 - 변경이력 
     cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
     cy.wait(500);
     // 상태 리스트중 '변경 이력' 클릭
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '변경 이력').should('be.visible').click({ force: true });
     cy.wait(500);  
     
     //이벤트 클릭 - 추가
     cy.get('input[aria-label="이벤트"]').filter(':visible').click({ force: true });
     cy.wait(500);
     // 이벤트 리스트중 '로그인' 클릭
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '추가').should('be.visible').click({ force: true });
     cy.wait(500);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}');
     
     //보안 객체 클릭  - 관리자
     cy.get('input[aria-label="보안 객체"]').filter(':visible').click({ force: true });
     cy.wait(500);
     // 보안 객체중 '관리자' 클릭
     //cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '전체 선택').should('be.visible').click({ force: true });
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '관리자').scrollIntoView().should('be.visible').click({ force: true });
     cy.wait(500);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}'); 
     
     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });

        // ==========================================================
    // STEP: 검색 결과 테이블 검증 (오토유저 추가 이력 확인)
    // ==========================================================
    cy.log('✅ 운영 이력 검색 결과 정밀 검증 시작');

    const TARGET_TEXT = '[Manager] : 오토유저';
    const DESC_TEXT   = '[Manager] : Create';
    const EVENT_TEXT  = '추가';
    const exact = (t) => new RegExp(`^\\s*${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
    const cellText = ($el) => $el.text().replace(/\s+/g, ' ').trim();

    // 1. 검색 조건(이벤트: 추가)이 실제로 반영될 때까지 대기
    //    → 화면에 보이는 모든 행의 이벤트가 '추가'가 될 때까지 최대 15초 재시도
    cy.get('tbody tr:visible a.font-weight-bold', { timeout: 15000 }).should(($events) => {
      const texts = [...$events].map((a) => a.textContent.trim());
      expect(texts.length, '검색 결과 행 존재').to.be.greaterThan(0);
      expect(texts.every((t) => t === EVENT_TEXT), `모든 행 이벤트 = ${EVENT_TEXT} (현재: ${[...new Set(texts)].join(', ')})`).to.be.true;
    });
    cy.wait(1000); // 표 렌더링 안정화

    // [2026-11-12] 1쪽에 없으면 다음 쪽으로 넘기며 찾음 (분석·소명 자동화의 「추가」 이력 때문에 밀릴 수 있음)
    goToPageWith(($tr) => [...$tr.find('span.ellipsis')].some((s) => cellText(Cypress.$(s)) === TARGET_TEXT)
      && cellText($tr.find('a.font-weight-bold')) === EVENT_TEXT, 'D14OL_추가');

    // 2. [대상] = 오토유저 AND [이벤트] = 추가 인 행을 찾아 별칭으로 저장 (재렌더링 시 자동 재조회)
    cy.get('tbody tr', { timeout: 10000 })
      .filter(':visible')
      .filter((i, tr) => {
        const $tr = Cypress.$(tr);
        const hasTarget = [...$tr.find('span.ellipsis')].some((s) => cellText(Cypress.$(s)) === TARGET_TEXT);
        const hasEvent  = cellText($tr.find('a.font-weight-bold')) === EVENT_TEXT;
        return hasTarget && hasEvent;
      })
      .should('have.length.at.least', 1)
      .first()
      .as('autoUserRow');

    // [12-09 기록] 2.9.11.0 에서 [설명] 칸이 '[Manager] : Create' 와 달라 실패 → 실제 행의 칸별 글자 기록
    cy.get('@autoUserRow').then(($tr) => {
      cy.writeFile('cypress/probe/D14OL_추가행.json', {
        칸: [...$tr.find('td')].map((td) => (td.innerText || '').replace(/\s+/g, ' ').trim()),
        설명링크: [...$tr.find('a')].map((a) => `${a.className} | ${(a.innerText || '').trim()}`),
      }, { log: false });
    });
    // 3. 해당 행 상세 검증
    cy.get('@autoUserRow').should('be.visible').within(() => {
      // [발생자]
      // [2.9.10.0] admin 표시 이름이 인사연동 뒤 바뀜 (Mantis 0039321) → 계정 (admin) 만 확인
      cy.contains('span.ellipsis', /\(admin\)\s*$/).should('be.visible');

      // [IP] - 실행 PC에 따라 다를 수 있음
      // [12-01] 실행 PC IP 가 10.10.0.72 로 바뀌어 목록에 없음 → 삭제 행 확인과 같이 IPv4 형식만 검증
      cy.contains('span.ellipsis', /^\s*\d{1,3}(\.\d{1,3}){3}\s*$/)
        .should('be.visible');

      // [이벤트]
      cy.contains('a.font-weight-bold', exact(EVENT_TEXT)).should('be.visible');

      // [대상]
      cy.contains('span.ellipsis', exact(TARGET_TEXT)).should('be.visible');

      // [설명]
      cy.contains('a.ellipsis', exact(DESC_TEXT)).should('be.visible');

      // [결과]
      cy.contains('td', exact('성공')).should('be.visible');
    });

    cy.log('🎉 오토유저 추가에 대한 운영 이력 검색 및 검증 완벽 성공!');


    // ===================================================
    // Case2 : 계정관리 관리자 삭제에 대한 운영이력 조회확인
    // ===================================================
    // 사전조건: 기존 Case1 추가 검색에 대한 나머지조건은 유지된 상태

     // 🧹 [초기화] '이벤트' 항목의 X 버튼 클릭하여 기존 선택값 지우기
     cy.log('🧹 이벤트 항목 초기화(X 버튼 클릭)');
     cy.get('input[aria-label="이벤트"]').closest('.v-input').find('i.material-icons').contains('clear').click({ force: true });
     cy.wait(500); // 초기화 반영 대기
    
     //이벤트 클릭 - 삭제
     cy.get('input[aria-label="이벤트"]').filter(':visible').click({ force: true });
     cy.wait(500);
     // 이벤트 리스트중 '로그인' 클릭
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '삭제').should('be.visible').click({ force: true });
     cy.wait(500);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}');
     
     
     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });

    // ==========================================================
    // STEP: 검색 결과 테이블 검증 (오토유저 삭제 이력 확인)
    // ==========================================================
    cy.log('✅ 운영 이력 검색 결과 정밀 검증 시작 (삭제)');

    const DEL_TARGET_TEXT = '[Manager] : 오토유저';
    const DEL_DESC_TEXT   = '[Manager] : Delete';
    const DEL_EVENT_TEXT  = '삭제';
    const exactDel = (t) => new RegExp(`^\\s*${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
    const cellTextDel = ($el) => $el.text().replace(/\s+/g, ' ').trim();

    // 1. 검색 조건(이벤트: 삭제)이 표에 반영될 때까지 대기 (이전 '추가' 검색 결과가 남아 있는 상태에서 검증 방지)
    cy.get('tbody tr:visible a.font-weight-bold', { timeout: 15000 }).should(($events) => {
      const texts = [...$events].map((a) => a.textContent.trim());
      expect(texts.length, '검색 결과 행 존재').to.be.greaterThan(0);
      expect(texts.every((t) => t === DEL_EVENT_TEXT), `모든 행 이벤트 = ${DEL_EVENT_TEXT} (현재: ${[...new Set(texts)].join(', ')})`).to.be.true;
    });
    cy.wait(1000);

    // [2026-11-12] 1쪽에 없으면 다음 쪽으로 넘기며 찾음
    goToPageWith(($tr) => [...$tr.find('span.ellipsis')].some((s) => cellTextDel(Cypress.$(s)) === DEL_TARGET_TEXT)
      && cellTextDel($tr.find('a.font-weight-bold')) === DEL_EVENT_TEXT, 'D14OL_삭제');

    // 2. [대상] = 오토유저 AND [이벤트] = 삭제 인 가장 최근 행
    cy.get('tbody tr', { timeout: 10000 })
      .filter(':visible')
      .filter((i, tr) => {
        const $tr = Cypress.$(tr);
        const hasTarget = [...$tr.find('span.ellipsis')].some((s) => cellTextDel(Cypress.$(s)) === DEL_TARGET_TEXT);
        const hasEvent  = cellTextDel($tr.find('a.font-weight-bold')) === DEL_EVENT_TEXT;
        return hasTarget && hasEvent;
      })
      .should('have.length.at.least', 1)
      .first()
      .as('autoUserDelRow');

    // 3. 해당 행 상세 검증
    cy.get('@autoUserDelRow').should('be.visible').within(() => {
      // [발생자]
      // [2.9.10.0] admin 표시 이름이 인사연동 뒤 바뀜 (Mantis 0039321) → 계정 (admin) 만 확인
      cy.contains('span.ellipsis', /\(admin\)\s*$/).should('be.visible');

      // [IP] - 실행 PC마다 다르므로 IPv4 형식만 검증
      cy.contains('span.ellipsis', /^\s*\d{1,3}(\.\d{1,3}){3}\s*$/).should('be.visible');

      // [이벤트]
      cy.contains('a.font-weight-bold', exactDel(DEL_EVENT_TEXT)).should('be.visible');

      // [보안 객체]
      cy.contains('span.ellipsis', exactDel('관리자')).should('be.visible');

      // [대상]
      cy.contains('span.ellipsis', exactDel(DEL_TARGET_TEXT)).should('be.visible');

      // [설명]
      cy.contains('a.ellipsis', exactDel(DEL_DESC_TEXT)).should('be.visible');

      // [결과]
      cy.contains('td', exactDel('성공')).should('be.visible');
    });

    cy.log('🎉 계정관리 관리자 : 오토유저 추가&삭제에 대한 운영 이력 검색 및 검증 완벽 성공!');
    //--------------------------------------------------------------------------------------------------------------------------------
     
    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    // ===================================================
    // [!1579 · 38736 · 38737] 운영 이력 엑셀 — 관리 > 내부 파일 다운로드에서 방금 만든 파일을 받아 읽음
    // ===================================================
    if (!SKIP_EXCEL_0039517) {
    cy.get('@R1579').then((R) => {
      const XLSX = require('xlsx');
      const n1579 = () => cy.writeFile('cypress/probe/D14OL_1579.json', R, { log: false });
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      const p2 = (x) => String(x).padStart(2, '0');
      const kst = (ms) => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`; };
      const since = kst((R.엑셀요청시각 || Date.now()) - 30000); // [12-17] 120초 → 30초 : 재시도 때 앞 시도(약 75초 전)가 만든 파일까지 잡히던 것
      cy.contains('button.side-menu', '관리').click({ force: true });
      cy.wait(1000);
      cy.contains('.v-list__tile__title', '내부 파일 다운로드').click({ force: true });
      cy.wait(3000);
      cy.get('.v-btn__content').filter(':visible').contains('생성된 파일 목록 조회 / 다운로드').last().click({ force: true });
      cy.wait(2500);
      // 요청 시각 이후 시작된 · 「완료」 · 보고서가 아닌 행 (최대 2분)
      const findRow = (n = 0) => {
        cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
        cy.wait(3000);
        return cy.get('body').then(($b) => {
          const rows = $b.find('tbody tr').filter((i, e) => vis(e) && e.querySelectorAll('td').length > 3).toArray();
          // [12-17] 이번에 요청한 파일(운영 이력 중 가장 나중에 시작된 것)만 봄 — 「진행 중」이면 앞서 완료된 다른 파일을 쓰지 않고 기다림
          const startOf = (r) => (tx(r).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/) || [''])[0];
          const mine = rows.filter((r) => /work-history-/.test(tx(r)) && startOf(r) >= since).sort((x, y) => startOf(y).localeCompare(startOf(x)))[0];
          const hit = mine && /완료/.test(tx(mine)) ? mine : undefined;
          R.내부목록_앞행 = rows.slice(0, 3).map((r) => tx(r).slice(0, 160));
          if (hit || n >= 12) { R.내부파일행 = hit ? tx(hit).slice(0, 200) : null; n1579(); return cy.wrap(hit || null, { log: false }); }
          cy.wait(10000, { log: false });
          return findRow(n + 1);
        });
      };
      let BEFORE = [];
      findRow().then((h) => {
        const hit = h && h.jquery ? h[0] : h;
        if (!hit) return;
        // [12-07] 내부 파일은 생성이 끝나면 자동으로 내려받아짐 → 행의 파일 이름이 이미 다운로드 폴더에 있으면 그것을 쓰고, 없을 때만 눌러서 받음
        const fname = (tx(hit).match(/[\w.-]+\.(zip|xlsx?)/i) || [''])[0];
        R.내부파일명 = fname;
        cy.task('readDirectory', 'cypress/downloads').then((f0) => {
          if (fname && f0.includes(fname)) { BEFORE = f0.filter((x) => x !== fname); return; }
          BEFORE = f0;
          cy.wrap(hit.querySelector('a.font-weight-bold') || hit.querySelector('a') || hit).click({ force: true });
        });
        const waitX = (n = 0) => cy.task('readDirectory', 'cypress/downloads').then((fs) => {
          const nw = fs.filter((f) => !BEFORE.includes(f) && !/\.(crdownload|tmp)$/.test(f));
          if (nw.length || n >= 12) return nw;
          cy.wait(5000, { log: false });
          return waitX(n + 1);
        });
        cy.wait(3000);
        waitX().then((nw) => {
          R.엑셀파일 = nw;
          n1579();
          // [12-07] 내부 파일은 zip(work-history-*.zip) 안에 엑셀이 들어 있음 → SheetJS 의 CFB 로 zip 을 열어 안의 xlsx 를 읽음
          const x = nw.find((f) => /\.(xlsx?|zip)$/i.test(f));
          if (!x) return;
          cy.readFile(`cypress/downloads/${x}`, null).then((buf) => {
            let data = new Uint8Array(buf);
            if (/\.zip$/i.test(x)) {
              const z = XLSX.CFB.read(data, { type: 'array' });
              const ents = z.FullPaths.map((p, i) => ({ p, e: z.FileIndex[i] })).filter((o) => /\.xlsx?$/i.test(o.p) && o.e && o.e.content);
              R.zip안 = z.FullPaths.filter((q) => !q.endsWith('/'));
              n1579();
              if (!ents.length) return;
              data = ents[0].e.content;
            }
            const wb = XLSX.read(data, { type: 'array' });
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
            const hi = aoa.findIndex((r) => r.includes('발생자') && r.includes('결과'));
            const head = aoa[hi] || [];
            const rows = aoa.slice(hi + 1).filter((r) => r.some((c) => String(c).trim()));
            const c = (k) => head.indexOf(k);
            const fails = rows.filter((r) => /로그인/.test(String(r[c('이벤트')])) && !/^성공$/.test(String(r[c('결과')]).trim()));
            R.엑셀_머리 = head;
            R.엑셀_행수 = rows.length;
            R.엑셀_로그인실패수 = fails.length;
            R.엑셀_로그인실패 = fails.slice(0, 30).map((r) => ({ 일시: r[c('발생 일시')], 결과: r[c('결과')], 설명: r[c('설명')] }));
            R.엑셀_시스템행 = rows.filter((r) => !String(r[c('발생자')]).trim() || /^system/i.test(String(r[c('발생자')]))).length;
            n1579();
          });
        });
      });
      cy.then(() => {
        expect(R.내부파일행, `[1579] 내부 파일 다운로드에 운영 이력 엑셀 생성 (${since} 이후 · 완료) — 앞 행: ${(R.내부목록_앞행 || []).join(' / ')}`).to.be.a('string');
        expect((R.엑셀파일 || []).some((f) => /\.(xlsx?|zip)$/i.test(f)), `[1579] 운영 이력 엑셀 파일 내려받음 (${(R.엑셀파일 || []).join(', ') || '없음'})`).to.eq(true);
        expect(R.엑셀_행수, `[1579] 엑셀(zip 안 ${(R.zip안 || []).join(', ')}) 데이터 행`).to.be.greaterThan(0);
        // [12-07 확인] 엑셀 11,524행 = 화면 「/ 11524」 · 시스템 기록(인사 연동 등) 35행 포함 — 검색 뒤 엑셀 생성 사이에 새 이력이 생길 수 있어 +50 까지 허용
        if (R.화면_전체) expect(R.엑셀_행수, `[1579] 엑셀 행 수 = 화면 전체 건수 ${R.화면_전체} (생성 사이 증가분 50 까지 허용)`).to.be.within(R.화면_전체, R.화면_전체 + 50);
        if (R.엑셀_로그인실패수) {
          // [12-17 · 2.9.14.0] 비밀번호 오류 로그인 실패의 설명이 화면 · 엑셀 모두 영문 키 「badCredentials」 (Mantis 0039573)
          //   → 해결 전까지 이 값의 설명 판정만 건너뛰고 재현 여부는 기록. 해결되면 KNOWN_BADCRED 를 false 로 바꿔 확인
          const KNOWN_BADCRED = false; // 0039573 — [12-22 · 2.9.15.0] 해결됨(Mantis 해결 버전 2.9.15.0_261222) → 설명 판정 다시 수행
          const badCred = R.엑셀_로그인실패.filter((f) => String(f.설명).trim() === 'badCredentials');
          R.관찰_badCredentials = badCred.length ? `재현됨(결함) ${badCred.length}건 — ${badCred.map((f) => f.일시).join(', ')}` : '재현 없음(정상) 또는 해당 기록 없음';
          cy.log(`📝 [0039573] badCredentials: ${R.관찰_badCredentials}`);
          cy.writeFile('cypress/probe/D14OL_1579.json', R, { log: false });
          R.엑셀_로그인실패.forEach((f) => {
            expect(String(f.결과), '[38736] 엑셀 로그인 실패 행의 결과 = 실패 (「파일 다운로드」 아님)').to.eq('실패');
            if (KNOWN_BADCRED && String(f.설명).trim() === 'badCredentials') return;
            expect(String(f.설명), `[38736] 엑셀 로그인 실패(${f.일시}) 설명이 영문 키(passwordChange 등)가 아님`).not.to.match(/^[a-z]+[A-Z][A-Za-z]*$/);
          });
        } else cy.log('ℹ️ [38736] 기간 안 로그인 실패 없음 — 기록만');
        if (R.화면_시스템행 > 0) expect(R.엑셀_시스템행, '[38737] 화면에 있는 시스템 기록이 엑셀에도 포함').to.be.greaterThan(0);
        else cy.log(`ℹ️ [38737] 화면 첫 쪽에 시스템 기록 없음 — 기록만 (엑셀 시스템 기록 ${R.엑셀_시스템행})`);
      });
    });
    } else { skipExcel0039517('D14OL_1579', '운영 이력 엑셀(내부 파일 다운로드) 받기·판정'); } // SKIP_EXCEL_0039517

    cy.log('🎉 설정 - 관리자 - [운영 이력] 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });
   
  });
});  

//코드마지막


 })()
;
