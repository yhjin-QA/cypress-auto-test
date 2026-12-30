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
// [2026-11-16] 인사연동 자동화 전용 정책 · rank 태스크 인스턴스 조회 명령
const HR_POLICY = '[인사정보 연동기] auto_인사연동_Maria';
const RANK_LAST = `ls -d /home/logcatch/proc/rank/*/* 2>/dev/null | awk -F/ '{print $NF}' | sort -n | tail -1`;
const RANK_NEW = (before) => `d=$(ls -d /home/logcatch/proc/rank/*/* 2>/dev/null | awk -F/ '$NF+0 > ${before}' | sort -t/ -k7 -n | tail -1); `
  + `[ -n "$d" ] && echo "DIR=$d" && grep -h "Queue flush" $d/log/* 2>/dev/null | head -2; `
  + `[ -n "$d" ] && echo "LAST=$(grep -h '^20' $d/log/*.log 2>/dev/null | tail -1)"`;

// [2026-12-29] test_auto_인사연동 플랜 정리 (0039647 확인 결과 반영)
//   이 플랜이 「주기 반복」으로 남아 있으면 매일 00:00 에 운영 인사연동 플랜과 함께 실행되어 부서가 매번 새 ID 로 재생성됨
//   → 시작 전 / 검증 직후 / 중간 실패 시(afterEach) 모두 이 함수로 멈춤 + 삭제. 플랜이 없으면 그냥 통과
const HR_PLAN = 'test_auto_인사연동';
let hrPlanCreated = false; // 이번 실행에서 저장한 플랜이 아직 남아 있는지
const removeHrPlan = (when) => {
  // 「정책 목록」 표(첫 번째) 안에서만 확인 — 아래 「일정 상세」 표와 섞이지 않게
  cy.get('.v-datatable').first().then(($table) => {
    if ($table.find(`tr:contains("${HR_PLAN}")`).length === 0) {
      cy.log(`⚪ [${when}] ${HR_PLAN} 플랜 없음 → 통과`);
      return;
    }
    cy.log(`🗑️ [${when}] ${HR_PLAN} 플랜 정리`);
    cy.get('.v-datatable').first().contains('tr', HR_PLAN).then(($row) => {
      if (!$row.text().includes('활성')) return;
      // 시작 직후에는 행이 이미 체크되어 있을 수 있음 → 체크되지 않은 경우에만 클릭 (다시 누르면 선택이 풀림)
      const checked = $row.find('input[role="checkbox"]').first().attr('aria-checked') === 'true';
      if (!checked) cy.wrap($row).find('.v-input--selection-controls__ripple').click({ force: true });
      cy.wait(500);
      cy.get('.v-btn__content').filter((i, e) => /^(중지|폐기)/.test(e.innerText.trim())).first().closest('button').click({ force: true });
      cy.wait(3000);
    });
    // 삭제(휴지통) → 확인
    cy.get('.v-datatable').first().contains('tr', HR_PLAN).find('.fa-trash').click({ force: true });
    cy.wait(500);
    cy.get('.v-dialog').filter(':visible').should('contain', '삭제하시겠습니까?').find('.v-btn').contains('확인').click({ force: true });
    cy.wait(1000);
    cy.get('.v-datatable').first().within(() => {
      cy.contains('tr', HR_PLAN).should('not.exist');
    });
  });
  cy.then(() => { hrPlanCreated = false; });
};

// [2026-12-30 · 2.9.16.0] 「정책 목록」 선택칸이 새 부품(검색칸 + 체크 목록)으로 바뀜 → 항목이 .v-list__tile__title 이 아니라 [role="option"] 안의 strong
//   옛 목록과 새 목록을 모두 처리. 「작업 유형」도 같은 함수로 고름 (부품이 바뀌어도 동작하게)
const shownEl = (e) => !!(e.offsetWidth || e.offsetHeight);
const oneLine = (e) => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
const openedItems = ($b) => $b.find('.menuable__content__active').filter((i, m) => shownEl(m)).find('[role="option"], .v-list__tile__title').toArray()
  .filter(shownEl).map((el) => ({ el, name: oneLine(el.querySelector('strong') || el) }));
const pickItem = (label, name) => {
  const box = () => cy.get(`input[aria-label="${label}"]`).filter(':visible').first();
  box().click({ force: true });
  cy.wait(1000);
  cy.get('body').should(($b) => {
    const names = openedItems($b).map((o) => o.name);
    expect(names.includes(name), `「${label}」 목록에 「${name}」 있음 — 보이는 항목 : ${names.join(', ') || '(없음)'}`).to.eq(true);
  }).then(($b) => {
    cy.wrap(openedItems($b).find((o) => o.name === name).el).click({ force: true });
  });
  cy.wait(1000);
  // 고른 뒤에도 목록이 열려 있으면 닫기
  cy.get('body').then(($b) => {
    if (openedItems($b).length) { cy.get('body').type('{esc}', { force: true }); cy.wait(500); }
  });
  // [검증] 선택칸에 고른 값이 들어갔는지 (글자 또는 입력값)
  cy.get(`input[aria-label="${label}"]`).closest('.v-input').filter(':visible').first().should(($v) => {
    const shownText = `${oneLine($v[0])} ${$v.find('input').val() || ''}`;
    expect(shownText, `「${label}」 고른 값`).to.include(name);
  });
};

// 확인 창이 떠 있을 때만 「확인」 클릭
const confirmIfAsked = () => cy.get('body').then(($b) => {
  const ok = $b.find('.v-dialog').filter((i, e) => shownEl(e)).find('.v-btn').filter((i, e) => shownEl(e) && oneLine(e) === '확인');
  if (ok.length) cy.wrap(ok.first()).click({ force: true });
});

describe('로그캐치 사이트 테스트', () => {

  // [2026-12-29] 플랜 저장 뒤 검증 단계에서 실패해도 플랜이 남지 않게 정리 (정상 통과 시에는 이미 삭제되어 동작 안 함)
  afterEach(() => {
    if (!hrPlanCreated) return;
    cy.log('⚠️ 중간 실패 → test_auto_인사연동 플랜 정리');
    cy.contains('button', /^운영$/).click({ force: true });
    cy.wait(2000);
    cy.get('.v-list__tile__title').filter(':contains("실행 플랜")').filter(':visible').click({ force: true });
    cy.wait(3000);
    cy.contains('.v-btn__content', '스케줄러').click({ force: true });
    cy.wait(3000);
    removeHrPlan('중간 실패 정리');
  });
  
  it('로그캐치 배포점검목록 동작 체크', () => {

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
     cy.wait(3000);
    
    //로그인 성공


    // ==========================================
    // STEP 11: 운영 서브메뉴 
    // ==========================================
    cy.log('🚀 운영 탭 클릭');
    
    // 운영 > 실행플랜 서브메뉴 
     cy.contains('button', /^운영$/).click({ force: true });
    cy.wait(2000);
    cy.log('---운영 - 실행 플랜 서브메뉴 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("실행 플랜")').filter(':visible').click({ force: true });
    cy.wait(3000); 

    // 운영 > 실행플랜  > 스케줄러 탭을 클릭
    cy.log('--- 스케줄러 탭 클릭 ---');
    cy.contains('.v-btn__content', '스케줄러').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '정책 목록').should('exist');
    // 정책목록  추가 버튼확인
    cy.get('.v-btn__content').filter(':visible').contains('추가').should('be.visible');
    // 정책목록 입력란 확인
    cy.get('span[title="정책 유형 선택 (ALL)"]').should('be.visible');
    cy.get('input[aria-label="플랜 이름"]').filter(':visible').should('be.visible');
     // 검색 버튼 확인
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
     //체크박스
     cy.contains('label', '삭제/완료된 플랜 보기').parent().find('.v-input--selection-controls__input').should('be.visible');
     cy.get('.v-label').filter(':visible').contains('삭제/완료된 플랜 보기').should('be.visible');

    // 표 컬럼 확인
    // 헤더(th) 안에 있는 체크박스 아이콘(check_box_outline_blank) 확인
    cy.get('th').find('.v-icon:contains("check_box_outline_blank")').should('exist');
    cy.get('th').filter(':visible').contains('플랜 이름').should('be.visible');
    cy.get('th').filter(':visible').contains('정책명').should('be.visible');
    cy.get('th').filter(':visible').contains('정책 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('조건').should('be.visible');
    cy.get('th').filter(':visible').contains('작업 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('시작 시간').should('be.visible');
    cy.get('th').filter(':visible').contains('종료 시간').should('be.visible');

    cy.contains('.c-headline', '정책 플랜 일정').should('exist');
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_left').should('be.visible');
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_right').should('be.visible');
    cy.get('.material-icons').filter(':visible').contains('refresh').should('be.visible');
    cy.get('.v-btn__content').filter(':visible').contains('TODAY').should('be.visible');

    cy.contains('.c-headline', '일정 상세').should('exist');
    cy.contains('.c-headline', '일정 상세').closest('.v-card').find('th').as('detailHeader');
    //저장한 영역(@detailHeader) 안에서 컬럼명 확인
    cy.get('@detailHeader').contains('날짜').should('be.visible');
    cy.get('@detailHeader').contains('이름').should('be.visible'); 
    cy.get('@detailHeader').contains('조건').should('be.visible');
    cy.get('@detailHeader').contains('플랜 삭제 여부').should('be.visible');


    /////////////////////////////////////////
    // Case 1 정책목록 유형 인사연동 정책 
    ///////////////////////////////////////    

    //예외처리  test_auto_인사연동 삭제 --------------------------
    // [조건부 삭제] test_auto_인사연동 플랜이 있으면 멈춤 + 삭제, 없으면 패스
    removeHrPlan('시작 전');
     
     //-----------------------------------------------------------------------
     //스케줄러 정책 추가
     // '추가' 버튼 클릭
     cy.contains('.v-btn__content', '추가').click({ force: true });

    //정책 플랜 상세 화면으로 이동되는지 확인----------------------------------------------
    // 🌟 [수정된 방식] 눈에 "보이는" 요소들을 먼저 추려낸 후 텍스트를 찾습니다.
    cy.get('span.c-headline', { timeout: 10000 }).filter(':visible').contains('정책 플랜 상세').should('be.visible');

    // 즉시 검사 설정 문구 검증
    cy.get('span.c-headline', { timeout: 10000 }).filter(':visible').contains('즉시 검사 설정').should('be.visible');

     // 정책 화면 ---------------------------
     //--------------------------------------
     // 정책목록 유형 선택하기 - 인사정보 연동기
     //-------------------------------------
     // 정책목록
     // 목록을 열어 항목을 고르고 값이 들어갔는지 확인
     // [2026-11-16] 운영 중 인사연동정책(Oracle 172.16.200.16 + Maria) 대신 자동화 전용 auto_인사연동_Maria(Maria .26 만) 사용
     //   Oracle 이 로그인에 응답하지 않으면 태스크가 HikariPool 연결에서 무한 대기 → 자동화가 Oracle 상태에 묶이지 않게 분리
     pickItem('정책 목록', HR_POLICY);


     // '플랜 이름' 입력하기 
     cy.get('input[aria-label="플랜 이름"]').should('be.visible').clear({ force: true }).type('test_auto_인사연동', { force: true });
     cy.wait(1000);
     
     // 작업유형 - 주기반복
     pickItem('작업 유형', '주기 반복');

     cy.then(() => { hrPlanCreated = true; }); // 이후 실패하면 afterEach 에서 삭제
     // '저장'버튼 클릭
     cy.get('.v-btn__content').filter(':visible').contains('저장').last().click({ force: true });
     cy.wait(1000);

     //스케줄러 정책목록에 test_auto_인사연동 정책이 잘 추가되었는지 검증하는 코드 
     cy.get('tbody').contains('tr', 'test_auto_인사연동').should('be.visible');


     ///////////////////////////////////////////////////////////
     // "test_auto_인사연동" 텍스트가 포함된 행(tr)을 찾아 체크하기
     ///////////////////////////////////////////////////////////
     // 활성 확인하기 위해 targetRow1 지정 
    cy.contains('tr', 'test_auto_인사연동').as('targetRow1')
    .within(() => {
      cy.get('.v-input--selection-controls__ripple').click({ force: true });
    });
    cy.wait(1000);

    // (옵션) 체크가 실제로 체크박스에 체크가 되었는지 검증
    cy.contains('tr', 'test_auto_인사연동').find('input[role="checkbox"]').should('have.attr', 'aria-checked', 'true');

    // [2026-11-16] 시작 전 rank 태스크 마지막 인스턴스 번호 기록 → 시작 뒤 새로 생긴 인스턴스만 확인
    //   (pscheck 는 끝난 태스크를 못 보고(전용 정책은 20초 안에 끝남), 멈춘 다른 rank 태스크가 섞여 엉뚱한 로그를 읽을 수 있었음)
    cy.task('runSSH', RANK_LAST).then((out) => cy.wrap(parseInt(String(out || '0').trim(), 10) || 0).as('rankBefore'));
    // '시작'이라는 버튼이 활성화 해당버튼을 클릭합니다.
    // [2026-11-16] 「시작」 응답(POST /logcatch/task/execute)이 10~15초를 넘길 때가 있어(같은 날 2회) 요청 응답을 최대 90초 기다린 뒤 안내 확인
    cy.intercept('POST', '**/logcatch/task/execute').as('taskExec');
    cy.contains('.v-btn__content', '시작').closest('button').should('not.be.disabled').click({ force: true });
    cy.wait('@taskExec', { timeout: 90000 }).then((x) => {
      cy.log(`⏱️ task/execute 응답 ${x.response && x.response.statusCode}`);
      expect(x.response && x.response.statusCode, '시작(task/execute) 응답').to.eq(200);
    });

     // 4. 성공 알림창(Snackbar) 포착 및 텍스트 검증
    cy.get('.v-snack__content', { timeout: 20000 }).should('be.visible').and('contain', '성공'); // '성공' 문구 포함 확인

    // 5. 알림창이 사라질 때까지 대기
    cy.get('.v-snack__content').should('not.exist');
    cy.wait(2000); 

    // [최종 확인] 등록했던 이름인 @targetRow1을 사용하여 상태를 확인
    //cy.get('@targetRow1').should('contain', '활성').and('be.visible');
    // 별명 대신 직접 다시 찾아서 '활성' 상태 검증 (가장 안전한 방법)
    cy.contains('tr', 'test_auto_인사연동').should('be.visible').and('contain', '활성');
    

    // [2026-11-16] 고정 대기(8초 + 15초) 대신 : 새 인스턴스 폴더가 생기고 로그에 Queue flush 가 나올 때까지 5초 간격 최대 24회(2분) 확인
    //   DB 연결 단계(HikariPool-N Starting...)에서 멈춰 있으면 「환경 : 인사연동 원본 DB 응답 없음」으로 실패 메시지를 남김
    const FLUSH = 'Queue flush finished successfully within timeout.';
    const waitRank = (before, left) => cy.task('runSSH', RANK_NEW(before), { timeout: 30000 }).then((out) => {
      const txt = String(out || '');
      const dir = (txt.match(/^DIR=(\S+)/m) || [])[1];
      if (dir && txt.includes(FLUSH)) return cy.wrap(dir, { log: false });
      if (left <= 0) {
        const last = (txt.match(/^LAST=(.*)$/m) || [])[1] || '';
        const hint = /HikariPool-\d+ - Starting\.\.\./.test(last) ? ' — 환경 : 인사연동 원본 DB 연결에서 멈춤(응답 없음)' : '';
        throw new Error(`인사연동 태스크 2분 안에 Queue flush 없음 (인스턴스 ${dir || '생성 안 됨'}, 마지막 로그 「${last.slice(0, 160)}」)${hint}`);
      }
      cy.wait(5000);
      return waitRank(before, left - 1);
    });
    cy.get('@rankBefore').then((before) => waitRank(before, 24)).then((instDir) => {
      const dirPath = `${instDir}/log`;
      const dynamicInstId = instDir.split('/').pop();
      cy.log(`👉 새 인사연동 인스턴스 : ${instDir}`);
      cy.task('runSSH', `timeout 10 cat ${dirPath}/*`, { timeout: 30000 }).then((allLogContent) => {
        expect(String(allLogContent || '').trim(), '🚨 로그 내용이 비어있습니다.').to.not.be.empty;
        expect(allLogContent, '로그 내 기록된 경로가 실제 추출 경로와 일치하는지 확인').to.include(`LOGCATCH_TASK_LOGPATH : [${dirPath}]`);
        expect(allLogContent, '인사연동(HUMANRESOURCE) 태스크 실행 확인').to.include('LOGCATCH_TASK_NAME : [HUMANRESOURCE]');
        expect(allLogContent, `로그 내 INSTID가 경로상의 ID(${dynamicInstId})와 일치하는지 확인`).to.include(`LOGCATCH_TASK_INSTID : [${dynamicInstId}]`);
        expect(allLogContent, '큐플러시 정상 종료 확인').to.include(FLUSH);
        cy.log('🎉 [HUMANRESOURCE] rank 스케줄러 기동 및 Queue flush 정상 완료까지 검증완료');
      });
    });

    // [2026-12-29] 검증이 끝난 test_auto_인사연동 은 바로 삭제 (남겨 두면 매일 00:00 에 실행됨)
    //   test_auto_무결성검사 는 「즉시 검사」 라 한 번만 실행됨 → 결과를 볼 수 있게 남겨 두고 다음 수행 때 삭제
    removeHrPlan('검증 완료');
//--------------------------------------------------------------------------------------------------------------
cy.wait(3000);




    /////////////////////////////////////////
    // Case 2 정책목록 유형 무결성 검사정책
    ///////////////////////////////////////    
     
    //예외처리  test_auto_무결성검사 삭제 --------------------------
    // 1. [조건부 삭제] test_auto_무결성검사 정책이 있으면 삭제, 없으면 패스
    //'정책 목록' 영역 안에서만 검사합니다.
    cy.get('.v-datatable').first().then(($table) => {
    // 정책 목록 테이블 내부에 해당 텍스트가 있는지 확인
    const hasPolicy = $table.find('tr:contains("test_auto_무결성검사")').length > 0;

    if (hasPolicy) {
      cy.log('🗑️ 기존 정책이 발견되었습니다. 삭제를 진행합니다.');

      // ✅ 활성 상태면 먼저 중지
    cy.contains('tr', 'test_auto_무결성검사').then(($row) => {
      const isActive = Cypress.$($row).text().includes('활성');
      if (isActive) {
        cy.log('⏹️ 활성 상태 감지 → 중지 후 삭제');
        cy.wrap($row).find('.v-input--selection-controls__ripple').click({ force: true });
        cy.wait(500);
        cy.get('.v-btn__content').filter((i, e) => /^(중지|폐기)/.test(e.innerText.trim())).first().closest('button').click({ force: true });
        cy.get('.v-snack__content', { timeout: 10000 }).should('be.visible');
        cy.get('.v-snack__content', { timeout: 15000 }).should('not.exist');
        cy.wait(1000);
      }
    });
    
      // 삭제 버튼(휴지통) 클릭
      cy.contains('tr', 'test_auto_무결성검사').find('.fa-trash').click({ force: true });
      cy.wait(1000);

      // 💡 [수정 포인트 1] 팝업이 완전히 렌더링될 때까지 애니메이션 안정화 대기
      cy.get('.v-dialog').filter(':visible').should('be.visible').and('contain', '삭제하시겠습니까?');
      cy.wait(500); // 애니메이션이 끝날 때까지 0.5초만 숨고르기
    
      // 2. 삭제 확인 팝업에서 '확인' 클릭 (강제 클릭 대신 일반 클릭으로 정상 작동 확인)
      cy.get('.v-dialog').filter(':visible').find('.v-btn').contains('확인').click();
      cy.wait(2000);
      // 팝업창 글자가 화면에서 '안 보이게' 숨겨졌는지 확인합니다.
      cy.contains('삭제하시겠습니까?').should('not.be.visible');
      cy.wait(2000);

      // 추가한 정책 삭제 검증코드 
      // 2. 추가한 정책 삭제 검증코드 (상단 테이블 영역으로 한정)
      cy.get('.v-datatable').first().within(() => {
      // 이제 이 안에서는 하단 '일정 상세' 테이블이 간섭하지 못합니다.
       cy.contains('tr', 'test_auto_무결성검사').should('not.exist');
      });
    
    } else {
      // 정책이 없으면 에러 없이 이 구문을 타고 자연스럽게 통과합니다.
      cy.log('⚪ 기존 정책이 없습니다. 삭제 단계를 패스합니다.');
     }
     });

     //-----------------------------------------------------------------------
     //스케줄러 정책 추가
     // '추가' 버튼 클릭
     cy.contains('.v-btn__content', '추가').click({ force: true });

    //정책 플랜 상세 화면으로 이동되는지 확인----------------------------------------------
    // 🌟 [수정된 방식] 눈에 "보이는" 요소들을 먼저 추려낸 후 텍스트를 찾습니다.
    cy.get('span.c-headline', { timeout: 10000 }).filter(':visible').contains('정책 플랜 상세').should('be.visible');

    // 즉시 검사 설정 문구 검증
    cy.get('span.c-headline', { timeout: 10000 }).filter(':visible').contains('즉시 검사 설정').should('be.visible');

     // 정책 화면 ---------------------------
     //--------------------------------------
     // 정책목록 유형 선택하기 - 무결성 검사사정책
     //-------------------------------------
     // 정책목록
     // 목록을 열어 항목을 고르고 값이 들어갔는지 확인
     pickItem('정책 목록', '[접속이력 무결성 검사] 무결성 검사 정책');


     // '플랜 이름' 입력하기 
     cy.get('input[aria-label="플랜 이름"]').should('be.visible').clear({ force: true }).type('test_auto_무결성검사', { force: true });
     cy.wait(1000);
     
     // 작업유형 - 즉시 검사 (화면 기본값)
     // [2026-12-30] 「주기 반복」 → 「즉시 검사」 (사용자 의견) : 「시작」 으로 한 번만 실행, 매일 00:00 에 반복 실행되지 않음
     //   07_2_Depth_보관_접속기록무결성_점검확인 은 운영 플랜 「무결성 검사 정책」(주기 반복 · 매일 02:00) 으로 확인하므로 영향 없음
     cy.get('input[aria-label="작업 유형"]').closest('.v-input').filter(':visible').first().then(($v) => {
       if (!`${oneLine($v[0])} ${$v.find('input').val() || ''}`.includes('즉시 검사')) pickItem('작업 유형', '즉시 검사');
     });
     cy.get('input[aria-label="작업 유형"]').closest('.v-input').filter(':visible').first().should(($v) => {
       expect(`${oneLine($v[0])} ${$v.find('input').val() || ''}`, '「작업 유형」 값').to.include('즉시 검사');
     });

     // '저장'버튼 클릭
     cy.get('.v-btn__content').filter(':visible').contains('저장').last().click({ force: true });
     cy.wait(1000);
     confirmIfAsked();

      //스케줄러 정책목록에 test_auto_무결성검사 정책이 잘 추가되었는지 검증하는 코드 
     cy.get('tbody').contains('tr', 'test_auto_무결성검사').should('be.visible').and('contain', '즉시 검사');


     ///////////////////////////////////////////////////////////
     // "test_auto_무결성검사" 텍스트가 포함된 행(tr)을 찾아 체크하기
     ///////////////////////////////////////////////////////////
     // 활성 확인하기 위해 targetRow2 지정 
    cy.contains('tr', 'test_auto_무결성검사').as('targetRow2')
    .within(() => {
      cy.get('.v-input--selection-controls__ripple').click({ force: true });
    });
    cy.wait(1000);

    // (옵션) 체크가 실제로 체크박스에 체크가 되었는지 검증
    cy.contains('tr', 'test_auto_무결성검사').find('input[role="checkbox"]').should('have.attr', 'aria-checked', 'true');

    // '시작'이라는 버튼이 활성화 해당버튼을 클릭합니다.
    // [2026-11-16] 「시작」 응답(POST /logcatch/task/execute)이 10~15초를 넘길 때가 있어(같은 날 2회) 요청 응답을 최대 90초 기다린 뒤 안내 확인
    cy.intercept('POST', '**/logcatch/task/execute').as('taskExec');
    cy.contains('.v-btn__content', '시작').closest('button').should('not.be.disabled').click({ force: true });
    cy.wait(1000);
    confirmIfAsked();
    cy.wait('@taskExec', { timeout: 90000 }).then((x) => {
      cy.log(`⏱️ task/execute 응답 ${x.response && x.response.statusCode}`);
      expect(x.response && x.response.statusCode, '시작(task/execute) 응답').to.eq(200);
    });

    // 4. 성공 알림창(Snackbar) 포착 및 텍스트 검증
    cy.get('.v-snack__content', { timeout: 20000 }).should('be.visible').and('contain', '성공'); // '성공' 문구 포함 확인

    // 5. 알림창이 사라질 때까지 대기
    cy.get('.v-snack__content', { timeout: 15000 }).should('not.exist');

    // [최종 확인] 등록했던 이름인 @targetRow2을 사용하여 상태를 확인
    //cy.get('@targetRow2').should('contain', '활성').and('be.visible');
    // 별명 대신 직접 다시 찾아서 '활성' 상태 검증 (가장 안전한 방법)
    // 「즉시 검사」 는 빨리 끝나면 「활성」 이 이미 사라지고 시작 · 종료 시간이 찍혀 있을 수 있음 → 둘 다 허용
    cy.contains('tr', 'test_auto_무결성검사').should('be.visible').should(($r) => {
      const row = oneLine($r[0]);
      const ended = (row.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) || []).length >= 2;
      expect(/활성/.test(row.replace(/비활성/g, '')) || ended, `시작 뒤 「활성」 또는 종료 시간 있음 — ${row.slice(0, 200)}`).to.eq(true);
    });
    

    // 2. 스케줄러가 백그라운드에서 실행되고 로그 파일을 생성할 때까지 충분히 대기 
    cy.log('⏳ 무결성 검사 정책 스케줄러 동작 및 로그 기록 대기 중...');
    cy.wait(8000); // 💡 서버 성능이나 스케줄러 동작 시간에 따라 5~10초 사이로 조절하세요.


    /////////////////////////////////////////////////
    // Antiforgery 스케줄러 로그파일 검증 로직 
    /////////////////////////////////////////////////
    // 1. pscheck를 통해 antiforgery 프로세스 정보 가져오기
    cy.task('runSSH', `pscheck | grep -w "antiforgery"`).then((pscheckOutput) => {
    expect(pscheckOutput.trim(), '✅ pscheck 결과가 비어있지 않아야 함').to.not.be.empty;
    
    cy.log(`🖥️ [antiforgery pscheck 결과]:\n${pscheckOutput}`);

    // 2. 경로 및 동적 ID 추출
    const logPath = pscheckOutput.trim().split(/\s+/).pop(); // 파일 풀 경로
    const dirPath = logPath.substring(0, logPath.lastIndexOf('/')); // 로그 폴더 경로
    
    const pathParts = logPath.split('/');
    // 경로 예: /home/logcatch/proc/antiforgery/202604/12619/log/task_iid_12619.std
    // 뒤에서 3번째 요소가 인스턴스 ID (12619)
    const dynamicInstId = pathParts[pathParts.length - 3];

    cy.log('===================================================');
    cy.log(`👉 동적 추출된 로그 폴더: ${dirPath}`);
    cy.log(`🔍 검증에 사용할 동적 ID: ${dynamicInstId}`);
    cy.log('===================================================');

    expect(logPath, '🚨 로그 경로 추출 포함여부 확인 ').to.include('/proc/antiforgery/');
    expect(dirPath, '🚨 유효한 로그 디렉터리 경로여야 함').to.match(/^\/.+\/.+/);


    // 3. 작업 완료를 위한 대기 (프로세스 기동 및 초기 로그 기록 시간)
    cy.log('⏳ Antiforgery 작업 완료 대기 중 (15초)...');
    cy.wait(15000); 

    // 4. 폴더 내 모든 로그 통합 읽기 (* 사용)
    cy.task('runSSH', `timeout 10 cat ${dirPath}/*`, { timeout: 30000 }).then((allLogContent) => {
        cy.log(`📄 [Antiforgery 로그 통합 내용 읽기 완료]`);

        // 5. 정밀 검증 시작
        expect(allLogContent.trim(), '🚨 로그 내용이 비어있습니다.').to.not.be.empty;
        // A. 실제 추출한 경로가 로그에 기록되어 있는지 확인
        expect(allLogContent, '로그 내 기록된 경로가 실제 추출 경로와 일치하는지 확인').to.include(`LOGCATCH_TASK_LOGPATH : [${dirPath}]`);
        // B. 태스크 명이 ANTIFORGERY인지 확인 (서비스명에 따라 대문자 확인 필요)
        expect(allLogContent, '무결성검사(ANTIFORGERY) 태스크 실행 확인').to.include('LOGCATCH_TASK_NAME : [ANTIFORGERY]');
        // C. 추출한 동적 ID가 로그에 기록된 ID와 일치하는지 확인
        expect(allLogContent, `로그 내 INSTID가 경로상의 ID(${dynamicInstId})와 일치하는지 확인`).to.include(`LOGCATCH_TASK_INSTID : [${dynamicInstId}]`);
        // D. Antiforgery 특유의 성공 문구 확인 (비즈니스 로직 종료 메시지)
        // 성공 문구는 시스템마다 다를 수 있으니 실제 로그에 찍히는 문구로 조정하세요.
        expect(allLogContent, 'Antiforgery 정상 종료 확인').to.include('Queue flush finished successfully within timeout.');

        cy.log(`🎉 [ANTIFORGERY] 스케줄러 기동 및 검증이 완벽히 완료되었습니다!`);
    });
});


//------------------------------------------------------------------------ 

    cy.log('✅ 운영 - 실행플랜 - [스케줄러] 출력 확인 완료 ');

    
    // /////////////////////////////////////////////////
    // // 로그폴더 소유자 : logcatch인지 점검 
    // /////////////////////////////////////////////////
    // cy.exec(`stat -c "%U" ${logPath}*.log`).then((result) => {
    //   // 2. 실행 결과(stdout)를 줄바꿈으로 나누어 배열로 만듭니다.
    //   const owners = result.stdout.split('\n');

    //   // 3. 모든 파일의 소유자가 'logcatch'와 일치하는지 검증합니다.
    //   owners.forEach((owner) => {
    //     expect(owner.trim()).to.equal(expectedOwner);
    //   });
      
    //   cy.log('모든 로그 파일의 소유권이 정상입니다.');
    // });

 


   
    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 운영 - 실행플랜 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
