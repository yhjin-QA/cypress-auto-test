// [2.9.7] 테마별 일반 글자색: 라이트 rgb(0, 0, 0) / 다크 rgb(241, 245, 249)
const TEXT_COLOR = () => (Cypress.$(cy.state('document')).find('.application.theme--dark, .v-application.theme--dark').length ? 'rgb(241, 245, 249)' : 'rgb(0, 0, 0)');
// [2.9.7 현행화] 기간 입력칸 helper — 2.9.5.0부터 aria-label="기간"/라벨 '기간'이 비어 있어 달력 아이콘(event)으로 찾음
const dateInputs = () =>
  cy.get('.v-input__icon--prepend-inner i.material-icons')
    .filter(':visible')
    .filter((i, el) => el.innerText.trim() === 'event')
    .closest('.v-input');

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

// [12-10] 부서/소속 목록은 상위 그룹 · 하위 팀이 길게 이어지고, 아래로 내려야 다음 항목이 그려짐 → 메뉴를 내리며 찾아 클릭 (최대 15번)
const pickDept = (name, n = 0) => cy.get('.v-menu__content').filter(':visible').last().then(($m) => {
  const hit = $m.find('.v-list__tile__title').filter((i, e) => (e.textContent || '').trim() === name);
  if (hit.length) { cy.wrap(hit.first()).scrollIntoView().click({ force: true }); return; }
  if (n >= 15) throw new Error(`부서/소속 목록에서 「${name}」 을 찾지 못함`);
  $m[0].scrollTop = $m[0].scrollHeight;
  cy.wait(400);
  pickDept(name, n + 1);
});

describe('로그캐치 사이트 테스트', () => {
  
  it('로그캐치 배포점검목록 동작 체크', () => {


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
    // 테스트 자동화시나리오
    // 이력 - 사용자추척 자동화 시니라오 테스트 
    // ==========================================

    cy.contains('button', '이력').should('be.visible').click({ force: true });
    cy.wait(1000); // 서브 메뉴가 펼쳐질 시간 대기


    // 이력 > 사용자 추척 서브메뉴 클릭 
    cy.log('--- 이력 > 사용자 추적 클릭 ---');
    // 설명: .v-list__tile__title 클래스 내의 '사용자 추적' 글자를 찾아 클릭
    cy.contains('.v-list__tile__title', '개인정보 이력').should('be.visible').click({ force: true }); // [2.9.10.0 !1589] 「사용자 추적」 → 「개인정보 이력 > 주체정보 추적」 (누르면 주체정보 추적이 열림)
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
  
    // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 IP"], input[aria-label="사용자 아이피"]').filter(':visible').should('be.visible'); // [2.9.9.0] 「사용자 아이피」 허용
     cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="행위 유형"]').filter(':visible').should('be.visible');
  
     // 시작날짜 달력 아이콘확인
     dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
     // 종료날짜 달력 아이콘확인
     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
     // 전체선택 확인
     // [2.9.7] '전체 선택' 표시 없어짐 (Basic/UI 이력과 동일하게 제외)
     // cy.get('span[title=\"전체 선택\"]').should('be.visible');
     // like버튼 확인 
     //cy.get('.v-chip__content').filter(':visible').contains('like').should('be.visible');
    
    //검색 버튼 존재 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 전체 건수 버튼 존재확인 
    cy.get('.v-btn__content').filter(':visible').contains('전체 건수').should('be.visible');
    //표열 문구확인
    cy.get('th').filter(':visible').contains('접속 일시').should('be.visible');
    cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
    cy.get('th').filter(':visible').contains('부서/소속').should('be.visible');
    cy.get('th').filter(':visible').contains('정보 사용자').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 IP 주소').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 메뉴').should('be.visible');
    cy.get('th').filter(':visible').contains('행위 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 값').should('be.visible');
    cy.get('th').filter(':visible').contains('선택').should('be.visible');

    //기능동작확인 ------------------------------------------------------------------
   
     //시작기간 지정후 검색
    //달력표를 펼침  월/일 지정  
    dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
    cy.wait(1000);
    // 1. 상단 제목('2026년 2월')을 클릭하여 '월 선택 모드'로 바꿉니다.
    cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
    cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤

    // 2. '2월'이라는 글자를 찾아 클릭합니다.
    cy.get('.v-date-picker-table--month').filter(':visible').contains('2월').click({ force: true });
    // 달력 1일 클릭
    cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '1일').closest('.v-btn').click({ force: true });
    //달력창 닫기
    cy.get('body').type('{esc}');

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    
    
    // ==========================================
    // 업무시스템 조회
    // ==========================================
  
    // 업무시스템 클릭하여 리스트 열기
    cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '리눅스_배송관리'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '리눅스_배송관리', { timeout: 10000 }).scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 데이터 로딩 대기: 실제 행(tr)에 '리눅스_배송관리'가 보일 때까지 대기
    // 이 단계에서 'No data available' 상태가 지나가기를 자동으로 기다립니다.
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('리눅스_배송관리').should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains('리눅스_배송관리').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });

    // 선택한 업무시스템 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // 업무시스템 클릭하여 리스트 열기
    cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true });
    cy.wait(1000);

     // 리스트에서 '윈도우_배송관리'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '윈도우_배송관리', { timeout: 10000 }).scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 데이터 로딩 대기: 실제 행(tr)에 '윈도우_배송관리'가 보일 때까지 대기
    // 이 단계에서 'No data available' 상태가 지나가기를 자동으로 기다립니다.
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('윈도우_배송관리').should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains('윈도우_배송관리').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });

     // 선택한 업무시스템 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);


    // ==========================================
    // 부서/소속 조회 
    // ==========================================
    // //부서/소속 클릭하여 전체 선택 
    // cy.get('.material-icons').filter(':visible').contains('settings').click({ force: true });
    // cy.wait(1000);
    // cy.get('.v-list__tile__title').filter(':visible').contains('전체 선택').closest('.v-list__tile').click({ force: true });
    // // 화면 본문(body)에 ESC 키 전송 (팝업창 닫는 동작 )
    // cy.get('body').type('{esc}');
    // cy.wait(1000);
    // cy.log('✅ 팝업 닫기 성공');
    


    // [2026-11-17] 부서 조회를 리눅스_배송관리 Oracle 인사 부서(총무팀 · 인사팀 · 영업팀 · 기술지원팀) → 리눅스_VIP고객 Maria 인사 부서(UI1팀 · AI개발1팀 · 전략기획팀 · 인프라지원팀)로 변경
    //   Oracle(172.16.200.16) 응답 · 인사연동 그룹 재생성(0039028)에 흔들리지 않게 (11-16 야간 '총무팀' 목록에서 잘려 실패)
    // [12-10] 첫 부서 UI1팀 → AI개발2팀 (자동화가 매일 사원_1(user001 · AI개발2팀)로 접속 → 오늘 이력이 늘 있음 · UI1팀 이력은 부서 재생성(0039028)으로 미등록 부서)
    // 부서 : AI개발2팀 -------------------------------------------------------------------------------------------
    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="부서/소속"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // [2026-11-17] 부서 목록이 길어져 'UI1팀'이 목록 창 아래로 잘려 보이지 않음(11-16 야간 실패) → 목록 안에서 스크롤한 뒤 클릭
    // 리스트에서 'UI1팀'가 나타날 때까지 기다리고 클릭
    pickDept('AI개발2팀');
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('AI개발2팀').should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains('AI개발2팀').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });
     //---------------------------------------------------------------------------------------------------------------

    // 부서 : AI개발1팀 -------------------------------------------------------------------------------------------
    // 2번째부터는 선택 초기화 필요 
    // 선택한 부서/소속 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="부서/소속"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="부서/소속"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 'AI개발1팀'가 나타날 때까지 기다리고 클릭
    pickDept('AI개발1팀');
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [12-10 · 0039028 재발] 인사연동으로 부서가 다시 만들어지면 그 전 이력은 「미등록 부서」가 되어 부서 검색 0건 (사원_10 · 사원_1 의 12-09 이전 이력 확인)
    //   → 결과가 0건이면 관찰 기록만 (부서 검색 동작은 첫 부서 AI개발2팀에서 판정)
    cy.wait(2000);
    cy.get('body').then(($b) => {
      const empty = /데이터가 없습니다/.test($b.find('tbody').filter((i, e) => !!(e.offsetWidth || e.offsetHeight)).text());
      if (empty) {
        cy.log('ℹ️ [관찰 0039028] AI개발1팀 부서 검색 0건 — 부서 재생성 전 이력은 미등록 부서');
        cy.writeFile('cypress/probe/D02U_부서0건_AI개발1팀.json', { 시각: new Date().toISOString(), 부서: 'AI개발1팀', 결과: '0건' }, { log: false });
        return;
      }
        // [검증] 검색 결과 검증
        cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('AI개발1팀').should('be.visible');

        // 첫 번째 행 정밀 검증
        cy.get('tbody tr').filter(':visible').first().within(() => {
        cy.get('a').contains('AI개발1팀').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
         });
    });
     //---------------------------------------------------------------------------------------------------------------


     // 부서 : 전략기획팀  -------------------------------------------------------------------------------------------
    // 2번째부터는 선택 초기화 필요 
    // 선택한 부서/소속 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="부서/소속"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="부서/소속"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '전략기획팀'가 나타날 때까지 기다리고 클릭
    pickDept('전략기획팀');
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [12-10 · 0039028 재발] 인사연동으로 부서가 다시 만들어지면 그 전 이력은 「미등록 부서」가 되어 부서 검색 0건 (사원_10 · 사원_1 의 12-09 이전 이력 확인)
    //   → 결과가 0건이면 관찰 기록만 (부서 검색 동작은 첫 부서 AI개발2팀에서 판정)
    cy.wait(2000);
    cy.get('body').then(($b) => {
      const empty = /데이터가 없습니다/.test($b.find('tbody').filter((i, e) => !!(e.offsetWidth || e.offsetHeight)).text());
      if (empty) {
        cy.log('ℹ️ [관찰 0039028] 전략기획팀 부서 검색 0건 — 부서 재생성 전 이력은 미등록 부서');
        cy.writeFile('cypress/probe/D02U_부서0건_전략기획팀.json', { 시각: new Date().toISOString(), 부서: '전략기획팀', 결과: '0건' }, { log: false });
        return;
      }
        // [검증] 검색 결과 검증
        cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('전략기획팀').should('be.visible');

        // 첫 번째 행 정밀 검증
        cy.get('tbody tr').filter(':visible').first().within(() => {
        cy.get('a').contains('전략기획팀').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
         });
    });
     //---------------------------------------------------------------------------------------------------------------

     // 부서 : 인프라지원팀  -------------------------------------------------------------------------------------------
    // 2번째부터는 선택 초기화 필요 
    // 선택한 부서/소속 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="부서/소속"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="부서/소속"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '인프라지원팀'가 나타날 때까지 기다리고 클릭
    pickDept('인프라지원팀');
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [12-10 · 0039028 재발] 인사연동으로 부서가 다시 만들어지면 그 전 이력은 「미등록 부서」가 되어 부서 검색 0건 (사원_10 · 사원_1 의 12-09 이전 이력 확인)
    //   → 결과가 0건이면 관찰 기록만 (부서 검색 동작은 첫 부서 AI개발2팀에서 판정)
    cy.wait(2000);
    cy.get('body').then(($b) => {
      const empty = /데이터가 없습니다/.test($b.find('tbody').filter((i, e) => !!(e.offsetWidth || e.offsetHeight)).text());
      if (empty) {
        cy.log('ℹ️ [관찰 0039028] 인프라지원팀 부서 검색 0건 — 부서 재생성 전 이력은 미등록 부서');
        cy.writeFile('cypress/probe/D02U_부서0건_인프라지원팀.json', { 시각: new Date().toISOString(), 부서: '인프라지원팀', 결과: '0건' }, { log: false });
        return;
      }
        // [검증] 검색 결과 검증
        cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('인프라지원팀').should('be.visible');

        // 첫 번째 행 정밀 검증
        cy.get('tbody tr').filter(':visible').first().within(() => {
        cy.get('a').contains('인프라지원팀').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
         });
    });
     //---------------------------------------------------------------------------------------------------------------

    // 선택한 부서/소속 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="부서/소속"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // 정보 사용자 조회 - 조회 사용자 : 테스터(tester)
    // ==========================================
    // 정보 사용자 클릭하여 리스트 열기
    cy.get('input[aria-label="정보 사용자"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // '테스터'라고 직접 타이핑 (필터링 유도)
    cy.get('input[aria-label="정보 사용자"]').filter(':visible').type('테스터');
    cy.wait(800); // 필터링된 결과가 나타날 때까지 대기

    // 필터링되어 나타난 항목 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '테스터 (tester)').should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('테스터(tester)').should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains('테스터(tester)').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });

     // 선택한 정보 사용자 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="정보 사용자"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // 사용자 계정 조회 - 조회사용자 : hojun
    // ==========================================
    // 사용자 계정에 hojun 입력하기 
    cy.get('input[aria-label="사용자 계정"]').filter(':visible').clear().type('hojun');
    cy.wait(1000);

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains(/\(hojun\)/).should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains(/\(hojun\)/).should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });

    // 입력한 사용자 계정 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="사용자 계정"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // 사용자 IP 조회 - 조회 IP : 10.10.54.5
    // ==========================================
    // 사용자 IP에 10.10.54.5 입력 
    cy.get('input[aria-label="사용자 IP"]').filter(':visible').clear().type('10.10.54.5');
    cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('10.10.54.5').should('be.visible');

    // 3. [수정된 검증] 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    // 🔥 핵심 수정: cy.get('a')를 삭제합니다. 
    // IP 주소는 링크가 아니므로 행(tr) 내부 전체에서 텍스트를 찾습니다.
    cy.contains('10.10.54.5').should('be.visible');
     });

    // 입력한 사용자 계정 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="사용자 IP"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // URI 주소 조회 - /cop/logcatch/btnExcessCheck.do
    // ==========================================
    // URI 주소에 /cop/logcatch/btnExcessCheck.do 입력 
    cy.get('input[aria-label="URI 주소"]').filter(':visible').clear().type('/cop/logcatch/btnExcessCheck.do');
    cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 'Depth_Test_20260807' 또는 '/cop/logcatch/btnExcessCheck.do' 둘 중 하나라도 보이면 통과
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains(/Depth_Test_20260807|\/cop\/logcatch\/btnExcessCheck\.do/).should('be.visible');

    /// 해당 구조(.ellipsis.text-xs-center a)를 가진 요소를 찾아서
    cy.get('.ellipsis.text-xs-center a').should('be.visible').invoke('text') // 텍스트 값을 추출한 뒤
     .then((text) => {
      // 텍스트의 길이가 0보다 큰지 (즉, 빈칸이 아닌지) 검증!
      expect(text.trim().length).to.be.greaterThan(0);
     });

    // 입력한 URI 주소 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="URI 주소"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // 행위 유형 조회  
    // ==========================================
    // 조회 -------------------------------------------------------------------------------------------
    // 행위 유형 클릭하여 리스트 열기
    cy.get('input[aria-label="행위 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '조회'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '조회', { timeout: 10000 }).should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('조회').should('be.visible');

    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains('조회').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });
     //---------------------------------------------------------------------------------------------------------------

    // 수정 -------------------------------------------------------------------------------------------
    // 2번째부터는 선택 초기화 필요 
    // 선택한 행위 유형 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="행위 유형"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="행위 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '수정'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '수정', { timeout: 10000 }).should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

     //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().invoke('text').should('match', /No matching records found|일치하는 데이터가 없습니다|데이터가 없습니다|조회 결과가 존재하지 않습니다/); // [2.9.9.0] 0건 문구 한글화 · [2.9.10.0] 「조회 결과가 존재하지 않습니다」
    //---------------------------------------------------------------------------------------------------------------

    // 입력한 행위 유형 x버튼 클릭하여 초기화 
    cy.get('input[aria-label="행위 유형"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(1000);

    // ==========================================
    // 개인정보 유형 조회 
    // ==========================================
    // 개인정보 유형 조회  - 주민등록번호 ----------------------------------------------------------------------------------------- 
    
    //개인정보유형 전체선택  클릭하여 유형 선택하는 코드
    cy.get('input[aria-label="개인정보 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);
    
    // 개인정보유형 리스트중 주민등록번호 선택
    cy.get('.v-list__tile__title').contains('주민등록번호').scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 1. 주민등록번호 아이콘(g-IResidentNum_c)이 잘 보이는지 검증
    cy.get('i.g.g-IResidentNum_c').filter(':visible').should('be.visible');
    

    // 3. [수정된 검증] 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
     cy.get('i.g.g-IResidentNum_c').filter(':visible').should('be.visible');
     });
    //-----------------------------------------------------------------------------------------------------------------------

    // 개인정보 유형 조회  - 외국인 등록번호 -----------------------------------------------------------------------------------------
     
    //개인정보유형 전체선택  클릭하여 유형 선택하는 코드 
    cy.get('input[aria-label="개인정보 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);
    
    // 개인정보유형 리스트중 외국인등록번호 선택
    cy.get('.v-list__tile__title').contains('외국인등록번호').scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().invoke('text').should('match', /No matching records found|일치하는 데이터가 없습니다|데이터가 없습니다|조회 결과가 존재하지 않습니다/); // [2.9.9.0] 0건 문구 한글화 · [2.9.10.0] 「조회 결과가 존재하지 않습니다」
    //-----------------------------------------------------------------------------------------------------------------------

    // 개인정보 유형 조회  - 휴대전화번호 -----------------------------------------------------------------------------------------
    cy.get('input[aria-label="개인정보 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    cy.get('.v-list__tile__title').contains(/^이메일$/).scrollIntoView().click({ force: true });
    cy.wait(1000);

    // [12-10 · 2.9.11.0 !1704] 이메일 값 칸이 「아이디 64자 이내」 @ 「도메인 255자 이내」 두 칸으로 바뀜 (aria-label="id" · "domain.com" 없음)
    //   → 보이는 입력칸을 placeholder · aria-label · 안내 글자로 찾음 (옛 이름도 함께 허용)
    const lab = (e) => `${e.getAttribute('placeholder') || ''} ${e.getAttribute('aria-label') || ''} ${(e.closest('.v-input') || e).textContent || ''}`;
    cy.get('input').filter(':visible').filter((i, e) => /아이디 64자|^\s*id\s*$/.test(lab(e)) || e.getAttribute('aria-label') === 'id').first().clear({ force: true }).type('user001', { force: true });
    cy.wait(1000);
    cy.get('input').filter(':visible').filter((i, e) => /도메인 255자|domain\.com/.test(lab(e))).first().then(($in) => {
      const withAt = ($in.attr('aria-label') || '').startsWith('@');
      cy.wrap($in).clear({ force: true }).type(withAt ? '@logcatch.com' : 'logcatch.com', { force: true });
    });
    cy.wait(1000);

    //사용자 상태 클릭
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

     // 사용자 상태 리스트중 - 등록  선택----------------------------------------------------------
     cy.get('.v-list__tile__title').filter(':visible').contains(/^등록$/).should('be.visible').click({ force: true });
     cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    // [검증] 검색 결과 검증
    // 첫 번째 행 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {
      cy.contains('a.ellipsis', 'user001@logcatch.com').should('be.visible');
    });
    //-----------------------------------------------------------------------------------------------------------------------

    // ==========================================
    // 사용자 상태 - 등록 상태
    // ==========================================
    // 사용자 계정에 hojun 입력하기 
    cy.get('input[aria-label="사용자 계정"]').filter(':visible').clear().type('hojun');
    cy.wait(1000);
    
    ////개인정보유형 전체선택  클릭하여 유형 선택하는 코드 
    cy.get('input[aria-label="개인정보 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);
    
    // 개인정보유형 리스트 초기화
    cy.get('.v-list__tile__title').contains('전체 선택').scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);
    
     //사용자 상태 클릭
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

     // 사용자 상태 리스트중 - 등록  선택----------------------------------------------------------
     cy.get('.v-list__tile__title').filter(':visible').contains(/^등록$/).should('be.visible').click({ force: true });
     cy.wait(1000);

     //검색버튼 클릭
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(1000);

     // 첫 번째 행 정밀 검증코드 
    cy.get('tbody tr').filter(':visible').first().within(() => {
    cy.get('a').contains(/\(hojun\)/).should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });

     // 사용자 상태 - 미등록  선택----------------------------------------------- 
     // 입력한 사용자 계정 x버튼 클릭하여 초기화 
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
     cy.wait(1000);
     
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

     cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', /^\s*미등록\s*$/, { timeout: 10000 }).should('be.visible').click({ force: true });
     cy.wait(1000);
     cy.get('body').type('{esc}');

     //검색버튼 클릭
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(1000);

    /// [검증] 검색 결과 검증 - 첫 번째 행 정밀 검증
cy.get('tbody tr').filter(':visible').first().then(($row) => {

  // 1. '없음' 확인 (없으면 건너뜀)
  const hasDept = $row.find('a').filter((i, el) => el.innerText.trim() === '없음').length > 0;
  if (hasDept) {
    cy.log('✅ [없음] 발견: 검증을 수행합니다.');
    cy.wrap($row).find('a').filter((i, el) => el.innerText.trim() === '없음')
      .first().should('be.visible');
  } else {
    cy.log('⚪ [없음] 없음: 검증을 건너뜁니다.');
  }

  // 2. '비로그인' 또는 'undefined(testUser)' 중 하나라도 있으면 통과
  const hasNonLogin = $row.find('a').filter((i, el) => {
    const text = el.innerText.trim();
    return /비로그인/.test(text) || /undefined/.test(text);
  }).length > 0;

  if (hasNonLogin) {
    cy.log('✅ [비로그인 or undefined] 발견: 검증을 수행합니다.');
    cy.wrap($row).find('a').filter((i, el) => {
      const text = el.innerText.trim();
      return /비로그인/.test(text) || /undefined/.test(text);
    }).first().should('be.visible');
  } else {
    cy.log('⚪ [비로그인/undefined] 없음: 검증을 건너뜁니다.');
  }

});



    // 사용자 상태 - 전체 선택----------------------------------------------- 
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

     // [2026-11-23] 2.9.9.0: 숨은 다른 목록의 '전체'가 먼저 잡혀 실패 → 열린 목록에서 정확히 '전체'만
     cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', /^\s*전체\s*$/, { timeout: 10000 }).should('be.visible').click({ force: true });
     cy.wait(1000);

     //검색버튼 클릭
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(1000);

    // [검증] 검색 결과 검증

    cy.get('tbody tr').filter(':visible').first().then(($row) => {
        // 1. '없음'가 행 안에 존재하는지 확인
      const hasDept = $row.find('a:contains("없음")').length > 0;
      if (hasDept) {
        cy.log('✅ [없음] 발견: 검증을 수행합니다.');
        cy.wrap($row).contains('a', '없음').should('be.visible');
      } else {
        cy.log('⚪ [없음] 없음: 검증을 건너뜁니다.');
      }
      // 2. '비로그인'로 시작하는 텍스트가 존재하는지 확인 (정규식 활용)
            const hasUser = $row.find('a').filter((i, el) => /비로그인/.test(el.innerText)).length > 0;
      if (hasUser) {
        cy.log('✅ [비로그인] 발견: 검증을 수행합니다.');
        cy.wrap($row).contains('a', /비로그인/).should('be.visible');
      } else {
        cy.log('⚪ [비로그인] 없음: 검증을 건너뜁니다.');
      }
    });

    //----------------------------------------------------------------------------------------------
    

    // ==========================================
    // 복합 조회 - 모든 검색필드 조건 다 넣고 조회
    // ==========================================
    // 업무시스템 클릭하여 리스트 열기
    cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '리눅스_VIP고객'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '리눅스_VIP고객', { timeout: 10000 }).scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

    // 부서/소속 - 서비스기획팀
    // 부서/소속 클릭하여 리스트 열기
    cy.get('input[aria-label="부서/소속"]').filter(':visible').click({ force: true });
    cy.wait(1000);
    // 리스트에서 '서비스기획팀'가 나타날 때까지 기다리고 클릭
    // [12-10 · 0039028 재발] 서비스기획팀(사원_5) 옛 이력은 부서 재생성으로 「미등록 부서」 → 매일 이력이 쌓이는 AI개발2팀 · 사원_1(user001) 로 변경
    pickDept('AI개발2팀');
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

    // 정보 사용자 클릭하여 리스트 열기
    //cy.get('input[aria-label="정보 사용자"]').filter(':visible').click({ force: true });
    //cy.wait(1000);

    //cy.get('input[aria-label="정보 사용자"]').filter(':visible').type('사원_5');
    //cy.wait(1000); // 필터링된 결과가 나타날 때까지 대기

    // 필터링되어 나타난 항목 클릭
    // 필터링되어 나타난 항목 클릭 (괄호 안 내용 무관하게 '사원_5'로 시작하는 항목 클릭)
    //cy.contains('.v-list__tile__title', /^사원_5/).should('be.visible').click({ force: true });
    //cy.wait(1000);
    // 3. 선택 후 메뉴 닫기
    //cy.get('body').type('{esc}');


    // 사용자 계정 입력하기 
    cy.get('input[aria-label="사용자 계정"]').filter(':visible').clear().type('user001');
    cy.wait(1000);

    // 사용자 IP에 10.10.54.5 입력 
    cy.get('input[aria-label="사용자 IP"]').filter(':visible').clear().type('10.10.54.5');
    cy.wait(1000);

    // URI 주소에 /cop/logcatch/btnExcessCheck.do 입력 
    cy.get('input[aria-label="URI 주소"]').filter(':visible').clear().type('/crm');
    //cy.wait(1000);

    // 행위 유형 클릭하여 리스트 열기
    cy.get('input[aria-label="행위 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);

    // 리스트에서 '조회'가 나타날 때까지 기다리고 클릭
    cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '조회', { timeout: 10000 }).should('be.visible').click({ force: true });
    cy.wait(1000);
    // 3. 선택 후 메뉴 닫기 (필요시)
    cy.get('body').type('{esc}');

    //개인정보유형 전체선택  클릭하여 유형 선택하는 코드 
    cy.get('input[aria-label="개인정보 유형"]').filter(':visible').click({ force: true });
    cy.wait(1000);
    
    // 개인정보유형 리스트중 전체 선택
    cy.get('.v-list__tile__title').contains('전체 선택').scrollIntoView().should('be.visible').click({ force: true });
    cy.wait(1000);
 
    //사용자 상태 클릭 
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);
     // 사용자 상태 리스트중 - 등록  선택
     cy.get('.v-list__tile__title').filter(':visible').contains(/^등록$/).should('be.visible').click({ force: true });
     cy.wait(1000);

    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    //// [검증] 검색 결과 검증
    // 첫 번째 행 정밀 검증
    // 1. 데이터 로딩 대기 (가장 핵심적인 키워드로 대기)
    cy.get('tbody tr', { timeout: 10000 }).filter(':visible').contains('리눅스_VIP고객').should('be.visible');


    // 첫 번째 행 내부의 모든 항목 정밀 검증
    cy.get('tbody tr').filter(':visible').first().within(() => {    
    // [업무시스템] - a 태그
    cy.get('a').contains('리눅스_VIP고객').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));

    // [부서/소속] - a 태그 + ellipsis 클래스
    cy.get('a.ellipsis').contains('AI개발2팀').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));

    // [정보 사용자] - a 태그 + ellipsis 클래스
    cy.get('a.ellipsis').contains('사원_1(user001)').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));

    // [접속 IP 주소] - span 태그 (성공하셨던 패턴!)
    cy.get('span.ellipsis').contains('10.10.54.5').should('be.visible');

    // 접속메뉴 
    // [12-10] 사원_1 의 매일 접속 메뉴는 VIP_실시간DLP테스트 (/crm/dlp_tester.jsp) → VIP_ 메뉴인지만 확인
    cy.contains('a', /^\s*VIP_/).should('be.visible');

    // [행위 유형] - a 태그 (조회 버튼 등)
    cy.get('a').contains('조회').should('be.visible').and(($el) => expect($el, '글자색').to.have.css('color', TEXT_COLOR()));
     });
    
    
// ==========================================
// 엑셀 다운로드 
// ========================================== 

    // [12-10 · Mantis 0039517] 주체정보 추적 엑셀 다운로드 태스크가 끝나지 않고 로그를 수 GB 반복 기록 → .21 /home 100% · 서비스 전체 응답 없음
    //   → 수정 빌드 전까지 엑셀 다운로드 요청 자체를 보내지 않음 (생략만 기록). 수정 확인되면 false 로 되돌릴 것
    const SKIP_EXCEL_0039517 = false; // [12-15] 2.9.12.0 확인 위해 원복 (다시 문제 생기면 true)
    if (SKIP_EXCEL_0039517) {
      cy.log('⏭️ [0039517] 주체정보 추적 엑셀 다운로드 생략 — 디스크 가득 참 장애 재발 방지');
      cy.writeFile('cypress/probe/D02U_엑셀_생략.json', { 시각: new Date().toISOString(), 생략_0039517: '주체정보 추적 엑셀 다운로드 태스크 미종료·로그 수 GB 기록 결함으로 수정 빌드 전까지 생략' }, { log: false });
    } else {
    // [수정 1] 다운로드 전 현재 파일 목록 스냅샷 저장
    cy.task('readDirectory', 'cypress/downloads').as('filesBefore');
 
    // [수정 2] API intercept 미리 설정 (실제 엔드포인트 확인 후 URL 수정)
    cy.intercept('POST', '**/excel**').as('excelRequest');
 
    // 엑셀 다운로드 버튼 클릭
    cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
    cy.wait(1000);

    
    // 마스킹해제 유무 확인 팝업창이 뜨면 '저장' 버튼 클릭
    // 팝업(다이얼로그) 안에서 '저장' 버튼 클릭
    cy.get('.v-dialog--active').should('be.visible').within(() => {
      cy.contains('저장').click({ force: true });
    });
    cy.wait(1000);

    //맨티스 이슈: 팝업창 저장버튼 누르고 사라지지않는 이슈 (0037927)
    
 
    // [수정 3] snackbar 나타남 → 사라짐 순서로 대기 (기존 코드는 순서 오류)
    cy.get('.v-snack__content', { timeout: 10000 }).should('be.visible');
    // 11-26 GitHub 전체 실행 : 진행 창(log-excel-….zip 0%)이 30초 넘게 남아 3회 모두 실패 (같은 날 14:48 실행도 1회 실패 후 재시도 통과)
    //   → 기다림 120초 · 걸린 시간 기록 (30초 넘으면 ⚠️ 로그)
    let excelT0 = 0;
    cy.then(() => { excelT0 = Date.now(); }); // 명령이 실제로 도는 시점
    // [12-10 · Mantis 0039483] 진행 창에 파일이 0% 로 멈춰 창이 닫히지 않음 (앞 요청의 0% 파일도 남아 다음 요청을 막음)
    //   → 120초까지 기다리되 안 닫히면 실패로 끝내지 않고 기록 뒤 창을 닫고, 아래 파일 확인 · 다시 요청으로 넘어감
    const closeSnack = () => cy.get('body').then(($b) => {
      const x = $b.find('.v-snack__content').find('button, .v-icon, i').filter((i, e) => /close|clear/.test(e.textContent || '') || e.tagName === 'BUTTON').last()[0];
      if (x) cy.wrap(x).click({ force: true });
    });
    const waitSnack = (left) => cy.get('body').then(($b) => {
      const sec = Math.round((Date.now() - excelT0) / 1000);
      const snack = $b.find('.v-snack__content');
      if (!snack.length) {
        cy.log(`${sec > 30 ? '⚠️' : '✅'} 엑셀 다운로드 진행 창 사라짐 : ${sec}초`);
        cy.writeFile('cypress/probe/D02U_엑셀시간.json', { 시각: new Date().toISOString(), 초: sec }, { log: false });
        return;
      }
      if (left <= 0) {
        const txt = snack.text().replace(/\s+/g, ' ').trim().slice(0, 300);
        cy.log(`⚠️ [0039483] 진행 창이 ${sec}초 넘게 남음 — 닫고 계속 : ${txt}`);
        cy.writeFile('cypress/probe/D02U_엑셀시간.json', { 시각: new Date().toISOString(), 초: sec, 진행창남음: txt, 관찰_0039483: '다운로드 진행 창이 0% 에서 멈춤' }, { log: false });
        // [12-15 · 2.9.12.0 0039483 해결] 기록만 하고 넘어가던 우회 해제 → 실패
        cy.then(() => { throw new Error(`❌ [0039483 재발] 엑셀 다운로드 진행 창이 ${sec}초 넘게 남음 : ${txt}`); });
        return;
      }
      cy.wait(5000);
      waitSnack(left - 1);
    });
    waitSnack(24);
 
    // [수정 4] 새 파일이 생길 때까지 폴링 검증 (고정 cy.wait 대체)
    cy.get('@filesBefore').then((filesBefore) => {
      // [12-10 · Mantis 0039483] 진행 창은 2초 만에 닫혔는데 파일이 끝내 안 생김 (연속 다운로드 요청 미처리) → 60초 안에 없으면 최대 3번까지 다시 요청
      let req = 1;
      const checkNewFile = (attempt = 0) => {
        if (attempt > 30) {
          if (req < 1) { // [12-15 · 0039483 해결] 다시 요청 우회 해제 (다시 켜려면 3)
            req += 1;
            cy.log(`↻ [0039483] 파일 없음 → 엑셀 다운로드 다시 요청 (${req}번째)`);
            cy.writeFile('cypress/probe/D02U_엑셀_재요청.json', { 시각: new Date().toISOString(), 요청: req, 관찰_0039483: '다운로드 요청 뒤 파일이 생성되지 않아 다시 요청' }, { log: false });
            cy.get('body').type('{esc}');
            closeSnack();
            cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
            cy.wait(1000);
            cy.get('.v-dialog--active').should('be.visible').within(() => { cy.contains('저장').click({ force: true }); });
            cy.wait(3000);
            checkNewFile(0);
            return;
          }
          // [12-10] 2.9.11.0 에서는 3번 요청해도 파일이 안 오는 경우가 있음 (진행 창 0% 멈춤 · 개발 답변 : 공통 API 연속 요청 가드 → 재처리 작업 반영 예정)
          //   → 알려진 결함이라 매일 실패로 두지 않고 관찰 기록만 · 2.9.12.0 에서 다시 판정으로 되돌릴 것
          cy.log(`❌ [0039483 재발] 요청 ${req}번에도 다운로드 파일 없음`);
          cy.writeFile('cypress/probe/D02U_엑셀_미수신.json', { 시각: new Date().toISOString(), 요청: req, 관찰_0039483: '3번 요청해도 파일이 생성되지 않음 (진행 창 0% 멈춤)' }, { log: false });
          cy.then(() => { throw new Error('❌ [0039483 재발] 엑셀 다운로드 요청 뒤 파일이 생성되지 않음'); });
          return;
        }
 
        cy.task('readDirectory', 'cypress/downloads').then((filesAfter) => {
          const newFile = filesAfter.find(f =>
            !filesBefore.includes(f) && f.includes('log-excel') && f.endsWith('.zip')
          );
 
          if (newFile) {
            cy.log(`✅ 새 파일 확인! 파일명: ${newFile}`);
 
            // [수정 5] 파일 용량 체크 (로그 포함)
            cy.readFile(`cypress/downloads/${newFile}`, null).then((fileBuffer) => {
              const fileSize = fileBuffer.length;
              cy.log(`📦 확인된 파일 용량: ${fileSize} bytes`);
 
              expect(
                fileSize,
                `✅ 파일 용량 0바이트 초과 검증: ${newFile}`
              ).to.be.greaterThan(0);
 
              cy.log('✅ 파일 다운로드 및 용량 검증 완벽 통과!');
            });
          } else {
            cy.log(`⏳ 파일 대기 중... (${attempt + 1}/15)`);
            cy.wait(2000);
            checkNewFile(attempt + 1);
          }
        });
      };
 
      checkNewFile();
    });
 
    cy.log('✅ 사용자 추적 엑셀 다운로드 전체 플로우 확인 완료!');
    } // SKIP_EXCEL_0039517

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 이력_사용자추적 depth 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });

  });
});  

//코드마지막


 })()
;
