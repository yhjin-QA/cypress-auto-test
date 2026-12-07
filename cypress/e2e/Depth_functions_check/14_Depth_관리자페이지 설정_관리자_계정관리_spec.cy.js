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
  
  it('14_Depth_관리자페이지 설정_관리자_계정관리 자동화 시나리오', () => {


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
    // STEP : 관리자 - 설정 - 관리자 - 계정 관리탭
    // ==================================================
    //설정 클릭
    cy.log('--- [설정] 메뉴 클릭 ---');
    cy.contains('button.side-menu', '설정').should('be.visible').click({ force: true });
    // 설정 > 관리자  서브메뉴 클릭 
    cy.wait(3000)
    
    cy.log('--- 서브메뉴 [관리자] 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("관리자")').filter(':visible').click({ force: true });
    
    cy.wait(3000); // 화면 전환 대기
     
     // 설정 > 관리자 > [계정관리] 탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('계정관리').last().click({ force: true });
    cy.wait(3000);
    
    // =================================================
    // 1. [권한 그룹] 섹션 검증 (첫 번째 테이블)
    // =================================================
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '권한 그룹').should('exist');
    // v버튼 확인
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
    // 1번 테이블 헤더 확인 (첫 번째 테이블은 eq(0) 생략 가능하지만 명시하면 더 안전함)
    cy.get('table').first().within(() => {
    cy.contains('th', '이름').should('be.visible');
    cy.contains('th', '설명').should('be.visible');

    //3.0.5.1191_r35135 가로 스크롤 영향으로 보이지않음. 존재로 대체 
    cy.contains('th', '소속된 관리자').should('exist');
    cy.contains('th', '읽기 전용').should('exist');
    });
    // 1번 추가 버튼 확인
    cy.get('.grid-add-button').first().should('be.visible');
    // =================================================
    // 2. [관리자 계정] 섹션 검증 (두 번째 테이블)
    // =================================================
    cy.contains('.c-headline', '관리자 계정').should('exist');
    // v버튼 확인 (부모 찾기 방식 유지 - 아주 좋습니다)
    cy.contains('관리자 계정').closest('.v-card__actions').find('.material-icons').contains('keyboard_arrow_down').should('be.visible');
    // 2번 테이블 헤더 확인 (핵심 수정 부분 ⭐)
    // 작성하신 eq(1) 로직을 '모든 컬럼'에 적용합니다.
    cy.get('table').eq(1).within(() => {
    // 이 안에서는 오직 '두 번째 테이블' 내부만 검사합니다.
    cy.contains('th', '아이디').should('be.visible');
    cy.contains('th', '이름').should('be.visible');      // 중복 문제 완벽 해결!
    cy.contains('th', '조건').should('be.visible');      // 혹시 1번 테이블에 상태가 생겨도 안전함
    cy.contains('th', '권한 그룹').should('be.visible');
    cy.contains('th', '이메일').should('be.visible');
    cy.contains('th', '접속 가능 IP').should('be.visible');
   });
   // 2번 추가 버튼 확인 (작성하신 코드)
   cy.get('.grid-add-button').eq(1).should('be.visible');

   
   cy.log('✅ 설정 - 관리자 - [계정관리] 출력 확인 완료');

    // 페이지목록 함수화 
    // 페이지목록 25개로 변경하고 싶을 때 (기본값)
    cy.changePageRow('25');

   

    // ================================================================
    // [관리자 계정] 이선재(loginid346) auto 그룹으로 소속된 권한그룹 변경하기
    // =================================================================
    cy.log('👤 [관리자 계정] 이선재 권한 그룹 변경 시작');

    // 1. 관리자 계정 테이블(두 번째 테이블)에서 '이선재' 행 클릭
    cy.get('table').eq(1).within(() => {
        // [수정] td(칸)가 아니라 실제 클릭 이벤트가 걸려있는 a(링크) 태그를 정확히 타겟팅합니다.
        cy.contains('a', 'loginid346').click({ force: true });
    });
    
    // 상세 정보 수정 화면(팝업)이 열릴 때까지 애니메이션 대기
    cy.wait(1000); 

    // 팝업이 정상적으로 열렸는지 검증 (이선재의 이름이 입력창에 있는지 확인)
    cy.get('input[aria-label="이름"]', { timeout: 10000 }).should('be.visible').and('have.value', '이선재');


   // 2. 권한 그룹 콤보박스 클릭 및 'auto 그룹' 선택
    cy.log('🔄 권한 그룹을 "auto 그룹"으로 변경');
    
    cy.then(() => {
        // [1] 명확하게 '권한 그룹'이라는 <label> 태그를 먼저 찾습니다.
        // 그리고 부모 요소인 .v-input으로 올라간 뒤, 클릭 가능한 알맹이(.v-input__slot)를 클릭해 엽니다.
        cy.contains('label', '권한 그룹')
          .closest('.v-input')
          .find('.v-input__slot')
          .click({ force: true });
          
        cy.wait(1000); // 드롭다운 팝업 애니메이션 대기

        // [2] 화면 하단에 열린 메뉴 팝업 안에서 올려주신 클래스(.v-list__tile__title)인 'auto 그룹'을 클릭합니다.
        cy.get('.v-menu__content')
          .filter(':visible')
          .contains('.v-list__tile__title', 'auto 그룹')
          .click({ force: true });
    });

    // 3. 저장 버튼 클릭 및 API 검증
    cy.log('💾 변경 사항 저장');


    // ⚠️ 주의: 실제 F12 네트워크 탭에서 '저장' 시 호출되는 API 메서드(PUT/POST)와 URL을 확인 후 수정해 주세요!
    // https://10.10.54.21:18443/logcatch/common/com05/manager-account
     cy.intercept('POST', '**/manager-account').as('updateAdmin'); 


    // 저장버튼 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
    cy.wait(1000); 

    // API 통신 완료 대기 (정상적으로 200 OK가 떨어지는지 확인)
    cy.wait('@updateAdmin').its('response.statusCode').should('eq', 200);
    cy.wait(1000); // 팝업 닫힘 및 테이블 갱신 대기


    // ================================================================
    // ✅ 권한 그룹(auto 그룹), 관리자계정 그룹 반영 검증코드
    // ================================================================
    cy.log('✅ 권한 그룹(1번 테이블) 소속된 관리자 반영 확인');
    
    // 화면 위쪽의 첫 번째 테이블(eq(0) 또는 first())을 타겟팅합니다.
    cy.get('table').first().within(() => {
        // 'auto 그룹'이 있는 행(tr)을 찾습니다.
        cy.contains('tr', 'auto 그룹').within(() => {
            // 그 행 안에 '이선재'라는 이름이 포함되어 있는지 검증합니다.
            cy.contains('td', '이선재').should('be.visible');
        });
    });

    cy.log('✅ 관리자 계정(2번 테이블) 권한 그룹 변경 반영 확인');
    
    // 두 번째 테이블(관리자 계정)을 타겟팅
    cy.get('table').eq(1).within(() => {
        // 'loginid346' 아이디가 있는 행(tr)을 정확히 찾습니다.
        cy.contains('tr', 'loginid346').within(() => {
            // 그 행 안에 'auto 그룹'이라는 텍스트가 보이는지 검증합니다.
            cy.contains('td', 'auto 그룹').should('be.visible');
        });
    });

    // ==========================================================
    // STEP: [권한 검증] loginid346 계정으로 접속하여 메뉴 표시 여부 확인
    // ==========================================================
    cy.log('🔄 기존 관리자(admin) 세션 초기화 및 loginid346 로그인 준비');
    // 긴 로그인 코드를 지우고 만든 커맨드 딱 1줄로 처리! (세션 초기화도 알아서 해줍니다)
    cy.login('loginid346', 'Manager1!');
    cy.log('✅ loginid346 (auto 그룹) 로그인 성공');

    // 3. 사이드 메뉴 권한 검증 (배열과 반복문을 사용하여 코드 최적화)
    cy.log('🔍 [auto 그룹] 메뉴 표시 권한 검증 시작');

    const visibleMenus = ['이력', '소명', '보고', '보관', '분석'];
    const hiddenMenus = ['현황', '자산', '검출', '운영'];

    // [검증 1] 보여야 하는 메뉴는 DOM에 존재하고 화면에 보여야 함
    visibleMenus.forEach((menu) => {
        cy.contains('button', menu).should('exist').and('be.visible');
        cy.log(`✅ [표시 정상] ${menu} 메뉴 접근 가능`);
    });

    // [검증 2] 보이지 않아야 하는 메뉴는 렌더링 되지 않았거나, 숨김 처리되어야 함
    hiddenMenus.forEach((menu) => {
        cy.get('body').then(($body) => {
            const $menuBtn = $body.find(`button:contains("${menu}")`);
            if ($menuBtn.length > 0) {
                // 버튼이 존재하더라도 비활성화(disabled) 상태거나 보이지 않아야 함
                cy.wrap($menuBtn).should('not.be.visible');
            } else {
                // 프론트엔드 프레임워크에 의해 아예 DOM에서 제거된 경우 (정상)
                expect($menuBtn.length).to.equal(0);
            }
        });
        cy.log(`✅ [차단 정상] ${menu} 메뉴 접근 불가`);
    });

    // ==========================================================
    // STEP: 검증 완료 후, 원복 작업을 위해 다시 admin 계정으로 복귀
    // ==========================================================
    cy.log('🔄 메뉴 검증 완료. 원복 처리를 위해 admin 계정으로 복귀합니다.');

    cy.login('admin', 'Manager1!');
    cy.wait(3000);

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

  
    // =================================================
    // STEP 관리자 - 설정 - 관리자 - 계정 관리탭
    // ==================================================
    //설정 클릭
    cy.log('--- [설정] 메뉴 클릭 ---');
    cy.contains('button.side-menu', '설정').should('be.visible').click({ force: true });
    // 설정 > 관리자  서브메뉴 클릭 
    cy.wait(3000)
    
    cy.log('--- 서브메뉴 [관리자] 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("관리자")').filter(':visible').click({ force: true });
    
    cy.wait(3000); // 화면 전환 대기
     
     // 설정 > 관리자 > [계정관리] 탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('계정관리').last().click({ force: true });
    cy.wait(3000);
    

    // 💡 (이 아래부터 기존에 작성하신 '원복 코드(ComplianceManagers)'가 이어지면 됩니다!)
    // ==========================================================
    // STEP: [관리자 계정] 이선재(loginid346) 권한 그룹 원복 (ComplianceManagers)
    // ==========================================================
    cy.log('🔄 [관리자 계정] 이선재 권한 그룹 원복 시작 (ComplianceManagers)');

    // 1. 관리자 계정 테이블(두 번째 테이블)에서 '이선재' 행 클릭
    cy.get('table').eq(1).within(() => {
        cy.contains('a', 'loginid346').click({ force: true });
    });
    
    // 팝업 애니메이션 대기
    cy.wait(1000); 

    // 팝업이 정상적으로 열렸는지 검증
    cy.get('input[aria-label="이름"]', { timeout: 10000 }).should('be.visible').and('have.value', '이선재');


    // 2. 권한 그룹 콤보박스 클릭 및 'ComplianceManagers' 선택
    cy.log('🔄 권한 그룹을 "ComplianceManagers"로 원복');
    
    cy.then(() => {
        cy.contains('label', '권한 그룹')
          .closest('.v-input')
          .find('.v-input__slot')
          .click({ force: true });
          
        cy.wait(1000); // 드롭다운 팝업 애니메이션 대기

        // 콤보박스 리스트에서 'ComplianceManagers' 선택
        cy.get('.v-menu__content')
          .filter(':visible')
          .contains('.v-list__tile__title', 'ComplianceManagers')
          .click({ force: true });
    });

    // 3. 저장 버튼 클릭 및 API 검증
    cy.log('💾 원복 사항 저장');
    cy.intercept('POST', '**/manager-account').as('revertAdmin'); 

    // 저장버튼 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
    cy.wait(1000); 

    // API 통신 완료 대기 (정상적으로 200 OK가 떨어지는지 확인)
    cy.wait('@revertAdmin').its('response.statusCode').should('eq', 200);
    cy.wait(1000); // 팝업 닫힘 및 테이블 갱신 대기

  

  // ================================================================
  // ✅ 관리자 계정(2번 테이블)에 원복된 권한 그룹(ComplianceManagers) 반영 검증
  // ================================================================
    cy.log('✅ 권한 그룹(1번 테이블) 원복 결과 교차 검증');
    cy.get('table').first().within(() => {
        // 'ComplianceManagers' 그룹에 다시 '이선재'가 매핑되었는지 확인
        cy.contains('tr', 'ComplianceManagers').within(() => {
            cy.contains('td', '이선재').should('be.visible');
        });
    });

    cy.log('✅ 관리자 계정(2번 테이블) 권한 그룹 원복 반영 확인');
    
    // 두 번째 테이블(관리자 계정)을 타겟팅
    cy.get('table').eq(1).within(() => {
        // 'loginid346' 아이디가 있는 행(tr)을 정확히 찾습니다.
        cy.contains('tr', 'loginid346').within(() => {
            // 그 행 안에 'ComplianceManagers'라는 텍스트가 다시 보이는지 검증합니다.
            cy.contains('td', 'ComplianceManagers').should('be.visible');
        });
    });
    
    cy.log('🎉 이선재 계정 권한 그룹 원래대로 복구 완벽 성공!');

    // 10개로 변경하고 싶을 때 (기본값 : 10)
    cy.changePageRow();
    //cy.changePageRow('25');

    // ==========================================================
    // STEP: [사전 정리] AutoUser 계정 존재 여부 확인 및 조건부 삭제 - 예외처리
    // ==========================================================
    cy.log('🧹 [사전 정리] 이전 테스트 잔재(AutoUser) 확인 중...');

    cy.get('table').eq(1).then(($table) => {
        // 테이블 내부에 'AutoUser'라는 텍스트를 가진 행(tr)이 존재하는지 확인
        if ($table.find('tr:contains("AutoUser")').length > 0) {
            cy.log('⚠️ 기존 AutoUser 계정 발견! 먼저 삭제를 진행합니다.');
            
            // 삭제 API 인터셉트
            cy.intercept('POST', '**/manager-account*').as('preDeleteAdmin');
            
            // AutoUser 행을 찾아서 휴지통 클릭
            cy.wrap($table)
              .find('tr:contains("AutoUser")')
              .find('.fa-trash')
              .click({ force: true });
              
            cy.wait(500); // 팝업 대기
            
            // 삭제 확인 팝업 처리
            cy.get('body').then(($body) => {
                if ($body.find('.v-card:contains("삭제")').length > 0) {
                    cy.contains('.v-card', '삭제')
                      .find('button')
                      .contains('확인')
                      .click({ force: true });
                }
            });
            
            // API 통신 성공 검증 및 테이블 갱신 대기
            cy.wait('@preDeleteAdmin').its('response.statusCode').should('eq', 200);
            cy.wait(1000); 
            
            cy.log('✅ 기존 AutoUser 계정 사전 삭제 완료!');
        } else {
            // AutoUser가 없으면 아무것도 하지 않고 부드럽게 넘어감
            cy.log('✅ 기존 AutoUser 계정이 없습니다. 바로 신규 추가를 진행합니다.');
        }
    });
    

    // ==========================================================
    // STEP :[관리자 계정] 신규 계정 추가 (AutoUser)
    // ==========================================================
    cy.log('👤 [관리자 계정] 신규 계정(AutoUser) 추가 시작');

    // 1. 관리자 계정(두 번째 테이블) 영역의 '+' 추가 버튼 클릭
    // eq(1)을 사용하여 정확히 두 번째 테이블 헤더 영역의 추가 버튼을 누릅니다.
    cy.get('.grid-add-button').eq(1).click({ force: true });
    
    // 추가 팝업 애니메이션 대기
    cy.wait(1000); 

    // 팝업이 정상적으로 열렸는지 확인 (아이디 입력창 존재 유무)
    cy.get('input[aria-label="아이디"]', { timeout: 10000 }).should('be.visible');


    // 2. 신규 관리자 기본 정보 입력
    cy.log('📝 신규 계정 정보 입력 중...');
    cy.get('input[aria-label="아이디"]').type('AutoUser', { force: true });
    cy.get('input[aria-label="이름"]').type('오토유저', { force: true });
    cy.get('input[aria-label="설명"]').type('오토테스트', { force: true });
    
    cy.get('input[aria-label="신규 패스워드"]').type('Manager1!', { force: true });
    cy.get('input[aria-label="신규 패스워드 확인"]').type('Manager1!', { force: true });

    // 3. 권한 그룹 콤보박스 클릭 및 'auto 그룹' 선택
    cy.log('🔄 권한 그룹을 "auto 그룹"으로 선택');
    cy.then(() => {
        cy.contains('label', '권한 그룹')
          .closest('.v-input')
          .find('.v-input__slot')
          .click({ force: true });
          
        cy.wait(500); // 드롭다운 애니메이션 대기

        cy.get('.v-menu__content')
          .filter(':visible')
          .contains('.v-list__tile__title', 'auto 그룹')
          .click({ force: true });
    });

    // 4. 저장 버튼 클릭 및 API 검증
    cy.log('💾 신규 관리자 계정 저장');
    
    // ⚠️ 신규 추가 API는 보통 POST를 사용합니다. 네트워크 탭에서 URL 확인 후 수정하세요!
    //https://10.10.54.21:18443/logcatch/common/com05/manager-account
    cy.intercept('POST', '**/manager-account').as('addAdmin'); 

    // 저장버튼 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
    cy.wait(1000); 

    // API 통신 성공 검증
    cy.wait('@addAdmin').its('response.statusCode').should('eq', 201);
    cy.wait(1000); // 팝업 닫힘 및 테이블 갱신 대기


    // 5. 검증코드 
    cy.log('✅ 신규 관리자 계정 추가 결과 검증');

    // 혹은 50개로 변경하고 싶을 때 (파라미터 전달)
    cy.changePageRow('25');
    
    // [검증 1] 관리자 계정(2번 테이블)에 새로 만든 'AutoUser'이 존재하는지 확인
    cy.get('table').eq(1).within(() => {
        cy.contains('tr', 'AutoUser').within(() => {
            cy.contains('td', '오토유저').should('be.visible');
            cy.contains('td', 'auto 그룹').should('be.visible');
        });
    });

    // [검증 2] 권한 그룹(1번 테이블)의 'auto 그룹' 소속 관리자에 '오토유저'가 들어갔는지 확인
    cy.get('table').first().within(() => {
        cy.contains('tr', 'auto 그룹').within(() => {
            cy.contains('td', '오토유저').should('be.visible');
        });
    });

    cy.log('🎉 신규 관리자 계정(AutoUser) 추가 완벽 성공!');

    // ==========================================================
    // [12-03 · Mantis 0036940] 관리자 계정 수정 — 이메일 · 접속 가능 IP 를 바꿔 저장하면 다시 열었을 때 그 값이어야 함
    //   대상 : 방금 만든 임시 계정 AutoUser (운영 계정은 건드리지 않음 · 바로 아래에서 삭제됨)
    //   확인 중 실패해도 AutoUser 삭제까지 진행한 뒤, 맨 끝에서 판정 (기록 : cypress/probe/D14A_0036940.json)
    // ==========================================================
    const R36940 = { 시각: new Date().toISOString(), 이메일값: 'autouser@logcatch.com', IP값: '10.10.0.99' };
    const n36940 = () => cy.writeFile('cypress/probe/D14A_0036940.json', R36940, { log: false });
    const vis36940 = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    // [12-03 사용자 확인] 아이디를 누르면 창이 아니라 「편집 화면」(페이지)이 열림 · 이메일 · IP 는 아래 화살표가 있는 입력 목록(콤보박스) → 값 입력 후 Enter 로 추가
    const open36940 = () => {
      cy.get('table').eq(1).within(() => { cy.contains('a', 'AutoUser').click({ force: true }); });
      cy.get('input[aria-label="이름"]', { timeout: 10000 }).filter(':visible').should('have.value', '오토유저');
      cy.wait(1000);
    };
    const box36940 = ($b, lb) => {
      const inp = $b.find(`input[aria-label="${lb}"]`).filter((i, e) => vis36940(e))[0];
      return inp ? { inp, box: Cypress.$(inp).closest('.v-input')[0] } : null;
    };
    const vals36940 = (bx) => (bx ? [...bx.box.querySelectorAll('.v-chip__content, .v-select__selection')].map((e) => e.innerText.replace(/close|cancel/g, '').trim()).filter(Boolean).concat(bx.inp.value ? [bx.inp.value] : []) : null);

    // 1. 편집 화면에서 이메일 · IP 입력
    open36940();
    cy.get('body').then(($b) => {
      R36940.입력칸 = $b.find('input').filter((i, e) => vis36940(e)).toArray().map((e) => e.getAttribute('aria-label') || '').filter(Boolean);
      const em = box36940($b, '이메일');
      const ip = box36940($b, 'IP');
      R36940.이메일칸 = !!em;
      R36940.IP칸 = !!ip;
      R36940.입력전_이메일 = vals36940(em);
      R36940.입력전_IP = vals36940(ip);
      n36940();
      if (em) { cy.wrap(em.inp).click({ force: true }).type(`${R36940.이메일값}{enter}`, { force: true }); cy.get('body').type('{esc}', { force: true }); }
      if (ip) { cy.wrap(ip.inp).click({ force: true }).type(`${R36940.IP값}{enter}`, { force: true }); cy.get('body').type('{esc}', { force: true }); }
    });
    cy.wait(800);
    cy.get('body').then(($b) => { R36940.저장전_이메일 = vals36940(box36940($b, '이메일')); R36940.저장전_IP = vals36940(box36940($b, 'IP')); n36940(); });
    // 2. 저장 (요청에 값이 실렸는지 기록)
    cy.intercept('POST', '**/manager-account').as('edit36940');
    cy.get('.v-btn__content').filter(':visible').filter((i, e) => (e.innerText || '').trim() === '저장').last().click({ force: true });
    cy.wait('@edit36940', { timeout: 20000 }).then((x) => {
      const body = typeof x.request.body === 'string' ? x.request.body : JSON.stringify(x.request.body || '');
      R36940.저장응답 = x.response && x.response.statusCode;
      R36940.요청에이메일 = body.includes(R36940.이메일값);
      R36940.요청에IP = body.includes(R36940.IP값);
      n36940();
    });
    cy.wait(2500);
    // 저장 뒤 목록으로 돌아오지 않았으면 취소로 나감
    cy.get('body').then(($b) => {
      if ($b.find('input[aria-label="이름"]').filter((i, e) => vis36940(e)).length) {
        const x = $b.find('.v-btn__content').filter((i, e) => vis36940(e) && (e.innerText || '').trim() === '취소')[0];
        if (x) { cy.wrap(x).click({ force: true }); cy.wait(1500); }
      }
    });
    // 3. 다시 열어 값 확인
    open36940();
    cy.get('body').then(($b) => {
      R36940.다시연_이메일 = vals36940(box36940($b, '이메일'));
      R36940.다시연_IP = vals36940(box36940($b, 'IP'));
      n36940();
      const x = $b.find('.v-btn__content').filter((i, e) => vis36940(e) && (e.innerText || '').trim() === '취소')[0];
      if (x) cy.wrap(x).click({ force: true });
    });
    cy.wait(1500);
    // 4. 목록 행에도 이메일 · IP 가 보이는지 기록
    cy.get('table').eq(1).then(($t) => {
      const tr = $t.find('tr').filter((i, e) => (e.innerText || '').includes('AutoUser'))[0];
      R36940.목록행 = tr ? tr.innerText.replace(/\s+/g, ' ').trim() : null;
      n36940();
    });

    // ==========================================================
    // [2.9.10.0 !1525 · Mantis 38926] 관리자 IP 입력 형식 검증 — IPv4 가 아닌 값은 오류 안내 · 저장 안 됨 (AutoUser 로 확인 · 취소로 나감)
    //   잘못된 값 : abc · 12345 · 999.1.1.1 · 10.10.58.0/24 · 10.10.58.*  → 「IPv4 형식에 맞게 입력해 주세요.」
    //   기록 : cypress/probe/D14A_38926.json · 판정은 AutoUser 삭제 뒤
    // ==========================================================
    const R38926 = { 시각: new Date().toISOString(), 값별: {} };
    const BAD_IPS = ['abc', '12345', '999.1.1.1', '10.10.58.0/24', '10.10.58.*'];
    const ERR_IP = /IPv4\s*형식에\s*맞게/;
    let saveReq38926 = 0;
    cy.intercept('POST', '**/manager-account', (req) => { saveReq38926 += 1; }).as('save38926');
    BAD_IPS.forEach((bad) => {
      open36940();
      cy.get('body').then(($b) => {
        const ip = box36940($b, 'IP');
        if (!ip) { R38926.값별[bad] = { IP칸: false }; return; }
        cy.wrap(ip.inp).click({ force: true }).type(`${bad}{enter}`, { force: true });
        cy.get('body').type('{esc}', { force: true });
      });
      cy.wait(800);
      cy.then(() => { R38926.값별[bad] = R38926.값별[bad] || {}; R38926.값별[bad].저장전요청수 = saveReq38926; });
      cy.get('.v-btn__content').filter(':visible').filter((i, e) => (e.innerText || '').trim() === '저장').last().click({ force: true });
      cy.wait(2500);
      cy.get('body').then(($b) => {
        const txt = $b[0].innerText;
        const r = R38926.값별[bad];
        r.오류안내 = ERR_IP.test(txt);
        r.칩에남음 = (vals36940(box36940($b, 'IP')) || []).some((v) => v.includes(bad));
        r.저장요청 = saveReq38926 - r.저장전요청수;
        r.편집화면유지 = $b.find('input[aria-label="이름"]').filter((i, e) => vis36940(e)).length > 0;
        cy.writeFile('cypress/probe/D14A_38926.json', R38926, { log: false });
        const x = $b.find('.v-btn__content').filter((i, e) => vis36940(e) && (e.innerText || '').trim() === '취소')[0];
        if (x) cy.wrap(x).click({ force: true });
      });
      cy.wait(1500);
    });

    // ==========================================================
    // STEP : [관리자 계정] 신규 계정 데이터(AutoUser) 삭제 (클린업)
    // ==========================================================
    cy.log('🗑️ [관리자 계정] 신규 계정(AutoUser) 삭제 시작');

    // 삭제 API 대기 준비 (보통 삭제는 DELETE 메서드를 사용합니다)
    cy.intercept('POST', '**/manager-account*').as('deleteAdmin');

    // 1. 관리자 계정(2번 테이블)에서 삭제 버튼(휴지통) 클릭
    cy.get('table').eq(1).within(() => {
        // 'AutoUser'가 있는 행(tr)을 정확히 찾습니다.
        cy.contains('tr', 'AutoUser').within(() => {
            // 알려주신 클래스명 중 식별하기 가장 좋은 '.fa-trash'를 찾아 클릭합니다.
            cy.get('.fa-trash').click({ force: true });
        });
    });

    cy.wait(1000); // 삭제 확인 팝업 대기

    // 2. "삭제하시겠습니까?" 팝업 확인 버튼 클릭
    cy.get('body').then(($body) => {
        // 팝업창 텍스트가 "삭제"와 관련된 문구일 경우를 모두 커버하는 방어 로직
        if ($body.find('.v-card:contains("삭제")').length > 0) {
            cy.log('⚠️ 삭제 확인 팝업 발견! 확인 버튼을 클릭합니다.');
            cy.contains('.v-card', '삭제') // 팝업창 영역
              .find('button')
              .contains('확인')
              .click({ force: true });
        }
    });

    // 3. API 통신 성공 검증
    // 정상 삭제 시 200(OK) 또는 204(No Content) 상태 코드가 떨어집니다.
    cy.wait('@deleteAdmin').its('response.statusCode').should('eq', 200);
    cy.wait(1000); // 팝업 닫힘 및 테이블 갱신 대기


    // 4. 삭제 결과 교차 검증
    cy.log('✅ 계정 삭제 결과 교차 검증');

    // 혹은 페이지 목록 25개로 변경하고 싶을 때 (파라미터 전달)
    cy.changePageRow('25');
    
    // [검증 1] 관리자 계정(2번 테이블)에서 'AutoUser' 행이 완전히 사라졌는지 확인 (.should('not.exist'))
    cy.get('table').eq(1).within(() => {
        cy.contains('tr', 'AutoUser').should('not.exist');
    });

    // [검증 2] 권한 그룹(1번 테이블)의 'auto 그룹'에서도 '오토테스터' 이름이 빠졌는지 확인
    cy.get('table').first().within(() => {
        cy.contains('tr', 'auto 그룹').within(() => {
            cy.contains('td', '오토테스터').should('not.exist');
        });
    });

    cy.log('🎉 테스트용 신규 계정(AutoUser) 삭제 성공!');

    // [38926 판정] 잘못된 IP 는 오류 안내 + 저장 요청 없음
    cy.then(() => {
      BAD_IPS.forEach((bad) => {
        const r = R38926.값별[bad] || {};
        expect(r.IP칸 !== false, `[38926] 편집 화면 IP 칸 (${bad})`).to.eq(true);
        expect(r.오류안내, `[38926] 잘못된 IP ${bad} → 「IPv4 형식에 맞게 입력해 주세요.」`).to.eq(true);
        expect(r.저장요청, `[38926] 잘못된 IP ${bad} 는 저장 요청이 나가지 않음`).to.eq(0);
      });
    });
    // [0036940 판정] AutoUser 삭제 뒤에 판정 (실패해도 임시 계정이 남지 않게)
    cy.then(() => {
      expect(R36940.이메일칸 && R36940.IP칸, `[0036940] 편집 화면에 이메일 · IP 입력칸 (찾은 칸: ${(R36940.입력칸 || []).join(', ')})`).to.eq(true);
      expect(R36940.저장응답, '[0036940] 이메일 · IP 수정 저장 응답').to.eq(200);
      expect((R36940.다시연_이메일 || []).join(' '), '[0036940] 저장 후 다시 연 이메일').to.include(R36940.이메일값);
      expect((R36940.다시연_IP || []).join(' '), '[0036940] 저장 후 다시 연 IP').to.include(R36940.IP값);
    });

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 설정 - 관리자 - [계정 관리] 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });
   
  });

  // ==========================================
  // [2.9.10.0] 관리자 알림 정책 추가 창 (설정 > 관리자 > 관리자 알림)
  //   !1657 · Mantis 37096 : 빈 값 저장 → 취소 → 다시 「+」 → 이전 오류 문구 없음 · 다시 빈 값 저장 → 필수 오류 다시 표시
  //   !1555 · Mantis 38894 : 간격 0 그대로 저장 → 막힘 (저장 요청이 나가면 결함) · 정책 유형 고르면 간격 기본 60
  //   [안전] 저장 요청(POST · PUT)은 가로채 서버에 보내지 않음 (응답 400) → 정책이 생기지 않아 매일 다시 돌려도 됨
  //   기록 cypress/probe/D14N_알림.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString(), 저장요청: [] };
    const note = () => cy.writeFile('cypress/probe/D14N_알림.json', R, { log: false });
    // 추가 화면은 창(dialog)이 아니라 목록 아래 펼쳐지는 「관리자 알림 정책 설정 추가」 영역 (12-07 실행 화면)
    //   → 그 제목에서 위로 올라가 「저장」 단추를 처음 품는 요소 · 없으면 열린 창
    const dlg = () => cy.get('body', { log: false }).then(($b) => {
      const hl = $b.find('.c-headline, .v-card__title, h3, h4, span, div').filter((i, e) => vis(e) && e.children.length <= 2 && /^관리자 알림 정책 설정/.test(tx(e)))[0];
      let box = hl;
      while (box && ![...box.querySelectorAll('button')].some((b) => vis(b) && /^저장$/.test(tx(b)))) box = box.parentElement;
      const el = box || $b.find('.v-dialog--active').filter((i, e) => vis(e)).last()[0];
      expect(el, '관리자 알림 정책 설정 추가 영역').to.exist;
      return cy.wrap(el, { log: false });
    });
    const errs = ($d) => $d.find('.v-messages__message, .error--text .v-messages__wrapper, .v-messages.error--text').filter((i, e) => vis(e) && tx(e)).toArray().map(tx);
    const snap = (key) => dlg().then(($d) => {
      const fields = $d.find('.v-input').filter((i, e) => vis(e)).toArray().map((e) => {
        const inp = e.querySelector('input, textarea');
        return { 라벨: tx(e.querySelector('label')), 값: inp ? inp.value : '', 선택: tx(e.querySelector('.v-select__selections')), 오류: e.classList.contains('error--text') };
      });
      R[key] = { 제목: tx($d.find('.c-headline, .v-card__title, .v-toolbar__title').filter((i, e) => /관리자 알림/.test(tx(e)))[0]), 칸: fields, 오류문구: errs($d), 단추: $d.find('button').filter((i, e) => vis(e) && tx(e)).toArray().map(tx) };
      note();
    });
    const openAdd = () => {
      cy.get('body').then(($b) => {
        const hl = $b.find('.c-headline').filter((i, e) => vis(e) && /정책 목록/.test(tx(e)))[0];
        let card = hl; while (card && !card.querySelector('table')) card = card.parentElement;
        const add = card ? [...card.querySelectorAll('.material-icons, i')].find((e) => vis(e) && tx(e) === 'add') : null;
        R.추가단추 = !!add;
        cy.wrap(add ? (add.closest('button') || add) : $b.find('.grid-add-button:visible')[0]).click({ force: true });
      });
      cy.wait(1500);
    };
    const clickBtn = (re) => dlg().find('button').filter((i, e) => vis(e) && re.test(tx(e))).first().click({ force: true });

    it('[2.9.10.0] 관리자 알림 추가 창 — 이전 오류 초기화 (!1657) · 간격 0 저장 차단 (!1555)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();
      cy.get('.g-IConfig', { timeout: 20000 }).should('be.visible').click({ force: true });
      cy.wait(2500);
      cy.contains('button.side-menu', '설정', { timeout: 20000 }).click({ force: true });
      cy.wait(1000);
      cy.get('.v-list__tile__title').filter(':contains("관리자")').filter(':visible').first().click({ force: true });
      cy.wait(2500);
      cy.get('.v-btn__content').filter(':visible').contains('관리자 알림').last().click({ force: true });
      cy.wait(3000);

      // ---- !1657 : 빈 값 저장 → 오류 → 취소 → 다시 열기 ----
      openAdd();
      snap('처음연창');
      clickBtn(/^저장$/);
      cy.wait(1500);
      snap('빈값저장후');
      clickBtn(/^취소$/);
      cy.wait(1500);
      openAdd();
      snap('다시연창');
      clickBtn(/^저장$/);
      cy.wait(1500);
      snap('다시빈값저장후');

      // ---- !1555 : 이름 · 설명 · 정책 유형 채우고 간격은 그대로 → 저장 ----
      dlg().then(($d) => {
        const named = (re) => $d.find('.v-input').filter((i, e) => vis(e) && re.test(tx(e.querySelector('label')))).first();
        const nm = named(/정책\s*이름|정책명|이름/).find('input, textarea').first();
        if (nm.length) cy.wrap(nm).clear({ force: true }).type('zz_auto_알림간격0', { force: true });
        const ds = named(/설명/).find('input, textarea').first();
        if (ds.length) cy.wrap(ds).clear({ force: true }).type('cypress 간격 0 저장 차단 확인 (저장 안 됨)', { force: true });
        const tp = named(/정책\s*유형|유형|타입/);
        if (tp.length) {
          cy.wrap(tp).find('.v-select__slot, .v-input__slot').first().click({ force: true });
          cy.wait(800);
          cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile').then(($o) => {
            R.정책유형목록 = $o.toArray().map(tx);
            const m = $o.toArray().find((e) => /메모리/.test(tx(e))) || $o[0];
            cy.wrap(m).click({ force: true });
          });
          cy.wait(1000);
        }
      });
      snap('유형고른뒤');
      // 유형을 고르면 나오는 기준값 칸(「메모리」 등, 1 ~ 100)은 30 으로 채움 → 저장이 막히면 간격 0 때문인지 가려짐 (릴리스 노트 재현 : 메모리 30%)
      dlg().then(($d) => {
        const th = $d.find('.v-input').filter((i, e) => vis(e) && /^(메모리|디스크|CPU)$/.test(tx(e.querySelector('label')))).first().find('input').first();
        R.기준값칸 = th.length ? true : false;
        if (th.length) cy.wrap(th).clear({ force: true }).type('30', { force: true });
      });
      // 간격 칸이 있으면 0 으로 (기본값이 60 이면 그 값을 기록한 뒤 0 으로 바꿈)
      dlg().then(($d) => {
        const iv = $d.find('.v-input').filter((i, e) => vis(e) && /간격/.test(tx(e.querySelector('label')))).first();
        R.간격칸 = iv.length ? { 라벨: tx(iv.find('label')[0]), 값: (iv.find('input')[0] || {}).value, 선택: tx(iv.find('.v-select__selections')[0]) } : null;
        note();
        const inp = iv.find('input:not([type="hidden"])').first();
        if (inp.length && !inp.prop('readonly')) cy.wrap(inp).clear({ force: true }).type('0', { force: true });
      });
      // 저장 요청은 서버로 보내지 않음 (기록만) — 목록 조회 등이 막히지 않도록 이 저장 직전에만 가로챔
      cy.intercept({ method: /^(POST|PUT)$/, url: /\/logcatch\/(api|manager|settings|alarm|notice|noti)/i }, (req) => {
        if (/login|logout|session|token|operation-history|search-condition/i.test(req.url)) return;
        R.저장요청.push({ 시각: new Date().toISOString(), method: req.method, url: req.url.replace(/^https?:\/\/[^/]+/, ''), body: JSON.stringify(req.body || '').slice(0, 300) });
        req.reply({ statusCode: 400, body: { message: 'blocked by cypress (D14N)' } });
      });
      clickBtn(/^저장$/);
      cy.wait(2000);
      snap('간격0저장후');
      cy.get('body').then(($b) => { R.안내 = $b.find('.v-snack__content, .v-dialog--active').filter((i, e) => vis(e)).toArray().map(tx).slice(0, 3); note(); });
      clickBtn(/^취소$/);
      cy.wait(1000);

      // ---------- 판정 ----------
      cy.then(() => {
        note();
        expect(R.추가단추, '정책 목록 「+」 단추').to.eq(true);
        expect(R.빈값저장후.오류문구.length, '빈 값 저장 → 필수 오류 표시').to.be.greaterThan(0);
        expect(R.다시연창.오류문구, '[!1657] 다시 연 추가 창에 이전 오류 문구 없음').to.deep.eq([]);
        expect(R.다시연창.칸.filter((c) => c.오류).map((c) => c.라벨), '[!1657] 다시 연 추가 창에 빨간 칸 없음').to.deep.eq([]);
        expect(R.다시빈값저장후.오류문구.length, '[!1657] 다시 빈 값 저장 → 필수 오류 다시 표시').to.be.greaterThan(0);
        expect(R.간격칸, '[!1555] 간격 칸').to.not.eq(null);
        expect(R.간격칸.값, '[!1555] 정책 유형을 고르면 간격 기본 60').to.eq('60');
        const ivc = (R.간격0저장후.칸 || []).find((c) => /간격/.test(c.라벨));
        expect(ivc && ivc.오류, '[!1555] 간격 0 → 간격 칸 오류 표시').to.eq(true);
        expect(R.간격0저장후.칸.filter((c) => c.오류 && !/간격/.test(c.라벨)).map((c) => c.라벨), '간격 말고 다른 칸 오류 없음 (간격 0 때문에 막힌 것)').to.deep.eq([]);
        expect(R.저장요청.map((r) => `${r.method} ${r.url}`), '[!1555] 간격 0 은 저장 요청이 나가지 않음 (막힘)').to.deep.eq([]);
      });
    });
  }
});  

//코드마지막


 })()
;
