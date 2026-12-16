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
    // STEP 3: 이력 서브메뉴 
    // ==========================================
    cy.contains('button', '이력').should('be.visible').click({ force: true });
    cy.wait(1000); // 서브 메뉴가 펼쳐질 시간 대기

    // 이력 > 사용자 추척 서브메뉴 클릭 
    // [2.9.10.0 !1589] 「사용자 추적」 → 「개인정보 이력 > 주체정보 추적」 으로 이동 (입력칸은 그대로)
    cy.log('--- 이력 > 개인정보 이력 > 주체정보 추적 클릭 ---');
    cy.contains('.v-list__tile__title', '개인정보 이력').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.contains('.v-btn__content, button.tab-btn', '주체정보 추적').filter(':visible').should('be.visible');
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 칸 이름이 「사용자 IP」 또는 「사용자 아이피」
     cy.get('input[aria-label="사용자 IP"], input[aria-label="사용자 아이피"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="행위 유형"]').filter(':visible').should('be.visible');
  
    //  // 시작날짜 달력 아이콘확인
    //  cy.get('input[aria-label="기간"]').filter(':visible').first().closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    //  // 종료날짜 달력 아이콘확인
    //  cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    //  // 전체선택 확인
    //  cy.get('span[title="전체 선택"]').should('be.visible');
    //  // like버튼 확인 
    //  //cy.get('.v-chip__content').filter(':visible').contains('like').should('be.visible');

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
    // 2.9.1.125_r35234 '조회'문구에서 선택으로 바뀜 
    cy.get('th').filter(':visible').contains('선택').should('be.visible');
    cy.log('✅ 이력 - 개인정보 이력 > 주체정보 추적 화면 출력 확인 완료!');



    // 이력 > 접속 기록 이력 서브메뉴 클릭
    cy.contains('button', '이력').click({ force: true });
    cy.log('--- 이력 > 접속기록 이력  클릭 ---');
    cy.wait(3000);
    // 설명: .v-list__tile__title 클래스 내의 '접속기록 이력'' 글자를 찾아 클릭
    cy.contains('.v-list__tile__title', '접속기록 이력').should('be.visible').click({ force: true });
    cy.wait(3000);
    // 'tab-btn' 클래스를 가진 요소 안에서 '  ' 글자를 찾아 클릭
    

    // 이력 > 접속기록 이력 > [파일 다운로드] 탭 선택
    cy.get('.tab-btn').contains('파일 다운로드').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('파일 다운로드').closest('button').should('not.have.class', 'inactive');
    // 'c-headline' 클래스를 가진 요소 중에 '파일 다운로드' 글자가 존재하는지 확인
    // [2.9.9.0] 표 위 제목(c-headline '파일 다운로드')이 없어짐 → 제목 또는 상단 경로(breadcrumbs)에 '파일 다운로드'
    cy.get('body').should(($b) => {
      const T = '파일 다운로드';
      const inHead = $b.find('.c-headline:visible').toArray().some((e) => e.innerText.includes(T));
      const inCrumb = $b.find('.v-breadcrumbs:visible').text().includes(T);
      expect(inHead || inCrumb, `제목 또는 경로에 ${T}`).to.be.true;
    });


    // // 시작날짜 달력 아이콘확인
    //  cy.get('input[aria-label="기간"]').filter(':visible').first().closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    //  // 종료날짜 달력 아이콘확인
    //  cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');

    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();


     // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 파일 다운로드 등 일부 탭은 IP 범위(시작 IP · 종료 IP) → 「사용자 아이피」 한 칸으로 바뀜 — 둘 중 하나면 통과
     cy.get('body').should(($b) => {
       const v = (sel) => $b.find(sel).filter(':visible').length;
       const range = v('input[aria-label="시작 IP"]') > 0 && v('input[aria-label="종료 IP"]') > 0;
       const single = v('input[aria-label="사용자 아이피"]') + v('input[aria-label="사용자 IP"]') > 0;
       expect(range || single, 'IP 검색칸 (시작/종료 IP 또는 사용자 아이피)').to.be.true;
     });

     cy.get('input[aria-label="URI"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     
     //2.9.1.262_r35274 '파일명' -> '파일 명'  띄어쓰기 변경
     cy.get('input[aria-label="파일 명"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="파일 명"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     
     //2.9.1.262_r35274 추가사항
     // [UI 확인] 개인정보 유형 (선택한 유형을 모두 포함) 콤보박스
     cy.get('input[aria-label="개인정보 유형 (선택한 유형을 모두 포함)"]').filter(':visible').should('be.visible').and('have.attr', 'role', 'combobox');
     // [UI 확인] 사용자 상태 콤보박스
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible').and('have.attr', 'role', 'combobox');
     // [UI 확인] 엑셀 다운로드 버튼
     cy.get('.v-btn__content:visible').contains('엑셀 다운로드').should('be.visible').find('.material-icons').should('contain.text', 'get_app');
     
     //v3.0.5.1191_R35135 like ->  파일 경로 제거됨. 
     //cy.get('input[aria-label="파일 경로"]').filter(':visible').should('be.visible');
     //토글버튼 ON
     cy.get('.v-label').filter(':visible').contains('개인정보').should('be.visible');
     // v3.0.5.0_r34908 -> 제외됨.
     //cy.get('.v-label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
     
     // v3.0.4.0_R34865 like ->  포함 문구로 버튼문구 변경됨.
     //cy.get('.v-chip__content').filter(':visible').contains('like').should('be.visible');
     
    
     //v3.0.5.1191_R35135 like ->  파일 경로 제거됨. 
     //cy.get('input[aria-label="파일 경로"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     
    
     //검색 버튼 존재확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    //개인정보 문구 확인
    cy.get('label').filter(':visible').contains('개인정보').should('be.visible');
    // (v3.0.5.0_r34908) 제외됨.
    //cy.get('label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');

    //표열 문구확인
    //2.9.1.262_r35274 표 문구 변경됨. (URL/메뉴 명, 파일크기, 건수, 확정, 파일다운로드)
    cy.get('th').filter(':visible').contains('접속 일시').should('be.visible');
    cy.get('th').filter(':visible').contains('정보 사용자').should('be.visible');
    cy.get('th').filter(':visible').contains('사용자 IP').should('be.visible');
    cy.get('th').filter(':visible').contains('URL/메뉴 명').should('be.visible');
    cy.get('th').filter(':visible').contains('업무 시스템').should('be.visible');
    cy.get('th').filter(':visible').contains('파일 명').should('be.visible');
    cy.get('th').filter(':visible').contains('파일 크기').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('건수').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 상세').should('be.visible');
    // [2.9.10.0 !1515] 처리 열 머리글 「확인」 → 통합·그룹 탭과 같은 「처리」(⚙ 아이콘)
    cy.get('th').filter(':visible').contains('처리').should('be.visible');
    cy.get('th').filter(':visible').contains('파일 다운로드').should('be.visible');
    cy.log('✅ 이력 - 파일 다운로드 탭 진입 및 데이터 출력 확인 완료!');



    // 이력 > 접속기록 이력 > [검출] 탭 선택
    cy.get('.tab-btn').contains('검출').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('검출').closest('button').should('not.have.class', 'inactive');
   // 설명: 'c-headline' 클래스를 가진 요소 중에 '이상행위' 글자가 보여야 한다.
    cy.contains('.c-headline', '검색 조건').should('exist');
    
    // // 시작날짜 달력 아이콘확인
    // cy.get('input[aria-label="기간"]').filter(':visible').first().closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    // // 종료날짜 달력 아이콘확인
    // cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    
    // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     // [2.9.9.0] 파일 다운로드 등 일부 탭은 IP 범위(시작 IP · 종료 IP) → 「사용자 아이피」 한 칸으로 바뀜 — 둘 중 하나면 통과
     cy.get('body').should(($b) => {
       const v = (sel) => $b.find(sel).filter(':visible').length;
       const range = v('input[aria-label="시작 IP"]') > 0 && v('input[aria-label="종료 IP"]') > 0;
       const single = v('input[aria-label="사용자 아이피"]') + v('input[aria-label="사용자 IP"]') > 0;
       expect(range || single, 'IP 검색칸 (시작/종료 IP 또는 사용자 아이피)').to.be.true;
     });
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible');
     
     //3.0.3.0_R34785에서 해당항목 사라짐 
     //cy.get('input[aria-label="개인정보 건수"]').filter(':visible').should('be.visible');
     //토글문구 확인
     //v3.0.5.0_r34908 -> 제외됨. 
     //cy.get('.v-label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
     // like버튼 확인
     // v3.0.4.0_R34865 like ->  포함 문구로 버튼문구 변경됨.
     //3.0.3.0_R34785에서 해당항목 사라짐 
     //cy.get('input[aria-label="개인정보 건수"]').parents('.v-input').find('.v-chip__content').contains('≥').should('be.visible');
     
    //검색버튼 존재확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 문구확인
    //v3.0.5.0_r34908 -> 제외됨. 
    //cy.get('label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
    //표열 문구확인
    cy.get('th').filter(':visible').contains('접속 일시').should('be.visible');
    cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
    cy.get('th').filter(':visible').contains('정보 사용자').should('be.visible');
    cy.get('th').filter(':visible').contains('부서/소속').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 IP 주소').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 메뉴/행위').should('be.visible'); 
    cy.get('th').filter(':visible').contains('검출 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 유형').should('be.visible'); 
    //cy.get('th').filter(':visible').contains('검출 건수').should('be.visible');
    //3.0.5.1191_r35135  가로스크롤 영향으로 존재로 확인 
    cy.get('th').contains('검출 건수').should('exist');  
    cy.log('✅ 이력 - 검출 탭 진입 및 데이터 출력 확인 완료!');


    cy.get('.tab-btn').contains('통합').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('통합').closest('button').should('not.have.class', 'inactive');
   // 설명: 'c-headline' 클래스를 가진 요소 중에 '이상행위' 글자가 보여야 한다.
    cy.contains('.c-headline', '검색 조건').should('exist');
    //  // 시작날짜 달력 아이콘확인
    // cy.get('input[aria-label="기간"]').filter(':visible').first().closest('.v-input').find('.material-icons').contains('event').should('be.visible');
    //  // 종료날짜 달력 아이콘확인
    //  cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // 시작/종료 날짜 달력 아이콘 확인
    checkDateIcons();
    
     // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     //왜 2개 정보사용자?? 
     //v3.0.5_r34908  버전에서 정보 사용자 중복 없어짐 
     cy.get('input[aria-label="정보 사용자"][role="combobox"]').filter(':visible').should('be.visible');
     //cy.get('input[aria-label="정보 사용자"]:not([role="combobox"])').filter(':visible').should('be.visible');
     //cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 칸 이름이 「사용자 IP」 또는 「사용자 아이피」
     cy.get('input[aria-label="사용자 IP"], input[aria-label="사용자 아이피"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="접속 메뉴"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="행위 유형"]').filter(':visible').should('be.visible');
     //3.0.3.0_R34785에서 해당목 추가됨 
     cy.get('input[aria-label="개인정보 건수"]').filter(':visible').should('be.visible');
     // v3.0.4.0_R34865d에서 ≥  -> 이상 한글문구로 표기확인  
     cy.get('input[aria-label="개인정보 건수"]').parents('.v-input').find('.v-chip__content').contains('이상').should('be.visible');
     //3.0.3.0_R34785에서 해당목 추가됨 
     //엑셀다운로드 버튼 존재 확인
     cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').should('be.visible');
     // 검색버튼 존재 확인
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
     // 전체 건수 버튼 존재확인 
     cy.get('.v-btn__content').filter(':visible').contains('전체 건수').should('be.visible');
     //토글 문구 확인
     cy.get('label').filter(':visible').contains('개인정보').should('be.visible');
     //v3.0.5.0_r34908 -> 제외됨.
     //cy.get('label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
     //표열 문구확인
     cy.get('th').filter(':visible').contains('접속 일시').should('be.visible');
     cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
     cy.get('th').filter(':visible').contains('정보 사용자').should('be.visible');
     cy.get('th').filter(':visible').contains('부서/소속').should('be.visible');
     cy.get('th').filter(':visible').contains('접속 IP 주소').should('be.visible');
     cy.get('th').filter(':visible').contains('접속 메뉴').should('be.visible');
     cy.get('th').filter(':visible').contains('행위 유형').should('be.visible');
     cy.get('th').filter(':visible').contains('개인정보 유형').should('be.visible');
     cy.get('th').filter(':visible').contains('건수').should('be.visible');
     cy.get('th').filter(':visible').contains('상세 접속기록 정보').should('be.visible');
     cy.get('th').filter(':visible').contains('처리').should('be.visible');
     cy.log('✅ 이력 - 통합 탭 진입 및 데이터 출력 확인 완료!');



    // ==========================================
    // [2.9.9.0 신규] 이력 > 접속기록 이력 > 이상행위 탭 (!1453) — 화면 구조 기준 cypress/probe/P299B_관찰.json
    // ==========================================
    {
      const _t = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      const _crumb = (text) => cy.get('.v-breadcrumbs').filter(':visible').should('contain.text', text);
      cy.log('🚀 이력 > 접속기록 이력 > 이상행위 탭');
      cy.visit('https://10.10.54.21:18443/logcatch/record/accessLog/fileDownloadLog');
      cy.wait(4000);
      // 「그룹」 탭은 설정 > 이력 그룹화를 켠 서버에만 보임(.21 켜짐 · .71 꺼짐) → 있으면 기록만 하고 나머지 순서를 비교
      cy.get('.tab-btn').filter(':visible').then(($b) => {
        const tabs = $b.toArray().map(_t);
        if (tabs.includes('그룹')) cy.log('ℹ️ 「그룹」 탭 있음 (이력 그룹화 사용 서버)');
        expect(tabs.filter((x) => x !== '그룹'), '접속기록 이력 탭').to.deep.equal(['통합', '파일 다운로드', '검출', '이상행위']);
      });
      cy.get('.tab-btn').contains('이상행위').click({ force: true });
      cy.wait(4000);
      cy.url().should('include', '/record/accessLog/anomalyResult');
      cy.get('.tab-btn').contains('이상행위').closest('button').should('not.have.class', 'inactive');
      _crumb('이상행위');
      // 검색 조건 : 정책 선택 · 메시지 + 정책명 검색 · 기간(달력 2칸) · 검색 버튼
      cy.get('input[placeholder="정책 선택"]').filter(':visible').should('have.attr', 'role', 'combobox');
      cy.get('input[placeholder="메시지 + 정책명 검색"]').filter(':visible').should('be.visible');
      cy.get('input[placeholder="YYYY-MM-DD"]').filter(':visible').should('have.length', 2);
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
      // 결과 제목 「경보 (정책 N건)」, 0건이면 「경보가 없습니다.」
      // [12-15 2.9.12.0] 제목이 「경보 (정책 N개 그룹 / 합계 M건)」으로 바뀜 → 두 형식 모두 허용, 건수는 합계 M
      cy.contains(/경보 \(정책 (\d+건|\d+개 그룹 \/ 합계 \d+건)\)/).should('be.visible').invoke('text').then((txt) => {
        const n = parseInt((txt.match(/합계 (\d+)건/) || txt.match(/정책 (\d+)건/) || [])[1], 10);
        cy.log(`이상행위 경보 정책 ${n}건`);
        if (n === 0) cy.contains('경보가 없습니다.').should('be.visible');
      });
      cy.log('✅ 이상행위 탭 확인 완료');
    }

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 이력 UI 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] 그룹 탭 「전체 건수」 단추 위치 (!1594-6 · Mantis 39113)
  //   통합 · 그룹 탭 검색 조건 머리의 단추 순서 · 높이가 같고, 「전체 건수」는 머리에만 하나 (표 본문에 따로 뜬 단추 없음)
  //   그룹 탭 : 검색 → 「전체 건수」 → 「전체: N」 표시 · 단추 비활성
  //   조회 전용 · 기록 cypress/probe/U03_39113.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString() };
    const note = () => cy.writeFile('cypress/probe/U03_39113.json', R, { log: false });
    const H = 'https://10.10.54.21:18443';

    // 검색 조건 머리 = 「검색 조건」 제목에서 위로 올라가 「검색」 단추를 처음 품는 요소
    const headInfo = (key) => cy.get('body').then(($b) => {
      const hl = $b.find('.c-headline').filter((i, e) => vis(e) && /검색 조건/.test(tx(e)))[0];
      let head = hl;
      while (head && ![...head.querySelectorAll('button')].some((b) => vis(b) && /^검색$/.test(tx(b)))) head = head.parentElement;
      const btns = head ? [...head.querySelectorAll('button')].filter((b) => vis(b) && tx(b)) : [];
      const allCnt = $b.find('button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /^전체 건수$/.test(tx(e))).toArray();
      R[key] = {
        머리단추: btns.map(tx),
        높이: btns.map((b) => Math.round(b.getBoundingClientRect().height)),
        전체건수단추수: allCnt.length,
        전체건수_머리안: allCnt.filter((b) => head && head.contains(b)).length,
      };
      note();
    });

    it('[2.9.10.0] 그룹 탭 「전체 건수」 단추 위치 · 동작 (!1594-6 · 39113)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();
      cy.visit(`${H}/logcatch/record/accessLog/comprehensiveLog`);
      cy.wait(5000);
      cy.get('.tab-btn', { timeout: 20000 }).contains('통합').click({ force: true });
      cy.wait(3000);
      headInfo('통합');
      cy.get('.tab-btn').contains('그룹').click({ force: true });
      cy.wait(4000);
      headInfo('그룹');

      // 그룹 탭 : 검색 → 전체 건수
      // 단추 글자에 아이콘 이름(search)이 섞여 있어 innerText 기준으로 「검색」 단추를 찾음
      cy.get('button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && tx(e) === '검색').first().click({ force: true });
      cy.wait(5000);
      cy.get('button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /^전체 건수$/.test(tx(e))).first().click({ force: true });
      // 확인 창 「전체 건수 — 조회에 많은 시간이 소요될 수 있습니다. 진행 하시겠습니까?」 → 확인
      cy.get('.v-dialog--active', { timeout: 10000 }).filter((i, e) => vis(e) && /전체 건수/.test(tx(e))).last().then(($d) => {
        R.그룹_확인창 = tx($d[0]).slice(0, 80);
        cy.wrap($d).find('button').filter((i, e) => vis(e) && tx(e) === '확인').first().click({ force: true });
      });
      // 「전체: N」 또는 일치 건수 글자가 나올 때까지 최대 60초
      cy.get('body', { timeout: 60000 }).should(($b) => {
        const t = $b.find('*').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.children.length === 0 && /전체\s*[:：]\s*[\d,]+|일치/.test(tx(e))).toArray().map(tx);
        expect(t.length, '「전체: N」 표시').to.be.greaterThan(0);
      });
      cy.get('body').then(($b) => {
        R.그룹_전체표시 = $b.find('*').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.children.length === 0 && /전체\s*[:：]\s*[\d,]+|일치/.test(tx(e))).toArray().map(tx).slice(0, 3);
        const b = $b.find('button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /전체 건수|전체\s*[:：]/.test(tx(e)))[0];
        R.그룹_단추후 = b ? { 글자: tx(b), 비활성: b.disabled || b.classList.contains('v-btn--disabled') } : null;
        note();
      });

      // ---------- 판정 ----------
      cy.then(() => {
        const a = R.통합; const g = R.그룹;
        expect(g.전체건수단추수, '[39113] 그룹 탭 「전체 건수」 단추 1개').to.eq(1);
        expect(g.전체건수_머리안, '[39113] 그룹 탭 「전체 건수」가 검색 조건 머리 안').to.eq(1);
        expect(g.머리단추.join(' | '), '[39113] 그룹 탭 머리 단추 순서 = 통합 탭').to.eq(a.머리단추.join(' | '));
        expect(Math.max(...g.높이) - Math.min(...g.높이), '[39113] 그룹 탭 머리 단추 높이 차 2px 이내').to.be.at.most(2);
        expect(R.그룹_단추후 && R.그룹_단추후.비활성, '[39113] 전체 건수 조회 뒤 단추 비활성').to.eq(true);
      });
    });
  }
});  

//코드마지막


 })()
;
