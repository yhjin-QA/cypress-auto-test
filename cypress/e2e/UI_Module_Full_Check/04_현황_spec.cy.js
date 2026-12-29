/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/*!********************************!*\
  !*** ./cypress/e2e/spec.cy.js ***!
  \********************************/

/**코드 시작  */
describe('로그캐치 사이트 테스트', () => {

  // ▼ 1. 모든 에러 무시 설정 (강력한 방어막) ▼
  Cypress.on('uncaught:exception', (err, runnable) => {
    // 무시할 에러 메시지 목록
    const ignoredErrors = [
      'Navigation cancelled',
      'Cannot read properties',
      'resetValidation',
      'NavigationDuplicated', // [NEW] 중복 이동 에러 무시 추가
      'Avoided redundant navigation',
      'Loading chunk',
      'operate.task.packageManagement'
    ];

    // 위 목록 중 하나라도 포함되면 에러를 무시함
    if (ignoredErrors.some(e => err.message.includes(e))) {
      return false;
    }
  });

  
  it('로그캐치 UI기본체크', () => {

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
    // STEP 4: 현황 서브메뉴 
    // ==========================================
    cy.wait(3000);
    cy.contains('button', '현황').click({ force: true });
    cy.wait(2000); // 서브 메뉴가 펼쳐질 시간 대기
    cy.log('--- 현황 > 정보사용자별 탭 ---');
    // [12-29 · 2.9.16.0] 첫 화면이 「기간별 트렌드」 로 바뀜 → 탭을 직접 누름
    cy.get('.tab-btn').contains('정보사용자 별').should('be.visible').click({ force: true });
    cy.wait(3000);
  
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    cy.log('--- 기간 내 시작/종료 달력 아이콘 검증 ---');
    // cy.get('.v-icon:contains("event")').filter(':visible').should('have.length.at.least', 2) // 최소 2개(시작일, 종료일) 이상 있는지 확인
    // .then(($icons) => {
    // // 2. 첫 번째 아이콘(시작일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(0).should('be.visible');
    // // 3. 두 번째 아이콘(종료일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(1).should('be.visible');
    //  });
   
    // 기간 입력칸: 달력 아이콘(event)이 있는 v-input만 수집
    // ※ 2.9.5.0부터 aria-label="기간" 이 빈 값으로 바뀌어 아이콘 기준으로 찾음
    const dateInputs = () =>
      cy.get('.v-input__icon--prepend-inner i.material-icons')
        .filter(':visible')
        .filter((i, el) => el.innerText.trim() === 'event')
        .closest('.v-input');

    // 시작/종료 날짜 달력 아이콘 확인 (화면마다 호출)
    const checkDateIcons = () => {
      dateInputs().should('have.length', 2); // 시작 ~ 종료
      dateInputs().eq(0).find('i.material-icons').should('be.visible').and('contain', 'event');
      dateInputs().eq(1).find('i.material-icons').should('be.visible').and('contain', 'event');
    };

    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();

    cy.log('✅ 시작/종료일 달력 아이콘 노출 확인 완료');
     // 버튼확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    
    //검색 조건 입력문구 확인
    //v2.9.5.0 변경
    // //y.get('label').filter(':visible').contains('기간').should('be.visible');
    // cy.get('label').filter(':visible').contains('업무시스템').should('be.visible');
    cy.get('span').filter(':visible').contains('정보 사용자').should('be.visible');
     // 업무시스템 입력칸 확인 (콤보박스)
    // 콤보박스 입력칸 확인 (aria-label 기준)
    const checkCombo = (label) => {
      cy.get(`input[aria-label="${label}"][role="combobox"]`)
        .filter(':visible')
        .should('have.length', 1);
    };

    // [12-29 · 2.9.16.0] 선택칸이 콤보박스 → 버튼(검색 목록이 열리는 .status-candidate-trigger)으로 바뀜 : 업무시스템 · 부서 · 정보 사용자
    const checkPicker = (label) => {
      cy.get('button.status-candidate-trigger').filter(':visible')
        .filter((i, el) => (el.getAttribute('aria-label') || '').split(':')[0].trim() === label)
        .should('have.length', 1);
    };
    checkPicker('업무시스템');
    checkPicker('정보 사용자');
    checkCombo('추적 타입');

    cy.log('✅ 현황 - 정보사용자 별 탭 진입 및 데이터 출력 확인 완료!');
    
    cy.log('--- 현황 > 부서서 별 탭 클릭  ---');
    cy.get('.tab-btn').contains('부서 별').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('부서 별').closest('button').should('not.have.class', 'inactive');
    cy.contains('.c-headline', '검색 조건').should('exist');
    cy.log('--- 기간 내 시작/종료 달력 아이콘 검증 ---');
    // cy.get('.v-icon:contains("event")').filter(':visible').should('have.length.at.least', 2) // 최소 2개(시작일, 종료일) 이상 있는지 확인
    // .then(($icons) => {
    // // 2. 첫 번째 아이콘(시작일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(0).should('be.visible');
    // // 3. 두 번째 아이콘(종료일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(1).should('be.visible');
    //  });

    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    cy.log('✅ 시작/종료일 달력 아이콘 노출 확인 완료');
    // 검색 버튼확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구 확인 
    checkPicker('업무시스템');
    checkPicker('부서');
    cy.log('✅ 부서 별 탭 진입 및 데이터 출력 확인 완료!');

    cy.log('--- 현황 > 업무시스템 별 탭 클릭  ---');
    cy.get('.tab-btn').contains(/업무\s*시스템 별/).should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains(/업무\s*시스템 별/).closest('button').should('not.have.class', 'inactive');
    // 'c-headline' 클래스를 가진 요소 중에 '파일 다운로드' 글자가 존재하는지 확인
    cy.contains('.c-headline', '검색 조건').should('exist');
    cy.log('--- 기간 내 시작/종료 달력 아이콘 검증 ---');
    // cy.get('.v-icon:contains("event")').filter(':visible').should('have.length.at.least', 2) // 최소 2개(시작일, 종료일) 이상 있는지 확인
    // .then(($icons) => {
    // // 2. 첫 번째 달력아이콘이 화면에 보이는지 확인
    // cy.wrap($icons).eq(0).should('be.visible');
    // // 3. 두 번째 종료 달력 아이콘(종료일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(1).should('be.visible');
    //  });
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    cy.log('✅ 시작/종료일 달력 아이콘 노출 확인 완료');
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구 확인
    checkPicker('업무시스템');
    cy.log('✅ 업무 시스템 별 탭 진입 및 데이터 출력 확인 완료!');
   
    
    /*
    cy.log('--- 현황 > 종합 현항 탭 클릭  ---');
    cy.get('.tab-btn').contains('종합 현황').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건',{ timeout: 10000 }).should('exist');

    // 현황 > 종합현황  > [정보 사용자별] 탭 클릭 
    cy.contains('span.tab-title', '정보사용자 별').should('be.visible').click({ force: true });
    cy.log('--- 기간 내 시작/종료 달력 아이콘 검증 ---');
    // cy.get('.v-icon:contains("event")').filter(':visible').should('have.length.at.least', 2) // 최소 2개(시작일, 종료일) 이상 있는지 확인
    // .then(($icons) => {
    // // 2. 첫 번째 달력아이콘이 화면에 보이는지 확인
    // cy.wrap($icons).eq(0).should('be.visible');
    // // 3. 두 번째 종료 달력 아이콘(종료일)이 화면에 보이는지 확인
    // cy.wrap($icons).eq(1).should('be.visible');
    //  });
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    cy.log('✅ 시작/종료일 달력 아이콘 노출 확인 완료');
    // 검색 버튼 확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구확인
    cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
    cy.get('span').filter(':visible').contains('정보 사용자').should('be.visible');
    cy.get('input[aria-label="사용자"]').filter(':visible').should('be.visible');
    cy.log('✅ 현황 - 종합현황 - [정보 사용자별]탭 진입 및 데이터 출력 확인 완료!');
    
    // 현황 > 종합현황  > [부서 별] 탭 클릭 
    cy.contains('span.tab-title', '부서 별').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // // 시작날짜 달력 아이콘확인
    // cy.get('label').filter(':visible').contains('기간').closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    // // 종료날짜 달력 아이콘확인
    // cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // // 검색 버튼확인
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색 조건 입력 문구확인
    cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label="그룹"]').filter(':visible').should('be.visible');
    cy.log('✅ 현황 - 종합현황 - [부서 별]탭 진입 및 데이터 출력 확인 완료!');

    // 현황 > 종합현황  > [업무시스템 별] 탭 클릭 
    cy.contains('span.tab-title', /업무\s*시스템 별/).should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // // 시작날짜 달력 아이콘확인
    //  cy.get('label').filter(':visible').contains('기간').closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    // // 종료날짜 달력 아이콘확인
    // cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    // 검색 버튼 확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구 확인
    cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
    cy.log('✅ 현황 - 종합현황 - [업무 시스템 별]탭 진입 및 데이터 출력 확인 완료!');
    cy.wait(3000);
*/

// ==========================================
// STEP: 상태 > 기간별 트렌드 
// ==========================================
 cy.get('.tab-btn').contains('기간별 트렌드').should('be.visible').click({ force: true });
 cy.wait(3000);

cy.log('--- 화면 검증 시작 ---');
cy.contains('.c-headline', '검색 조건').should('exist');

// 검색 조건 - 기준 콤보박스
cy.get('input[aria-label="기준"]').filter(':visible').should('be.visible').and('have.attr', 'role', 'combobox');

// 검색 조건 - 기간 단위 콤보박스
cy.get('input[aria-label="기간 단위"]').filter(':visible').should('be.visible').and('have.attr', 'role', 'combobox');

// 검색 조건 - 기간 (readonly 날짜 범위 입력)
// ※ 2.9.5.0부터 aria-label="기간" → placeholder="기간" 으로 변경
cy.get('.c-daterange-period-field input[placeholder="기간"]')
  .filter(':visible')
  .should('have.length', 1)
  .and('have.attr', 'readonly');

// 기간 입력칸 달력 아이콘 확인
cy.get('.c-daterange-period-field')
  .filter(':visible')
  .find('.v-input__icon--prepend-inner i.material-icons')
  .should('be.visible')
  .and('contain', 'event');

// 검색 버튼 확인 
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');

// 카드 3종 타이틀 확인 (개인정보 유형별 현황 / 이상행위 발생 현황 / 정책별 이상행위 TOP10)
cy.log('--- 카드 타이틀 확인 ---');
cy.get('.v-card__title[title="개인정보 유형별 현황"]').should('be.visible');
cy.get('.v-card__title[title="이상행위 발생 현황"]').should('be.visible');
cy.get('.v-card__title[title="정책별 이상행위 TOP10"]').should('be.visible');

// 하단 테이블 헤더 확인 (기간 / 기준 / 개인정보 사용량 / 전 기간 대비)
cy.log('--- 하단 테이블 헤더 확인 ---');
cy.get('th').filter(':visible').contains('기간').should('be.visible');
cy.get('th').filter(':visible').contains('기준').should('be.visible');
cy.get('th').filter(':visible').contains('개인정보 접속 건수').should('be.visible'); // [12-29 · 2.9.16.0] 「개인정보 사용량」 → 「개인정보 접속 건수」
cy.get('th').filter(':visible').contains('전 기간 대비').should('be.visible');



    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 모든 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
