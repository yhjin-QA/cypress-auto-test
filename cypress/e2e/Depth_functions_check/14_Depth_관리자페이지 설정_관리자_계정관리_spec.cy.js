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
  // [12-18] --env ONLY_0039052=1 / ONLY_0039056=1 이면 해당 시나리오만 실행
  beforeEach(function () {
    if (Cypress.env('ONLY_0039052') && !/0039052/.test(this.currentTest.title)) this.skip();
    if (Cypress.env('ONLY_0039056') && !/0039056/.test(this.currentTest.title)) this.skip();   // [12-18] 0039056 만
    if (Cypress.env('ONLY_0038706') && !/0038706/.test(this.currentTest.title)) this.skip();   // [12-18] 0038706 만
    if (Cypress.env('ONLY_0038744') && !/0038744/.test(this.currentTest.title)) this.skip();   // [12-18] 0038744 만
  });
  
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
    // [12-09] 권한 그룹 변경 · 메뉴 권한 · 1003 확인 대상을 이선재(loginid346) → 임시 계정 AutoUser 로 변경 (윤호 승인)
    //   이선재는 인사 DB 에서 빠진 사람이라 더 이상 쓰지 않음 · AutoUser 는 auto 그룹으로 만들어지고 아래에서 삭제됨
    // ==========================================================
    // ==========================================================
    // STEP: [권한 검증] AutoUser 계정으로 접속하여 메뉴 표시 여부 확인
    // ==========================================================
    cy.log('🔄 기존 관리자(admin) 세션 초기화 및 AutoUser 로그인 준비');
    // 긴 로그인 코드를 지우고 만든 커맨드 딱 1줄로 처리! (세션 초기화도 알아서 해줍니다)
    cy.login('AutoUser', 'Manager1!');
    cy.log('✅ AutoUser (auto 그룹) 로그인 성공');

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
    // STEP: [관리자 계정] AutoUser(AutoUser) 권한 그룹 원복 (ComplianceManagers)
    // ==========================================================
    cy.log('🔄 [관리자 계정] AutoUser 권한 그룹 원복 시작 (ComplianceManagers)');

    // 1. 관리자 계정 테이블(두 번째 테이블)에서 'AutoUser' 행 클릭
    cy.get('table').eq(1).within(() => {
        cy.contains('a', 'AutoUser').click({ force: true });
    });
    
    // 팝업 애니메이션 대기
    cy.wait(1000); 

    // 팝업이 정상적으로 열렸는지 검증
    cy.get('input[aria-label="이름"]', { timeout: 10000 }).should('be.visible').and('have.value', '오토유저');


    // [12-09 · 2.9.11.0 !1734-1 · Mantis 0039494] ComplianceManagers 는 부서장 전용이 됨
    //   부서장이 아닌 AutoUser를 ComplianceManagers 로 저장 → 400 · code 1003 (「부서장이 아닌 사용자에게는 … 줄 수 없습니다」) 인데 화면에 안내 없음
    //   → (1) 거부(1003) 되는지 확인 · 화면 안내 여부 기록  (2) 원복하지 않고 auto 그룹 유지 (윤호 확인)
    //   AutoUser는 늘 auto 그룹 (관리자 계정 목록 1쪽에 보임)
    const pickGroup = (name) => {
      cy.contains('label', '권한 그룹').closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(1000);
      cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', new RegExp(`^\\s*${name}\\s*$`)).click({ force: true });
      cy.wait(500);
    };
    const D14A = {};
    cy.log('🔒 [!1734-1] 부서장이 아닌 계정에 ComplianceManagers → 거부(1003) 확인');
    pickGroup('ComplianceManagers');
    // [12-16 · 2.9.12.0 !1876 0039494] 비부서장 계정에 부서장 권한 그룹 「선택 제한 안내」가 생김 → 선택 직후 안내 · 선택값 기록
    cy.wait(800);
    cy.get('body').then(($b) => {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight);
      D14A.선택안내 = $b.find('.v-snack__content, .v-dialog--active, .v-alert, [role="alert"], .v-messages__message, .error--text').filter((i, e) => vis(e) && /부서장/.test(e.textContent || '')).toArray().map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200));
      const sel = $b.find('label').filter((i, e) => /권한 그룹/.test(e.textContent || '')).closest('.v-input').find('.v-select__selections')[0];
      D14A.선택값 = sel ? (sel.textContent || '').trim() : null;
    });
    cy.intercept('POST', '**/manager-account').as('cmAdmin');
    cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
    cy.wait('@cmAdmin').then((x) => {
      const body = x.response && x.response.body;
      D14A.상태 = x.response && x.response.statusCode;
      D14A.code = body && body.code;
      D14A.message = body && body.message;
    });
    cy.wait(1500);
    cy.get('body').then(($b) => {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight);
      D14A.화면안내 = $b.find('.v-snack__content, .v-dialog--active, .v-alert, [role="alert"]').filter((i, e) => vis(e) && /부서장/.test(e.textContent || '')).toArray().map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150));
      if (!D14A.화면안내.length) D14A.관찰_0039494 = '거부(1003) 사유가 화면에 표시되지 않음';
      D14A.시각 = new Date().toISOString();
      cy.writeFile('cypress/probe/D14A_1003.json', D14A, { log: false });
      // [12-16 · 2.9.12.0 0039494 해결] 두 가지 모두 허용
      //   (가) 서버 거부 400 · 1003 + 화면에 거부 사유(부서장) 안내
      //   (나) 화면에서 선택이 막혀 그룹이 바뀌지 않은 채 저장 200 + 「부서장」 제한 안내 (아래에서 auto 그룹 유지 확인)
      if (D14A.상태 === 400) {
        expect(String(D14A.code), '[!1734-1] 거부 코드 1003').to.eq('1003');
        expect(D14A.화면안내, '[0039494] 거부 사유(부서장) 화면 안내').to.not.be.empty;
      } else {
        cy.log(`ℹ️ [0039494] 저장 ${D14A.상태} · 선택값 「${D14A.선택값}」 · 선택 안내 ${JSON.stringify(D14A.선택안내)}`);
        expect([...(D14A.선택안내 || []), ...(D14A.화면안내 || [])], '[0039494] 비부서장 부서장 권한 그룹 선택 제한 안내').to.not.be.empty;
      }
    });

    // [12-09] 1003 거부 뒤 창을 닫고, AutoUser 가 auto 그룹 그대로인지(거부된 저장이 반영되지 않았는지) 확인
    // [12-09] 수정은 창이 아니라 편집 「페이지」(/logcatch/config/managerAccount?managerId=…) → 새로고침하면 HTTP 404 (Mantis 0039496) 이므로 하단 「취소」로 목록 복귀
    // [12-16] 저장이 200 으로 끝나면 이미 목록으로 돌아와 있음 → 편집 화면일 때만 「취소」
    cy.url().then((u) => {
      if (/managerAccount\?/.test(u)) {
        cy.get('button').filter(':visible').filter((i, e) => /^\s*취소\s*$/.test(e.textContent || '')).last().click({ force: true });
        cy.wait(2500);
      }
    });
    cy.url().should('include', 'manageAccount');
    cy.get('table').eq(1).within(() => {
        cy.contains('tr', 'AutoUser').within(() => {
            cy.contains('td', 'auto 그룹').should('be.visible');
        });
    });
    cy.log('🎉 거부(1003) 뒤에도 AutoUser = auto 그룹 유지 확인');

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

  // ==========================================
  // [12-18 추가 · 0039052 · 0038707 재발 확인] 권한 그룹 추가 → 휴지통 → 삭제 · 운영 이력 [Manager Role] Create/Delete
  //   (2.9.11.0 .51 확인 Pass 기준) 테스트 그룹 QA_auto_39052 하나만 만들고 바로 지움 · 관리자 계정 · 기존 그룹은 건드리지 않음
  //   추가 화면(윤호 캡처) : 이름 · 설명 · 읽기 전용 · 권한(메뉴별 보기/수정) · 저장/취소 — 권한은 「점검 보기」 하나
  //   1. 시작 전 : 남은 QA_auto_39052 있으면 지움
  //   2. 추가 → 목록에 생김 · 휴지통 활성 → 「삭제하시겠습니까?」 → 확인 → 목록에서 사라지고 쪽 표시 건수 -1
  //   3. 소속 관리자가 있는 그룹 · 기본 그룹(Viewers · Managers …) 휴지통은 비활성 (조회만)
  //   4. 운영 이력 「변경 이력」 : [Manager Role] : QA_auto_39052 Create · Delete, 발생자 admin
  //   --env ONLY_0039052=1 이면 이 시나리오만 · 기록 cypress/probe/D14G_0039052.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const G = 'QA_auto_39052';
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const K = { 시각: new Date().toISOString() };
    const ksave = () => cy.writeFile('cypress/probe/D14G_0039052.json', K, { log: false });
    const dlg = () => Cypress.$('.v-dialog--active').filter((i, e) => vis(e)).last();
    // [12-18 0039056 3차] 운영 이력에서 「계정관리」 탭을 누르면 주소는 manageAccount 로 바뀌었는데 화면은 운영 이력 표 그대로 남은 경우가 있음
    //   → 계정관리 주소로 바로 들어가고, 「권한 그룹」 이 안 보이면 새로 고침(최대 2번)
    const goAccount = () => {
      cy.visit('/logcatch/settings/admin/manageAccount');
      cy.wait(3000);
      const ready = (left) => cy.get('body').then(($b) => {
        if ($b.find('.c-headline').filter((i, e) => vis(e) && /권한 그룹/.test(tx(e))).length || left <= 0) return;
        cy.reload(); cy.wait(4000);
        ready(left - 1);
      });
      ready(2);
      cy.contains('.c-headline', '권한 그룹', { timeout: 15000 }).should('exist');
      perPage('max');
    };
    // [12-18 4차 실행] 쪽을 넘기면 권한 그룹 순서가 바뀜(1쪽 Viewers·Managers → 다음 실행엔 2쪽) → 쪽 넘김으로는 못 찾음
    //   → 권한 그룹 쪽당 건수를 가장 큰 값으로 바꿔 한 쪽에 모두 보이게 함 · 끝나면 5 로 되돌림(after)
    const perPage = (want) => cy.get('body').then(($b) => {
      const box = pagerBox($b);
      const sel = box ? [...box.querySelectorAll('.v-select')].filter(vis).pop() : null;
      if (!sel) { K[`쪽당건수_${want}`] = '(쪽당 건수 선택 못 찾음)'; ksave(); return; }
      cy.wrap(sel.querySelector('.v-select__slot, .v-select__selections') || sel).click({ force: true });
      cy.wait(800);
      cy.get('body').then(($b2) => {
        const menu = $b2.find('.v-menu__content').filter((i, e) => vis(e)).last();
        const opts = menu.find('.v-list__tile, [role="option"]').filter((i, e) => vis(e)).toArray();
        K[`쪽당건수_목록`] = opts.map(tx); ksave();
        const num = (e) => (/전체|all/i.test(tx(e)) ? 1e9 : Number((tx(e).match(/\d+/) || [0])[0]));
        const pick = want === 'max' ? opts.slice().sort((a, b) => num(b) - num(a))[0] : opts.find((e) => tx(e) === String(want));
        if (!pick) { cy.get('body').type('{esc}'); return; }
        K[`쪽당건수_${want}`] = tx(pick); ksave();
        cy.wrap(pick).click({ force: true });
        cy.wait(1500);
      });
    });
    const groupTable = ($b) => $b.find('table').filter((i, e) => vis(e) && [...e.querySelectorAll('th')].some((th) => /소속된 관리자/.test(tx(th))))[0];
    const groupRows = ($b) => { const tb = groupTable($b); return tb ? [...tb.querySelectorAll('tbody tr')].filter((r) => vis(r) && r.querySelectorAll('td').length > 2) : []; };
    const pagerOf = ($b) => { const tb = groupTable($b); let box = tb; while (box && !box.querySelector('.list-pager-info, .v-datatable__actions__pagination')) box = box.parentElement; const p = box ? tx(box.querySelector('.list-pager-info, .v-datatable__actions__pagination')) : ''; const m = p.match(/\/\s*(\d+)|of\s*(\d+)/); return { 글자: p, 건수: m ? Number(m[1] || m[2]) : null }; };
    const trashOf = (r) => { const i = [...r.querySelectorAll('i, .v-icon')].filter((e) => /fa-trash|delete/.test(e.className + ' ' + tx(e))).pop(); return i ? (i.closest('button') || i) : null; };
    const offOf = (b) => !!(b && (b.disabled || b.classList.contains('v-btn--disabled') || b.getAttribute('disabled') !== null || (b.closest('button') && b.closest('button').disabled)));
    const rowOf = ($b, name) => groupRows($b).find((r) => tx(r.querySelector('td')) === name);
    // [12-18 3차 실행] 저장 201 · 「저장했습니다.」 였으나 권한 그룹이 6개 → 쪽당 5개라 새 그룹은 2쪽에 있음 → 쪽을 넘겨 가며 찾기
    const pagerBox = ($b) => { let box = groupTable($b); while (box && !box.querySelector('.list-pager-info, .v-datatable__actions__pagination')) box = box.parentElement; return box; };
    const seekPage = (name, n = 0) => cy.get('body').then(($b) => {
      if (rowOf($b, name) || n >= 6) return;
      const box = pagerBox($b);
      const nx = box ? [...box.querySelectorAll('i, .v-icon, button')].filter((e) => vis(e) && /chevron_right|keyboard_arrow_right|navigate_next/.test(tx(e)) || (e.tagName === 'BUTTON' && /next|다음/i.test(e.getAttribute('aria-label') || ''))).map((e) => e.closest('button') || e).pop() : null;
      if (!nx || offOf(nx)) { K[`쪽넘김_${n}`] = nx ? '마지막 쪽' : `(다음 쪽 버튼 못 찾음 : ${box ? [...box.querySelectorAll('button, i')].map(tx).join('|').slice(0, 120) : '쪽 영역 없음'})`; ksave(); return; }
      cy.wrap(nx).click({ force: true });
      cy.wait(1500);
      seekPage(name, n + 1);
    });
    const removeGroup = (tag) => seekPage(G).then(() => cy.get('body')).then(($b) => {
      const r = rowOf($b, G);
      if (!r) return;
      const tr = trashOf(r);
      K[`${tag}_휴지통`] = tr ? (offOf(tr) ? '비활성' : '활성') : '(못 찾음)'; ksave();
      if (!tr || offOf(tr)) return;
      cy.wrap(tr).click({ force: true });
      cy.wait(1200);
      cy.then(() => {
        const d = dlg();
        K[`${tag}_확인창`] = d.length ? tx(d[0]).slice(0, 120) : '(확인창 없음)'; ksave();
        if (d.length && /삭제/.test(tx(d[0]))) cy.wrap(d.find('button, .v-btn').filter((i, e) => vis(e) && /^(확인|예|삭제)$/.test(tx(e))).last()[0]).click({ force: true });
      });
      cy.wait(2500);
    });

    it('[0039052 · 0038707] 권한 그룹 추가 → 휴지통 삭제 · 삭제 불가 그룹 비활성 · 운영 이력 [Manager Role] (만들고 지움)', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      cy.then(() => { K.시작 = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' '); ksave(); });
      goAccount();
      removeGroup('0_시작전정리');
      goAccount();
      removeGroup('0_시작전정리2');   // 앞선 실패로 2개 남았을 수 있음
      // ---- 추가 ----
      cy.get('body').then(($b) => { K.추가전 = pagerOf($b); ksave(); });
      cy.get('.grid-add-button').filter(':visible').first().click({ force: true });
      cy.wait(2500);
      // [12-18 1차 실행] 「점검 보기」 를 못 찾고 저장 요청도 0건 → 추가 화면 구조 기록 (주소 · 체크박스 줄 · 버튼)
      cy.get('body').then(($b) => {
        K.추가화면_주소 = location.href;
        K.추가화면_체크박스 = $b.find('input[type="checkbox"]').filter((i, e) => vis(e.closest('.v-input') || e)).toArray().slice(0, 12).map((e) => {
          const box = e.closest('.v-input'); let row = box; for (let k = 0; row && k < 4; k++) row = row.parentElement;
          return `${e.getAttribute('aria-label') || ''} | ${tx(box && box.querySelector('label'))} | 줄: ${tx(row).slice(0, 60)}`;
        });
        K.추가화면_버튼 = $b.find('button, .v-btn').filter((i, e) => vis(e)).toArray().map(tx).filter(Boolean).slice(-12);
        ksave();
      });
      A.dumpScreen('D14G_0_추가화면');
      cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(G, { force: true, delay: 0 });
      // [12-18 · Mantis 0039594 보고] 설명은 선택 항목인데 2.9.14.0 .21 은 필수로 막힘
      //   (설명 칸에서 포커스가 빠지면 「필수 입력 항목입니다.」, 비우고 저장 → 저장 안 됨)
      //   KNOWN_0039594 = true  : 수정 전 → 설명을 넣고 수행(나머지 0039052 검증은 그대로)
      //   KNOWN_0039594 = false : 수정 후 → 설명을 비운 채 저장 → 저장되고 이력 남는지까지 검증
      const KNOWN_0039594 = true;
      K.설명입력 = KNOWN_0039594 ? 'auto 0039052 test' : '(비움 · 0039594 수정 확인)';
      if (KNOWN_0039594) {
        cy.get('input[aria-label="설명"], textarea[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0039052 test', { force: true, delay: 0 });
        cy.then(() => { K['0039594'] = '수정 전(KNOWN) — 설명 입력 후 수행 · 설명 비움 저장은 건너뜀'; ksave(); });
      } else {
        cy.then(() => { K['0039594'] = '수정 확인 — 설명 비운 채 저장'; ksave(); });
      }
      // [12-18 2차 실행 기록] 권한 체크박스는 input[aria-label=보기 · 수정] 이 메뉴 순서(점검 · root · 이력 …)대로 있음 → 첫 「보기」 = 점검 보기
      cy.get('input[type="checkbox"][aria-label="보기"]').first().closest('.v-input').then(($v) => {
        const row = (() => { let r = $v[0]; for (let k = 0; r && k < 4; k++) r = r.parentElement; return r; })();
        K.권한_점검보기_줄 = tx(row).slice(0, 40); ksave();
        const hit = $v.find('.v-input--selection-controls__ripple, label').first()[0] || $v[0];
        cy.wrap(hit).click({ force: true });
      });
      cy.wait(500);
      cy.get('input[type="checkbox"][aria-label="보기"]').first().invoke('attr', 'aria-checked').then((v) => { K.권한_점검보기 = v === 'true' ? '고름' : `(안 골라짐 ${v})`; ksave(); });
      cy.wait(500);
      cy.intercept({ method: /^(POST|PUT)$/, url: /\/logcatch\// }).as('g39052');
      cy.get('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '저장' && !e.closest('.v-dialog')).last().click({ force: true });
      cy.wait(1500);
      cy.get('body').then(($b) => { K.저장후_알림 = $b.find('.v-snack__content, .v-alert, .v-messages__message, .error--text').filter((i, e) => vis(e) && !e.closest('button')).toArray().map(tx).filter(Boolean); K.저장후_주소 = location.href; ksave(); });
      cy.then(() => { const d = dlg(); K.저장확인창 = d.length ? tx(d[0]).slice(0, 120) : '(없음)'; ksave(); if (d.length) cy.wrap(d.find('button, .v-btn').filter((i, e) => vis(e) && /^(확인|예|저장)$/.test(tx(e))).last()[0]).click({ force: true }); });
      cy.wait(3000);
      cy.get('@g39052.all').then((xs) => { K.저장요청 = xs.map((x) => `${x.request.method} ${x.request.url.replace(/^https?:\/\/[^/]+/, '')} → ${x.response && x.response.statusCode}`); ksave(); });
      goAccount();
      // 삭제 불가 그룹(기본 그룹)은 1쪽에 있으므로 쪽을 넘기기 전에 기록
      cy.get('body').then(($b) => {
        // [12-18 4차 실행 화면] Viewers(소속 관리자 없음) 휴지통 활성 · 소속 관리자가 있는 그룹은 비활성 → 소속 여부로 기대값을 정함
        K.삭제불가그룹 = groupRows($b).map((x) => { const td = x.querySelectorAll('td'); const 소속 = tx(td[2]) ? '있음' : '없음'; const st = trashOf(x) ? (offOf(trashOf(x)) ? '비활성' : '활성') : '(휴지통 없음)'; return `${tx(td[0])} | 소속 ${소속} : ${st}`; });
        ksave();
      });
      seekPage(G);
      cy.get('body').then(($b) => {
        const r = rowOf($b, G);
        K.추가후 = pagerOf($b); K.추가후_행 = r ? tx(r).slice(0, 120) : '(목록에 없음)';
        const tr = r ? trashOf(r) : null;
        K.새그룹_휴지통 = tr ? (offOf(tr) ? '비활성' : '활성') : '(못 찾음)';
        ksave();
        expect(r, `[0039052] 추가한 권한 그룹 ${G} 목록에 있음`).to.not.eq(undefined);
      });
      A.dumpScreen('D14G_1_추가후');
      // ---- 삭제 ----
      removeGroup('1_삭제');
      goAccount();
      seekPage(G);
      cy.get('body').then(($b) => { K.삭제후 = pagerOf($b); K.삭제후_남음 = !!rowOf($b, G); ksave(); });
      // ---- 운영 이력 ----
      cy.visit('/logcatch/settings/admin/operatingLogs');
      cy.wait(4000);
      cy.get('input[aria-label="검색 대상"]').filter(':visible').click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === '변경 이력').first().click({ force: true });
      cy.wait(800);
      cy.get('body').type('{esc}');
      cy.intercept('POST', '**/logcatch/common/com06/work-history').as('wh39052');
      cy.get('.v-btn__content').filter((i, e) => vis(e) && /^검색/.test(tx(e))).first().click({ force: true });
      cy.wait('@wh39052', { timeout: 30000 }).then((x) => {
        const arr = ((x.response && x.response.body && x.response.body.resultObject) || []);
        const mine = arr.filter((o) => JSON.stringify(o).includes(G));
        K.운영이력 = mine.map((o) => ({ 일시: o.workDate, 발생자: o.managerInfo, 이벤트: o.eventName, 대상: o.targetName, 설명: o.comments }));
        ksave();
      });
      // ---- 판정 ----
      cy.then(() => {
        const has = (re) => (K.운영이력 || []).some((o) => re.test(`${o.대상} ${o.설명} ${o.이벤트}`) && /admin/.test(o.발생자 || ''));
        expect(K.새그룹_휴지통, '[0039052] 소속 계정 없는 새 그룹 휴지통 활성').to.eq('활성');
        expect(K['1_삭제_확인창'] || '', '[0039052] 휴지통 → 「삭제하시겠습니까?」 확인창').to.match(/삭제/);
        expect(K.삭제후_남음, '[0039052] 확인 뒤 목록에서 사라짐').to.eq(false);
        if (K.추가후.건수 != null && K.삭제후.건수 != null) expect(K.삭제후.건수, '[0039052] 쪽 표시 건수 -1').to.eq(K.추가후.건수 - 1);
        (K.삭제불가그룹 || []).forEach((s) => expect(s, '[0039052] 휴지통 : 소속 관리자 있음 → 비활성 · 없음 → 활성').to.match(/소속 있음 : (비활성|\(휴지통 없음\))|소속 없음 : 활성/));
        expect(has(/Manager Role.*(Create|추가)|추가.*Manager Role/), `[0038707] 운영 이력 [Manager Role] : ${G} 추가 · 발생자 admin`).to.eq(true);
        expect(has(/Manager Role.*(Delete|삭제)|삭제.*Manager Role/), `[0038707] 운영 이력 [Manager Role] : ${G} 삭제 · 발생자 admin`).to.eq(true);
      });
    });
    // ==========================================
    // [12-18 추가 · 0039056 재발 확인] 읽기 전용 권한 그룹 계정 로그인 → 404(pageNotFound) 아님 · 헤더 버튼
    //   (2.9.11.0 .51 확인 Pass 기준) 읽기 전용 그룹 4개 + 계정 4개를 만들고 각 계정으로 로그인 → 끝나면 계정 → 그룹 순서로 지움
    //   관리만(QA_auto_ro_adm) · 설정만(QA_auto_ro_set) · 둘 다(QA_auto_ro_both) · 둘 다 없음(QA_auto_ro_none : 분석 보기)
    //   계정 추가(윤호 캡처) : 아이디 · 이름 · 설명 · 권한 그룹 · 신규 패스워드/확인 · 기간 제한 없음 · 첫 로그인 비밀번호 변경 없음(윤호 확인)
    //   1차 : 로그인 성공 · pageNotFound 아님 확인 + 헤더 아이콘 기록(톱니 · 대시보드) → 기록을 보고 헤더 검증 추가 예정
    //   --env ONLY_0039056=1 이면 이 시나리오만 · 기록 cypress/probe/D14G_0039056.json , D14G_ro_<계정>.json
    //   [12-18 2차] 헤더 톱니(i.g-IConfig) · 대시보드(i.g-IDashboard) 검증 추가 · 톱니 누른 뒤 이동 화면 기록
    // ==========================================
    const RO = [
      { g: 'QA_auto_ro_adm', id: 'qaautoroadm', menus: ['관리'], 종류: '관리만' },
      { g: 'QA_auto_ro_set', id: 'qaautoroset', menus: ['설정'], 종류: '설정만' },
      { g: 'QA_auto_ro_both', id: 'qaautoroboth', menus: ['관리', '설정'], 종류: '둘 다' },
      { g: 'QA_auto_ro_none', id: 'qaautoronone', menus: ['분석'], 종류: '둘 다 없음' },
    ];
    const PW56 = 'Manager1!';
    const R = { 시각: new Date().toISOString() };
    const rsave = () => cy.writeFile('cypress/probe/D14G_0039056.json', R, { log: false });
    const accTable = ($b) => $b.find('table').filter((i, e) => vis(e) && [...e.querySelectorAll('th')].some((th) => /접속 가능 IP/.test(tx(th))))[0];
    const accRow = ($b, id) => { const tb = accTable($b); return tb ? [...tb.querySelectorAll('tbody tr')].find((r) => tx(r.querySelector('td')) === id) : undefined; };
    const clickBox = (el) => { const v = el.closest('.v-input') || el; cy.wrap(v.querySelector('.v-input--selection-controls__ripple, label') || v).click({ force: true }); };
    const confirmDel = (tag) => cy.then(() => {
      const d = dlg();
      R[`${tag}_확인창`] = d.length ? tx(d[0]).slice(0, 80) : '(확인창 없음)'; rsave();
      if (d.length && /삭제/.test(tx(d[0]))) cy.wrap(d.find('button, .v-btn').filter((i, e) => vis(e) && /^(확인|예|삭제)$/.test(tx(e))).last()[0]).click({ force: true });
    });
    const removeAcc = (id, tag) => cy.get('body').then(($b) => {
      const r = accRow($b, id);
      if (!r) return;
      const t = trashOf(r);
      if (!t || offOf(t)) { R[`${tag}_${id}`] = '휴지통 비활성/없음'; rsave(); return; }
      cy.wrap(t).click({ force: true });
      cy.wait(1200);
      confirmDel(`${tag}_${id}`);
      cy.wait(2500);
    });
    const removeGrp = (g, tag) => cy.get('body').then(($b) => {
      const r = rowOf($b, g);
      if (!r) return;
      const t = trashOf(r);
      if (!t || offOf(t)) { R[`${tag}_${g}`] = '휴지통 비활성/없음'; rsave(); return; }
      cy.wrap(t).click({ force: true });
      cy.wait(1200);
      confirmDel(`${tag}_${g}`);
      cy.wait(2500);
    });
    const cleanup56 = (tag) => {
      RO.forEach((o) => { goAccount(); removeAcc(o.id, tag); });
      RO.forEach((o) => { goAccount(); removeGrp(o.g, tag); });
    };
    // 권한 줄 이름(「check_box」 앞 글자)으로 「보기」 체크박스 찾기
    // [12-18 2차] 1차는 「관리」 가 검출 아래 「메뉴 관리」 줄에 걸림(qaautoroadm 홈 = 검출 메뉴 관리) → 보이는 줄만 · 아이콘 글자 빼고 이름이 정확히 같을 때만
    const rowLabel = (e) => {
      let row = e.closest('.v-input'); for (let k = 0; row && k < 4; k++) row = row.parentElement;
      return tx(row).split('check_box')[0].trim().split(' ').filter((w) => !/^[a-z_]+$/.test(w)).join(' ');
    };
    const viewBox = ($b, menu) => $b.find('input[type="checkbox"][aria-label="보기"]').toArray()
      .filter((e) => vis(e.closest('.v-input') || e))
      .find((e) => { const l = rowLabel(e); return l === menu || l.startsWith(`${menu} (`); });
    const header = () => cy.document().then((doc) => {
      const els = [...doc.querySelectorAll('button, a, .v-btn, i.v-icon, svg, img')].filter((e) => vis(e) && e.getBoundingClientRect().top < 60 && e.getBoundingClientRect().left > 300);
      return [...new Set(els.map((e) => `${e.tagName.toLowerCase()} | ${tx(e).slice(0, 30)} | ${(e.getAttribute('title') || e.getAttribute('aria-label') || '')} | ${(typeof e.className === 'string' ? e.className : (e.className && e.className.baseVal) || '').slice(0, 60)}`))];
    });

    // [12-18 2차] 한 it 에 모두 넣으니 Chrome 아웃오브메모리 → it 을 나눔(만들기 · 계정별 로그인 4개 · 비교)
    //   1차 기록 : 헤더 톱니 = i.g-IConfig · 대시보드 = i.g-IDashboard (admin 은 둘 다 있음)
    const hdrIcons = () => cy.document().then((doc) => {
      const top = [...doc.querySelectorAll('i.v-icon')].filter((e) => vis(e) && e.getBoundingClientRect().top < 60);
      const has = (c) => top.some((e) => e.classList.contains(c));
      return { 톱니: has('g-IConfig'), 대시보드: has('g-IDashboard') };
    });
    it('[0039056-1] 읽기 전용 권한 그룹 4개 · 계정 4개 만들기', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      goAccount();
      cleanup56('0_시작전정리');
      RO.forEach((o) => {
        goAccount();
        cy.get('.grid-add-button').filter(':visible').first().click({ force: true });
        cy.wait(2500);
        cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(o.g, { force: true, delay: 0 });
        cy.get('input[aria-label="설명"], textarea[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0039056', { force: true, delay: 0 });   // 0039594 : 설명 필수
        cy.get('input[type="checkbox"][aria-label="읽기 전용"]').first().then(($i) => clickBox($i[0]));
        cy.wait(400);
        o.menus.forEach((m) => cy.get('body').then(($b) => {
          const e = viewBox($b, m);
          R[`${o.g}_${m}_보기`] = e ? `찾음 (${rowLabel(e)})` : '(못 찾음)'; rsave();
          if (e) clickBox(e);
          cy.wait(400);
        }));
        cy.get('body').then(($b) => {
          R[`${o.g}_고른것`] = { 읽기전용: $b.find('input[type="checkbox"][aria-label="읽기 전용"]').first().attr('aria-checked'),
            보기_체크된줄: $b.find('input[type="checkbox"][aria-label="보기"]').toArray().filter((e) => e.getAttribute('aria-checked') === 'true').map(rowLabel) };
          rsave();
        });
        cy.intercept('POST', '**/logcatch/common/com05/manager-role').as(`g56_${o.g}`);
        cy.get('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '저장' && !e.closest('.v-dialog')).last().click({ force: true });
        cy.wait(`@g56_${o.g}`, { timeout: 15000 }).then((x) => { R[`${o.g}_저장`] = x.response && x.response.statusCode; rsave(); });
        cy.wait(1500);
      });
      RO.forEach((o) => {
        goAccount();
        cy.get('.grid-add-button').filter(':visible').eq(1).click({ force: true });
        cy.wait(2000);
        cy.get('input[aria-label="아이디"]', { timeout: 10000 }).should('be.visible').clear({ force: true }).type(o.id, { force: true, delay: 0 });
        cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(o.id, { force: true, delay: 0 });
        cy.get('input[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0039056', { force: true, delay: 0 });
        cy.get('input[aria-label="신규 패스워드"]').type(PW56, { force: true, log: false });
        cy.get('input[aria-label="신규 패스워드 확인"]').type(PW56, { force: true, log: false });
        cy.contains('label', '권한 그룹').closest('.v-input').find('.v-input__slot').click({ force: true });
        cy.wait(600);
        cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === o.g).first().click({ force: true });
        cy.wait(400);
        cy.contains('label', '기간 제한 없음').closest('.v-input').then(($v) => clickBox($v.find('input')[0] || $v[0]));
        cy.wait(400);
        cy.get('body').then(($b) => {
          const v = $b.find('label').filter((i, e) => tx(e) === '기간 제한 없음').closest('.v-input').find('input').attr('aria-checked');
          const gsel = tx($b.find('label').filter((i, e) => tx(e) === '권한 그룹').closest('.v-input').find('.v-select__selections')[0]);
          R[`${o.id}_입력`] = { 권한그룹: gsel, 기간제한없음: v }; rsave();
        });
        cy.intercept('POST', '**/logcatch/common/com05/manager-account').as(`a56_${o.id}`);
        cy.get('.v-btn__content').filter(':visible').filter((i, e) => tx(e) === '저장').last().click({ force: true });
        cy.wait(`@a56_${o.id}`, { timeout: 15000 }).then((x) => { R[`${o.id}_저장`] = x.response && x.response.statusCode; rsave(); });
        cy.wait(1500);
      });
      cy.then(() => RO.forEach((o) => {
        expect(R[`${o.g}_저장`], `[0039056] 그룹 ${o.g} 저장`).to.eq(201);
        // [12-18 2차] 윗메뉴 「보기」 를 고르면 아래 메뉴도 함께 체크됨 → 윗메뉴(13개) 중 체크된 것만 비교
        const TOP = ['점검', 'root', '이력', '현황', '자산', '보고', '보관', '분석', '검출', '운영', '관리', '설정 (⚙)', '소명'];
        const want = o.menus.map((m) => (m === '설정' ? '설정 (⚙)' : m));
        const got = [...new Set(((R[`${o.g}_고른것`] || {}).보기_체크된줄 || []).filter((l) => TOP.includes(l)))];
        expect(got.sort().join('·'), `[0039056] 그룹 ${o.g} 윗메뉴 보기 권한 = ${want.join('·')}`).to.eq(want.slice().sort().join('·'));
        expect(R[`${o.id}_저장`], `[0039056] 계정 ${o.id} 저장`).to.eq(201);
      }));
    });
    RO.forEach((o, n) => {
      it(`[0039056-${n + 2}] ${o.종류}(${o.id}) 로그인 → 404 아님 · 톱니 ${o.menus.some((m) => /관리|설정/.test(m)) ? '보임' : '없음'} · 대시보드 없음`, { retries: 0 }, function () {
        A.ignoreErrors();
        A.login(o.id, PW56);
        cy.wait(4000);
        cy.location('href').then((u) => { R[`${o.id}_로그인후주소`] = u; rsave(); });
        cy.get('body').then(($b) => { R[`${o.id}_404`] = /pageNotFound/.test(R[`${o.id}_로그인후주소`] || '') || /Page not found/i.test($b.text()); rsave(); });
        header().then((h) => { R[`${o.id}_헤더`] = h; rsave(); });
        hdrIcons().then((h) => { R[`${o.id}_아이콘`] = h; rsave(); });
        A.dumpScreen(`D14G_ro_${o.id}`);
        // 톱니가 있으면 눌러서 어디로 가는지 기록 (관리만 · 둘 다 → 관리 > 통계 정책 관리 / 설정만 → 설정 > 패스워드 규칙)
        cy.get('body').then(($b) => {
          const g = $b.find('i.v-icon.g-IConfig').filter((i, e) => vis(e) && e.getBoundingClientRect().top < 60)[0];
          if (!g) return;
          cy.wrap(g.closest('button, a') || g).click({ force: true });
          cy.wait(4000);
          cy.location('href').then((u) => { R[`${o.id}_톱니이동`] = u; rsave(); });
          cy.get('body').then(($p) => { R[`${o.id}_톱니화면`] = $p.find('.c-headline, .v-toolbar__title').filter((i, e) => vis(e)).toArray().map(tx).filter(Boolean).slice(0, 6); rsave(); });
          A.dumpScreen(`D14G_ro_${o.id}_톱니`);
        });
        cy.then(() => {
          const ic = R[`${o.id}_아이콘`] || {};
          const gear = o.menus.some((m) => /관리|설정/.test(m));
          expect(R[`${o.id}_404`], `[0039056] ${o.종류}(${o.id}) 로그인 뒤 404(pageNotFound) 아님`).to.eq(false);
          expect(ic.톱니, `[0039056] ${o.종류} : 헤더 관리자 페이지(톱니) ${gear ? '보임' : '없음'}`).to.eq(gear);
          expect(ic.대시보드, `[0039056] ${o.종류} : 운영 권한 없음 → 헤더 대시보드 아이콘 없음`).to.eq(false);
          // [12-18 윤호 확인] admin 톱니 → 관리 > 시스템 > 서버(서버 목록) = 관리 첫 화면 · 설정만 → 설정 첫 화면(패스워드 규칙)
          //   (2.9.11.0 .51 기록의 「통계 정책 관리」 는 그 그룹 권한 기준 첫 화면 · .21 은 관리 전체 보기라 서버가 첫 화면)
          if (gear) {
            const to = o.menus.includes('관리') ? /\/management\/system\/server/ : /\/settings\/passwordRule/;
            expect(R[`${o.id}_톱니이동`] || '', `[0039056] ${o.종류} : 톱니 → ${o.menus.includes('관리') ? '관리 첫 화면(시스템 > 서버)' : '설정 첫 화면(패스워드 규칙)'}`).to.match(to);
          }
        });
      });
    });
    it('[0039056-6] admin 헤더 톱니 · 대시보드 그대로', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      cy.visit('/logcatch');
      cy.wait(4000);
      hdrIcons().then((h) => {
        R.admin_아이콘 = h; rsave();
        expect(h.톱니, '[0039056] admin 헤더 톱니 보임').to.eq(true);
        expect(h.대시보드, '[0039056] admin 헤더 대시보드 보임').to.eq(true);
      });
    });
    after(() => { A.loginAdmin(); goAccount(); cleanup56('9_끝정리'); });

    // ==========================================
    // [12-18 추가 · 0038706 재발 확인] 이상행위 「보기」 만 있는 관리자 → 사용자 이상행위 정책 쓰기 기능(새 정책 · 사용 토글 · 삭제 · 복사 · 가져오기) 막힘
    //   (2.9.10.0 수정확인 기준) 권한 그룹 QA_auto_38706(읽기 전용 N · 이력 보기 · 분석 보기, 수정 없음) + 계정 qaauto38706 만들고 → 로그인 → 정책 화면 확인 → 지움
    //   1차 : 화면 쓰기 버튼 · 카드 토글 · 선택 체크박스 상태 기록 + 「보이면 비활성」 판정 (서버 403 확인은 정책이 실제로 바뀔 수 있어 화면 확인 뒤 따로)
    //   --env ONLY_0038706=1 이면 이 시나리오만 · 기록 cypress/probe/D14G_0038706.json , D14G_706_정책화면.json
    // ==========================================
    const G706 = 'QA_auto_38706';
    const ID706 = 'qaauto38706';
    const S = { 시각: new Date().toISOString() };
    const ssave = () => cy.writeFile('cypress/probe/D14G_0038706.json', S, { log: false });
    const clean706 = () => { goAccount(); removeAcc(ID706, '706정리'); goAccount(); removeGrp(G706, '706정리'); };
    const offEl = (e) => !!(e.disabled || e.getAttribute('disabled') !== null || e.classList.contains('v-btn--disabled') || (e.closest('.v-input') && e.closest('.v-input').classList.contains('v-input--is-disabled')) || (e.closest('button') && e.closest('button').disabled));

    it('[0038706-1] 이상행위 보기만 있는 권한 그룹 · 계정 만들기', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      clean706();
      goAccount();
      cy.get('.grid-add-button').filter(':visible').first().click({ force: true });
      cy.wait(2500);
      cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(G706, { force: true, delay: 0 });
      cy.get('input[aria-label="설명"], textarea[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0038706', { force: true, delay: 0 });   // 0039594 : 설명 필수
      ['이력', '분석'].forEach((m) => cy.get('body').then(($b) => {
        const e = viewBox($b, m);
        S[`${m}_보기`] = e ? '찾음' : '(못 찾음)'; ssave();
        if (e) clickBox(e);
        cy.wait(400);
      }));
      cy.get('body').then(($b) => {
        const TOP = ['점검', 'root', '이력', '현황', '자산', '보고', '보관', '분석', '검출', '운영', '관리', '설정 (⚙)', '소명'];
        S.고른것 = {
          읽기전용: $b.find('input[type="checkbox"][aria-label="읽기 전용"]').first().attr('aria-checked'),
          윗메뉴_보기: [...new Set($b.find('input[type="checkbox"][aria-label="보기"]').toArray().filter((e) => e.getAttribute('aria-checked') === 'true').map(rowLabel).filter((l) => TOP.includes(l)))],
          수정_체크수: $b.find('input[type="checkbox"][aria-label="수정"]').toArray().filter((e) => e.getAttribute('aria-checked') === 'true').length,
        };
        ssave();
      });
      cy.intercept('POST', '**/logcatch/common/com05/manager-role').as('g706');
      cy.get('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '저장' && !e.closest('.v-dialog')).last().click({ force: true });
      cy.wait('@g706', { timeout: 15000 }).then((x) => { S.그룹저장 = x.response && x.response.statusCode; ssave(); });
      cy.wait(1500);
      goAccount();
      cy.get('.grid-add-button').filter(':visible').eq(1).click({ force: true });
      cy.wait(2000);
      cy.get('input[aria-label="아이디"]', { timeout: 10000 }).should('be.visible').clear({ force: true }).type(ID706, { force: true, delay: 0 });
      cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(ID706, { force: true, delay: 0 });
      cy.get('input[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0038706', { force: true, delay: 0 });
      cy.get('input[aria-label="신규 패스워드"]').type(PW56, { force: true, log: false });
      cy.get('input[aria-label="신규 패스워드 확인"]').type(PW56, { force: true, log: false });
      cy.contains('label', '권한 그룹').closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(600);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === G706).first().click({ force: true });
      cy.wait(400);
      cy.contains('label', '기간 제한 없음').closest('.v-input').then(($v) => clickBox($v.find('input')[0] || $v[0]));
      cy.wait(400);
      cy.intercept('POST', '**/logcatch/common/com05/manager-account').as('a706');
      cy.get('.v-btn__content').filter(':visible').filter((i, e) => tx(e) === '저장').last().click({ force: true });
      cy.wait('@a706', { timeout: 15000 }).then((x) => { S.계정저장 = x.response && x.response.statusCode; ssave(); });
      cy.wait(1500);
      cy.then(() => {
        expect(S.그룹저장, `[0038706] 그룹 ${G706} 저장`).to.eq(201);
        expect((S.고른것.윗메뉴_보기 || []).slice().sort().join('·'), '[0038706] 윗메뉴 보기 = 분석·이력').to.eq('분석·이력');
        expect(S.고른것.수정_체크수, '[0038706] 수정 권한 없음').to.eq(0);
        expect(S.고른것.읽기전용, '[0038706] 읽기 전용 아님').to.not.eq('true');
        expect(S.계정저장, `[0038706] 계정 ${ID706} 저장`).to.eq(201);
      });
    });

    it('[0038706-2] 보기만 있는 계정 → 사용자 이상행위 정책 : 새 정책 · 사용 토글 · 삭제 · 복사 · 가져오기 비활성(또는 없음)', { retries: 0 }, function () {
      A.ignoreErrors();
      A.login(ID706, PW56);
      cy.wait(3000);
      A.goAnomaly('사용자 이상행위 정책');
      cy.wait(3000);
      cy.location('href').then((u) => { S.정책화면_주소 = u; ssave(); });
      cy.get('body').then(($b) => {
        const main = $b.find('main, .v-content').first();
        const btns = main.find('button, .v-btn').filter((i, e) => vis(e) && tx(e)).toArray();
        S.버튼 = [...new Set(btns.map((e) => `${tx(e).slice(0, 20)} : ${offEl(e) ? '비활성' : '활성'}`))];
        const tg = $b.find('input[data-role="policy-active-toggle"]').toArray();
        const sel = $b.find('input[data-role="policy-select"]').toArray();
        S.사용토글 = { 전체: tg.length, 활성: tg.filter((e) => !offEl(e)).length };
        S.선택체크 = { 전체: sel.length, 활성: sel.filter((e) => !offEl(e)).length };
        S.쓰기버튼_활성 = btns.filter((e) => /새 정책|^삭제$|복사|가져오기/.test(tx(e)) && !offEl(e)).map((e) => tx(e).slice(0, 20));
        ssave();
      });
      A.dumpScreen('D14G_706_정책화면');
      cy.then(() => {
        expect(S.정책화면_주소 || '', '[0038706] 사용자 이상행위 정책 화면 열림 (보기 권한)').to.not.match(/pageNotFound|accessDeny|\/login/);
        expect(S.사용토글.전체, '[0038706] 정책 카드 사용 토글이 화면에 있음(정책 목록 표시)').to.be.greaterThan(0);
        expect(S.사용토글.활성, '[0038706] 정책 카드 사용 ON/OFF 토글 모두 비활성').to.eq(0);
        expect(S.쓰기버튼_활성, '[0038706] 새 정책 · 삭제 · 복사 · 가져오기 버튼 — 보이면 비활성').to.deep.eq([]);
      });
    });
    // [12-18 1차 기록] 보기만 계정 : 새 정책 · 삭제 · 복사 · 가져오기 버튼은 아예 안 보임 · 사용 토글 38개 모두 비활성 · 선택 체크박스는 활성
    //   → 버튼을 못 찾아서 통과한 것이 아님을 보이려고, 같은 화면을 admin 으로 열어 쓰기 버튼이 보이고 활성인지 비교
    it('[0038706-3] 비교 : admin 은 같은 화면에서 새 정책 등 쓰기 버튼 · 사용 토글 활성', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      A.goAnomaly('사용자 이상행위 정책');
      cy.wait(3000);
      cy.get('body').then(($b) => {
        const main = $b.find('main, .v-content').first();
        const btns = main.find('button, .v-btn').filter((i, e) => vis(e) && tx(e)).toArray();
        const tg = $b.find('input[data-role="policy-active-toggle"]').toArray();
        S.admin_쓰기버튼_활성 = btns.filter((e) => /새 정책|^삭제$|복사|가져오기/.test(tx(e)) && !offEl(e)).map((e) => tx(e).slice(0, 20));
        S.admin_사용토글 = { 전체: tg.length, 활성: tg.filter((e) => !offEl(e)).length };
        ssave();
        expect(S.admin_쓰기버튼_활성.some((x) => /새 정책/.test(x)), '[0038706] admin : 「새 정책」 버튼 보이고 활성 (비교 기준)').to.eq(true);
        expect(S.admin_사용토글.활성, '[0038706] admin : 사용 토글 활성 (비교 기준)').to.be.greaterThan(0);
      });
    });
    after(() => { A.loginAdmin(); clean706(); });

    // ==========================================
    // [12-18 추가 · 0038744 재발 확인] 관리자 언어 English (재로그인 없이) → 이력 > 통합 엑셀 헤더 · 개인정보 유형명 영어
    //   (2.9.11.0 .51 확인 Pass 기준) admin 언어는 건드리지 않음 — 테스트 계정 qaauto38744(권한 그룹 Managers) 를 만들고 그 계정 언어만 바꿈 → 끝나면 계정 삭제
    //   1. 계정 로그인(한국어) → 헤더 지구본 English (재로그인 안 함) → 통합 → 검색 → 엑셀(상세 미포함 · 상세 포함)
    //   2. 엑셀 머리글 : 한글 없음(사용자 정의 유형 QA… 제외) · Connection D/T · Business System · Count · PII Type
    //   3. 개인정보 유형 값 : 한글 없음(사용자 정의 유형 제외) — 업무시스템 · 사용자명 · 메뉴명 · 부서 등 사용자 데이터는 한국어 그대로(정상)
    //   --env ONLY_0038744=1 이면 이 시나리오만 · 기록 cypress/probe/D14G_0038744.json , D14G_744_*.json
    // ==========================================
    const ID744 = 'qaauto38744';
    const E = { 시각: new Date().toISOString() };
    const esave = () => cy.writeFile('cypress/probe/D14G_0038744.json', E, { log: false });
    const hasKo = (s) => /[가-힣]/.test(String(s || ''));
    // [12-18 1차 · 윤호 확인] 사용자가 추가한 개인정보 유형(.21 : 차량번호(신형) · 차량번호(구형) · 도로명 주소 · QA… 등)은 한국어 그대로가 정상
    //   → 「한국어면 실패」 대신 「제품 기본 유형이 한국어로 남으면 실패」 로 판정 (기본 유형 한글 이름 목록 = 이슈 원본 엑셀 머리글)
    const BUILTIN_KO = ['주민등록번호', '계좌 번호', '계좌번호', '이름', '생년월일', '우편번호', '외국인등록번호', '여권번호(신)', '여권번호(구)', '신용카드번호',
      '사업자등록번호', '조합등록번호', '조합주민번호', '군번', '의료보험번호', '건강보험번호', '운전면허번호', '휴대전화번호', '이메일', '전화번호', '주소',
      '휴대전화번호(조합)', '주민등록번호(조합)'].map((s) => s.replace(/\s+/g, ''));
    const userType = (s) => !BUILTIN_KO.includes(String(s || '').replace(/\s+/g, ''));   // 기본 유형 목록에 없는 한국어 이름 = 사용자 추가 유형
    const nrm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    const readX = (file, key) => cy.readFile(`cypress/downloads/${file}`, null).then((buf) => {
      const XLSX = require('xlsx');
      let datas = [new Uint8Array(buf)];
      if (/\.zip$/i.test(file)) {
        const z = XLSX.CFB.read(datas[0], { type: 'array' });
        const ents = z.FullPaths.map((q, i) => ({ q, e: z.FileIndex[i] })).filter((o) => /\.xlsx?$/i.test(o.q) && o.e && o.e.content);
        E[key].zip안 = ents.map((o) => o.q.split('/').pop());
        datas = ents.map((o) => o.e.content);
      }
      let head = null; const rows = [];
      datas.forEach((d) => {
        const wb = XLSX.read(d, { type: 'array' });
        wb.SheetNames.forEach((sn) => {
          const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' });
          const hi = aoa.findIndex((r) => r.map(nrm).some((x) => /^(Count|건수)$/i.test(x)));
          if (hi < 0) return;
          if (!head) head = aoa[hi].map(nrm);
          aoa.slice(hi + 1).filter((r) => r.some((x) => nrm(x))).forEach((r) => rows.push(r.map(nrm)));
        });
      });
      E[key].머리글 = head || [];
      E[key].행수 = rows.length;
      const pi = (head || []).findIndex((h) => /^(PII Type|개인정보 유형)$/i.test(h));
      E[key].유형값 = pi >= 0 ? [...new Set(rows.map((r) => r[pi]).filter(Boolean))].slice(0, 30) : '(유형 열 없음)';
      const pIdx = (head || []).findIndex((h) => /^(PII Type|개인정보 유형)$/i.test(h));
      E[key].머리글_한글 = (head || []).filter((h, i) => hasKo(h) && (i <= pIdx || !userType(h)));   // PII Type 까지 고정 열은 한국어면 무조건 실패
      E[key].사용자추가유형_한국어 = (head || []).filter((h, i) => i > pIdx && hasKo(h) && userType(h));
      E[key].유형값_한글 = Array.isArray(E[key].유형값) ? E[key].유형값.flatMap((v) => v.split(/[,\s]*,\s*/)).filter((v) => hasKo(v) && !userType(v)) : [];
      esave();
    });
    const doX = (key, detail) => {
      E[key] = {};
      let before = [];
      cy.task('readDirectory', 'cypress/downloads').then((f0) => { before = f0; });
      cy.get('.v-btn__content').filter((i, e) => vis(e) && /엑셀 다운로드|excel download/i.test(tx(e))).first().click({ force: true });
      cy.wait(1500);
      cy.get('.v-dialog--active').filter(':visible').last().then(($d) => {
        E[key].창 = tx($d[0]).slice(0, 200);
        const sels = $d.find('.v-select').filter((i, e) => vis(e)).toArray();
        sels.forEach((e) => {
          if (tx(e.querySelector('.v-select__selections'))) return;
          cy.wrap(e).find('.v-select__selections').click({ force: true });
          cy.wait(800);
          cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile').first().click({ force: true });
          cy.wait(500);
        });
        const chk = $d.find('label').filter((i, e) => vis(e) && /상세|detail/i.test(tx(e)))[0];
        E[key].상세체크라벨 = chk ? tx(chk) : null;
        if (chk) {
          const inp = chk.closest('.v-input') && chk.closest('.v-input').querySelector('input[type="checkbox"]');
          const on = inp ? (inp.checked || inp.getAttribute('aria-checked') === 'true') : false;
          if (on !== detail) cy.wrap(chk).click({ force: true });
        }
        E[key].단추 = $d.find('.v-btn__content').filter((i, e) => vis(e)).toArray().map(tx);
        esave();
      });
      cy.get('.v-dialog--active').filter(':visible').last().find('.v-btn__content').filter((i, e) => /^(저장|확인|다운로드|save|ok|confirm|download)$/i.test(tx(e))).first().click({ force: true });
      cy.wait(2000);
      cy.get('body').then(($b) => {
        const ok = $b.find('.v-dialog--active .v-btn__content').filter((i, e) => vis(e) && /^(확인|예|OK|Confirm|Yes)$/i.test(tx(e)))[0];
        if (ok) cy.wrap(ok).click({ force: true });
      });
      const waitX = (n = 0) => cy.task('readDirectory', 'cypress/downloads').then((fs) => {
        const nw = fs.filter((x) => !before.includes(x) && !/\.(crdownload|tmp)$/.test(x));
        if (nw.length || n >= 36) return nw;
        cy.wait(5000, { log: false });
        return waitX(n + 1);
      });
      return waitX().then((nw) => {
        E[key].새파일 = nw; esave();
        const x = nw.find((y) => /\.(zip|xlsx?)$/i.test(y));
        return x ? readX(x, key) : cy.wrap(null, { log: false });
      });
    };
    const LANG_EN = /^(English|영어)$/i;
    const pickEn = () => cy.window().then((win) => cy.get('body').then(($b) => {
      const g = $b.find('i, .v-icon, .material-icons').filter((i, e) => vis(e) && tx(e) === 'language' && !e.closest('.v-dialog, .v-menu__content') && e.getBoundingClientRect().top < 80 && e.getBoundingClientRect().left > win.innerWidth * 0.5)[0];
      E.지구본 = !!g; esave();
      expect(!!g, '[0038744] 헤더 언어(지구본) 단추').to.eq(true);
      cy.wrap(g.closest('button, a, .v-btn') || g).click({ force: true });
      cy.wait(1200);
      cy.get('body').then(($b2) => {
        const clean = (e) => tx(e).replace(/^check\s*/, '').trim();
        const items = $b2.find('.v-menu__content').filter((i, e) => vis(e)).find('.v-list__tile, [role="menuitem"], [role="option"]').filter((i, e) => vis(e) && clean(e)).toArray();
        E.언어목록 = [...new Set(items.map(clean))];
        const it = items.filter((e) => LANG_EN.test(clean(e))).pop();
        esave();
        expect(!!it, `[0038744] 언어 목록에 English (목록: ${E.언어목록.join(', ')})`).to.eq(true);
        cy.wrap(it).click({ force: true });
      });
      cy.wait(3500);
    }));

    it('[0038744] 테스트 계정 언어 English(재로그인 없음) → 통합 엑셀 머리글 · 개인정보 유형명 영어 (계정 만들고 지움)', { retries: 0 }, function () {
      A.ignoreErrors();
      A.loginAdmin();
      goAccount(); removeAcc(ID744, '744정리');
      // ---- 계정 (권한 그룹 Managers · 언어 기본 Korean) ----
      goAccount();
      cy.get('.grid-add-button').filter(':visible').eq(1).click({ force: true });
      cy.wait(2000);
      cy.get('input[aria-label="아이디"]', { timeout: 10000 }).should('be.visible').clear({ force: true }).type(ID744, { force: true, delay: 0 });
      cy.get('input[aria-label="이름"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type(ID744, { force: true, delay: 0 });
      cy.get('input[aria-label="설명"]').filter((i, e) => vis(e.closest('.v-input') || e)).first().clear({ force: true }).type('auto 0038744', { force: true, delay: 0 });
      cy.get('input[aria-label="신규 패스워드"]').type(PW56, { force: true, log: false });
      cy.get('input[aria-label="신규 패스워드 확인"]').type(PW56, { force: true, log: false });
      cy.contains('label', '권한 그룹').closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(600);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === 'Managers').first().click({ force: true });
      cy.wait(400);
      cy.contains('label', '기간 제한 없음').closest('.v-input').then(($v) => clickBox($v.find('input')[0] || $v[0]));
      cy.wait(400);
      cy.intercept('POST', '**/logcatch/common/com05/manager-account').as('a744');
      cy.get('.v-btn__content').filter(':visible').filter((i, e) => tx(e) === '저장').last().click({ force: true });
      cy.wait('@a744', { timeout: 15000 }).then((x) => { E.계정저장 = x.response && x.response.statusCode; esave(); });
      cy.wait(1500);
      // ---- 테스트 계정 로그인 → English (재로그인 없음) ----
      A.login(ID744, PW56);
      cy.wait(3000);
      pickEn();
      cy.visit('/logcatch/record/accessLog/comprehensiveLog');
      cy.wait(5000);
      cy.get('body').then(($b) => {
        E.통합화면_단추 = $b.find('.v-btn__content').filter((i, e) => vis(e) && tx(e)).toArray().map(tx).slice(0, 20);
        esave();
        const s = $b.find('.v-btn__content').filter((i, e) => vis(e) && /^(search\s*)?(검색|search)$/i.test(tx(e)))[0];
        if (s) cy.wrap(s).click({ force: true });
      });
      cy.wait(5000);
      cy.get('body').then(($b) => { E.통합화면_행수 = $b.find('tbody tr').filter((i, e) => vis(e) && e.children.length > 3).length; esave(); });
      A.dumpScreen('D14G_744_통합_English');
      doX('상세미포함', false);
      cy.wait(3000);
      doX('상세포함', true);
      cy.then(() => {
        expect(E.계정저장, `[0038744] 계정 ${ID744} 저장`).to.eq(201);
        ['상세미포함', '상세포함'].forEach((k) => {
          const h = (E[k] && E[k].머리글) || [];
          expect((E[k].새파일 || []).length, `[0038744] 엑셀(${k}) 파일 내려옴`).to.be.greaterThan(0);
          ['Connection D/T', 'Business System', 'Count', 'PII Type'].forEach((c) => expect(h, `[0038744] 엑셀(${k}) 머리글 「${c}」`).to.include(c));
          expect(E[k].머리글_한글, `[0038744] 엑셀(${k}) 머리글 : 고정 열 · 기본 유형 열 한국어 없음 (사용자 추가 유형은 한국어 그대로)`).to.deep.eq([]);
          expect(E[k].유형값_한글, `[0038744] 엑셀(${k}) 개인정보 유형 값 : 기본 유형 한국어 없음 (사용자 추가 유형 제외)`).to.deep.eq([]);
        });
      });
    });
    after(() => { A.loginAdmin(); goAccount(); removeAcc(ID744, '744끝정리'); });
    after(() => { A.loginAdmin(); goAccount(); removeGroup('9_끝정리'); goAccount(); removeGroup('9_끝정리2'); perPage('5'); });
  }
});  

//코드마지막


 })()
;
