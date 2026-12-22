// [2.9.7 현행화] 파일 다운로드 그룹 콤보
// - 같은 aria-label 요소가 2개 → 보이는 input을 직접 클릭(원래 동작). 칩 선택으로 input이 숨으면 칩이 있는 v-input의 slot 클릭
// - 메뉴는 현재 활성(menuable__content__active) 메뉴만 확인
const groupField = () =>
  cy.get('input[aria-label="파일 다운로드 그룹"]').then(($inputs) => {
    const $vis = $inputs.filter(':visible');
    cy.log(`파일 다운로드 그룹 input: 전체 ${$inputs.length} / 보임 ${$vis.length}`);
    if ($vis.length) return cy.wrap($vis.first());
    const $withChip = $inputs.closest('.v-input').filter((i, el) => Cypress.$(el).find('.v-chip').length > 0);
    return cy.wrap(($withChip.length ? $withChip : $inputs.closest('.v-input')).first().find('.v-input__slot'));
  });

const pickDownloadGroup = (name, attempt = 1) => {
  groupField().click({ force: true });
  cy.wait(1000);
  cy.get('.menuable__content__active').filter(':visible').last().then(($m) => {
    const hit = [...$m.find('.v-list__tile__title')].some((el) => el.textContent.includes(name));
    if (hit) {
      cy.wrap($m).contains('.v-list__tile__title', name).click({ force: true });
    } else if (attempt < 3) {
      cy.log(`🔁 파일 다운로드 그룹 목록 재시도 (${attempt}회) - "${name}" 없음`);
      cy.get('body').type('{esc}');
      cy.wait(1500);
      pickDownloadGroup(name, attempt + 1);
    } else {
      throw new Error(`파일 다운로드 그룹 목록에 "${name}" 없음 - 열린 메뉴: ${$m.text().trim().slice(0, 200)}`);
    }
  });
};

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

  
  it('로그캐치 기본동작 체크', () => {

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
    // STEP : 일반모드 -> 관리자페이지 탭 진입(상단관리자 버튼 클릭) 
    // ==========================================
    cy.log('🚀 관리자(톱니바퀴) 버튼 클릭');
    // 1. [검증] 톱니바퀴 아이콘이 화면에 보이는지 확인
    // 설명: 'g-IConfig' 클래스가 설정 아이콘을 의미하는 핵심 식별자입니다.
    cy.get('.g-IConfig').should('be.visible');
    // 2. [클릭] 버튼 클릭
    cy.get('.g-IConfig').should('be.visible').click({ force: true });
    // 3. [대기] 관리자 메뉴가 펼쳐지거나 화면이 이동할 시간 대기
    cy.wait(2000);
    cy.log('✅ 관리자 톱니바퀴 아이콘 클릭 완료');

/*
    // ==========================================
    // STEP 13: 관리자 -관리 탭 서브메뉴 
    // ==========================================
    cy.log('--- [관리] 메뉴 클릭 ---');
    // 설명: button 태그이면서 'side-menu' 클래스를 가진 요소 중 '관리' 텍스트를 찾음
    cy.contains('button.side-menu', '관리').should('be.visible').click({ force: true });
    cy.wait(1000);

    cy.log('--- 서브메뉴 [시스템] 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("시스템")').filter(':visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기


    // 관리 > 시스템 > 서버탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('서버').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    //플러스 아이콘  확인 
    cy.get('.v-icon.fa-plus').should('be.visible');
    // 새로고침 아이콘 확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
    // 돋보기 검색 아이콘 확인
    cy.get('.v-icon.fa-search').should('be.visible');
    cy.contains('.c-headline', '서버 목록 (전체)').should('exist');
    // 검색입련 이름 확인
    cy.get('input[aria-label="이름"]').filter(':visible').should('be.visible');
    // 검색버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // v버튼 아이콘 존재확인
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
     // 표열의 이름 확인 
     cy.get('th').filter(':visible').contains('이름').should('be.visible');
     cy.get('th').filter(':visible').contains('그룹').should('be.visible');
     cy.get('th').filter(':visible').contains('운영 체제 유형').should('be.visible');
     cy.get('th').filter(':visible').contains('IP').should('be.visible');
     // 서버 목록 추가 버튼
     //cy.get('.material-icons').filter(':visible').contains('add').should('be.visible').and('have.class', 'theme--dark');
     // 정책 추가버튼 확인
     cy.get('.material-icons.theme--dark') .contains('add').should('be.visible');
     cy.log('✅ 관리 - 시스템 - [서버]탭 출력 확인 완료 ');


    
    // 관리 > 시스템 > 데이터베이스탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('데이터베이스').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    //데이터베이스 아이콘 확인
    cy.get('.v-icon.fa-database').should('be.visible');
    // 폴더 아이콘 확인 
    cy.get('.v-icon.fa-folder').should('be.visible');
    // 새로고침 아이콘 확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
    // 돋보기 아이콘이 확인
    cy.get('.v-icon.fa-search').should('be.visible');
    cy.contains('.c-headline', '데이터베이스 목록 (전체)').should('exist');
    // 검색입련 이름 확인
    cy.get('input[aria-label="이름"]').filter(':visible').should('be.visible');
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // v버튼 아이콘 존재확인
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
    // 표열의 이름 확인 
    cy.get('th').filter(':visible').contains('이름').should('be.visible');
    cy.get('th').filter(':visible').contains('그룹').should('be.visible');
    cy.get('th').filter(':visible').contains('타입').should('be.visible');
    cy.get('th').filter(':visible').contains('IP').should('be.visible');
    cy.log('✅ 관리 - 시스템 - [데이터베이스]탭 출력 확인 완료 ');


    // 관리 > 시스템 > 업무시스템 탭  클릭
    cy.get('.v-btn__content').filter(':visible').contains('업무시스템').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '필수 사전 설정사항').should('exist');
    // v버튼 아이콘 존재확인
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
    // 타이틀 확인
    cy.contains('span', '인사정보(ON)').filter(':visible').should('be.visible');
    cy.get('span').filter(':visible').contains('데이터베이스').should('be.visible');
    cy.get('span').filter(':visible').contains('Log Tracer').should('be.visible');
    cy.get('span').filter(':visible').contains('이상행위정책').should('be.visible');
    // 업무시스템 그룹 타이틀확인
    cy.contains('.subheading', '업무 시스템 그룹').filter(':visible').should('be.visible');
    // 업무시스템 그룹 + 버튼확인
    cy.get('.v-icon.fa-plus').should('be.visible');
    // 업무시스템 그룹 - 버튼확인
    cy.get('.v-icon.fa-minus').should('be.visible');
    // 업무시스템 그룹 새로고침 버튼확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
    cy.log('✅ 관리 - 시스템 - [업무시스템]탭 출력 확인 완료 ');



    // 관리 > 시스템 > 접속기록수집기탭 클릭
    cy.get('.v-btn__content').filter(':visible').contains('접속기록 수집기').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-title').filter(':visible').contains('접속기록 수집기 관리').should('be.visible');
    cy.get('.subheading').filter(':visible').contains('Log Tracer 그룹').should('be.visible');
    // 그룹 + 버튼확인
    cy.get('.v-icon.fa-plus').should('be.visible');
    // 그룹 - 버튼확인
    cy.get('.v-icon.fa-minus').should('be.visible');
    // 그룹 새로고침 버튼확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
    cy.get('.v-icon').filter(':visible').contains('autorenew').should('be.visible');
    cy.get('.text-label').filter(':visible').contains('WEB Tracer').should('be.visible');
    cy.log('✅ 관리 - 시스템 - [접속기록 수집기]탭 출력 확인 완료 ');

     // 관리 > 시스템 > 접속기록수집기탭 > 접속 기록 수집기 통합 조회 탭 화면 
     cy.get('.tab-title').filter(':visible').contains('접속기록 수집기 통합 조회').click({ force: true });
     cy.wait(3000);
     cy.log('--- 화면 검증 시작 ---');
     cy.contains('.c-headline', '검색 조건').should('exist');
     // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="접속기록 수집기"]').filter(':visible').should('be.visible');
     // cy.get('input[aria-label="상태"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="상태"]').should('exist').and('be.visible');
     // 토글 문구 확인
     cy.get('label').filter(':visible').contains('라이선스 사용 여부').should('be.visible');
     // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
     // 표 열 문구 확인 
     cy.get('th').filter(':visible').contains('이름').should('be.visible');
     cy.get('th').filter(':visible').contains('상태').should('be.visible');
     cy.get('th').filter(':visible').contains('사용건수').should('be.visible');
     cy.get('th').filter(':visible').contains('라이선스 사용 여부').should('be.visible');
     cy.log('✅ 관리 - 시스템 - [접속기록 수집기- 통합조회]탭 출력 확인 완료 ');

 
     // 관리 > 시스템 > 차단 관리 탭  클릭
    cy.get('.v-btn__content').filter(':visible').contains('차단 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
     //달력 아이콘 확인
     //cy.get('.material-icons').filter(':visible').contains('event').should('be.visible');
     // 시작날짜 달력 아이콘확인
     dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
     // 종료날짜 달력 아이콘확인
     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
     // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="Log Tracer"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="계정"]').filter(':visible').should('be.visible');
     // like버튼 확인 
     // [2.9.11.0 !1728 · Mantis 36747] 차단 관리 검색조건의 「like」 칩 → 「포함」 으로 통일 (이전 빌드 like 도 허용)
     cy.get('.v-chip__content').filter(':visible').contains(/^\s*(like|포함)\s*$/).should('be.visible');
     // IP입력란 확인인
     cy.get('input[aria-label="시작 IP"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="종료 IP"]').filter(':visible').should('be.visible');
     // 검색 버튼 확인
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
     // 표 열 문구 확인 
     cy.get('th').filter(':visible').contains('차단 날짜').should('be.visible');
     cy.get('th').filter(':visible').contains('마지막 접속 날짜').should('be.visible');
     cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
     cy.get('th').filter(':visible').contains('로그 수집기').should('be.visible');
     cy.get('th').filter(':visible').contains('사용자 아이피').should('be.visible');
     cy.get('th').filter(':visible').contains('계정').should('be.visible');
     cy.get('th').filter(':visible').contains('차단 해제').should('be.visible');
     cy.log('✅ 관리 - 시스템 - [차단 관리]탭 출력 확인 완료 ');

  

    // 관리 > 시스템 > 워커 노드 관리 탭  클릭
    cy.get('.v-btn__content').filter(':visible').contains('워커 노드 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '워커 노드 상세').should('exist');
    // 검색 문구확인
    cy.get('.vue-treeselect__input').should('be.visible');
    // 기본그룹 폴더 문구 확인
    cy.get('.text-label').filter(':visible').contains('기본 그룹').should('be.visible');
    cy.log('✅ 관리 - 시스템 - [워커 노드 관리]탭 출력 확인 완료 ');



    // 관리 > 시스템 > Proxy 관리 탭  클릭
    cy.get('.v-btn__content').filter(':visible').contains('Proxy 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 검색 조건 이름 입력란 확인
    cy.get('input[aria-label="이름"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label*="Address"]').should('be.visible');
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 표 열 문구 확인 
    cy.get('th').filter(':visible').contains('proxy').should('be.visible');
    cy.get('th').filter(':visible').contains('Proxy Address').should('be.visible');
    cy.get('th').filter(':visible').contains('Logtracer').should('be.visible');
    cy.log('✅ 관리 - 시스템 - [Proxy 관리] 탭 출력 확인 완료 ');

  */

    // 관리 > 정보사용자 / 그룹 관리  서브메뉴 선택 
    cy.contains('button.side-menu', '관리').should('be.visible').click({ force: true });
    cy.wait(1000);
    cy.log('--- 서브메뉴 [정보사용자 / 그룹 관리] 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("정보 사용자 / 그룹 관리")').filter(':visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기
    // 관리 > 정보사용자 / 그룹 관리  > 관리 클릭
    //cy.get('.v-btn__content').filter(':visible').contains('관리').last().click({ force: true });
    cy.log('--- 화면 검증 시작 ---');
    // [12-22 · 2.9.15.0 !2048-2 · Mantis 36182] 정보 사용자 목록 제목 「소속(전체)」 → 「사용자(전체)」 — .21 이 2.9.14 인 동안 둘 다 통과
    cy.contains('.c-headline', /^\s*(소속|사용자)\s*\(전체\)\s*$/).should('exist');
    // 플러스 + 아이콘 확인
    cy.get('.v-icon.fa-plus').should('be.visible');
    // 새로고침 버튼확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
     // 돋보기 아이콘이 확인
     cy.get('.v-icon.fa-search').should('be.visible');
     // 검색 조건 입력란 
     cy.get('input[aria-label="검색 조건"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="값"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="조건"]').filter(':visible').should('be.visible');
     // 검색 버튼 확인
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
     // v버튼 아이콘 존재확인
    cy.get('.material-icons').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
    // 정책 추가버튼 확인
    cy.get('.material-icons.theme--dark') .contains('add').should('be.visible');
     // 표 열 문구 확인 
     cy.get('th').filter(':visible').contains('이름').should('be.visible');
     cy.get('th').filter(':visible').contains('아이디').should('be.visible');
     cy.get('th').filter(':visible').contains('그룹').should('be.visible');
     cy.get('th').filter(':visible').contains('이메일').should('be.visible');
     cy.get('th').filter(':visible').contains('생성일').should('be.visible');

     //기능확인 - 소속조회
     // 소속(전체 )검색조건에서 이름 검색----------------------------------------------------
     // '검색 조건' 콤보박스(input)를 찾아 클릭하여 리스트를 엽니다.
     cy.get('input[aria-label="검색 조건"]').click({ force: true });
     cy.wait(1000);
     // 화면에 나타난 리스트 메뉴 중에서 '이름'을 선택
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '이름').should('be.visible').click({ force: true });
     // '값' 입력창을 찾아 비운 뒤 '사원_1'을 타이핑합니다.
     cy.get('input[aria-label="값"]').should('be.visible').clear().type('사원_1');
     cy.wait(1000);
     //상태 클릭
     cy.get('input[aria-label="조건"]').filter(':visible').click({ force: true });
     cy.wait(1000);
     // 상태 리스트중 '사용자' 클릭
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '사용자').should('be.visible').click({ force: true });
     cy.wait(1000);    
     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });

     //검색결과 검증
     cy.get('td', { timeout: 10000 }).contains('사원_1').should('be.visible');
     //----------------------------------------------------------------------------------------------

     // 소속(전체 )검색조건에서 이름 -> 아이디 검색으로----------------------------------------------------
     // '검색 조건' 콤보박스(input)를 찾아 클릭하여 리스트를 엽니다.
     cy.get('span[title="이름"]').should('be.visible').click({ force: true });
     cy.wait(1000);
     // 화면에 나타난 리스트 메뉴 중에서 '아이디'을 선택
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '아이디').should('be.visible').click({ force: true });
     
     // [2.9.10.0 !1551 퇴직자 재직복구] 고정 계정 loginid2 가 인사 원본에 다시 있어 「사용자」로 복구됨 (11-30 .21 확인 · 의도된 동작)
     //   → 「퇴직자」 조건으로 먼저 검색해 지금 퇴직자인 첫 계정을 고르고, 그 아이디 + 「퇴직자」 로 다시 검색해 확인
     cy.get('input[aria-label="값"]').should('be.visible').clear();
     cy.get('input[aria-label="조건"]').filter(':visible').first().click({ force: true });
     cy.wait(1000);
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '퇴직자').click({ force: true });
     cy.wait(1000);
     cy.get('body').type('{esc}');
     cy.wait(1000);
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(3000);
     cy.get('body').then(($b) => {
       const rows = $b.find('table tbody tr').filter((i, e) => Cypress.$(e).is(':visible') && !e.closest('.v-dialog') && e.querySelectorAll('td').length > 2).toArray();
       const ids = rows.map((r) => (r.querySelectorAll('td')[1].innerText || '').trim()).filter(Boolean);
       cy.writeFile('cypress/probe/B14_퇴직자_아이디.json', { 시각: new Date().toISOString(), 퇴직자아이디: ids }, { log: false });
       if (!ids.length) { cy.log('⚠️ 「퇴직자」 조건 검색 결과 0건 — 아이디 + 퇴직자 검색 확인 건너뜀 (인사 원본 변화)'); return; }
       const rid = ids[0];
       cy.log(`퇴직자 검색 대상 : ${rid} (퇴직자 ${ids.length}명 중 첫 번째)`);
       cy.get('input[aria-label="값"]').should('be.visible').clear().type(rid);
       cy.wait(1000);
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       //검색결과 검증
       cy.get('td', { timeout: 10000 }).contains(rid).should('be.visible');
     });
     //----------------------------------------------------------------------------------------------


     // 소속(전체 )검색조건에서 아이디 -> 이메일 검색으로----------------------------------------------------
     // '검색 조건' 콤보박스(input)를 찾아 클릭하여 리스트를 엽니다.
     cy.get('span[title="아이디"]').should('be.visible').click({ force: true });
     cy.wait(1000);
     // 화면에 나타난 리스트 메뉴 중에서 '아이디'을 선택
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '이메일').should('be.visible').click({ force: true });
    
     cy.get('input[aria-label="값"]').should('be.visible').clear().type('user011@logcatch.com');
     cy.wait(1000);

     // 상태 콤보박스 — '사용자'로 초기화
    // [2.9.7] 숨겨진 '조건' 라벨이 먼저 잡혀 메뉴가 안 열림 → 보이는 조건 input 클릭(첫 번째 상태 선택과 동일 방식)
    cy.get('input[aria-label="조건"]').filter(':visible').first().click({ force: true });
    cy.wait(1000);

     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '사용자').click({ force: true });
     cy.wait(1000);

     cy.wait(1000);    
     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });

     //검색결과 검증
     cy.get('td', { timeout: 10000 }).contains('user011@logcatch.com').should('be.visible');
     //----------------------------------------------------------------------------------------------
     

     cy.log('✅ 관리 - 정보사용자/그룹 관리 - [관리]탭 출력 확인 완료 ');

    // ------------------------------------------------------------------
    // [2.9.8.0 !1310] 「조건」(사용자 상태) 검색 — 상태값을 사용자 기준으로 조회 (Mantis 0037171 회귀 · 조회만)
    //   상태별로 검색해 화면 하단 전체 건수 = 응답 totalCount 인지, 결과가 오는지 확인
    // ------------------------------------------------------------------
    const ST_1310 = ['사용자', '퇴직자', '퇴직 예정자', '휴가자', '기타 휴직 상태'];
    const tx1310 = (e) => (e ? (e.innerText || '') : '').replace(/\s+/g, ' ').trim();
    const byStatus1310 = (page, apiRe, obsKey, check) => {
      const got = {};
      cy.intercept(apiRe, (req) => { req.on('after:response', (res) => { got.last = { url: req.url, body: req.body, total: res.body && res.body.totalCount, list: (res.body && res.body.resultObject) || [] }; }); });
      ST_1310.forEach((st, k) => {
        cy.get('input[aria-label="조건"]').filter(':visible').first().click({ force: true });
        cy.wait(700);
        cy.get('.v-menu__content:visible').last().find('.v-list__tile__title').filter((i, e) => tx1310(e) === st).first().click({ force: true });
        cy.wait(700);
        cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
        cy.wait(3000);
        cy.get('body').then(($b) => {
          const r = got.last || {};
          const q = JSON.stringify(r.body || '') + (r.url || '');
          // [2.9.10.0 !1492] 하단 쪽 표시 : 옛 「1-25 of N」 또는 새 페이저 「1-25 / N」
          const foot = tx1310($b.find('.v-datatable__actions__pagination, .list-pager-info').filter(':visible')[0]);
          // [2.9.10.0] 빈 목록 안내 줄(「조회 결과가 존재하지 않습니다」 · 칸 1개)은 행에서 뺌
          const shown = $b.find('table tbody tr').filter((i, e) => Cypress.$(e).is(':visible') && !e.closest('.v-dialog') && e.querySelectorAll('td').length > 1).length;
          const ids = r.list.map((x) => x.userLoginId || x.userAccountStr || x.userId);
          got[st] = { 요청상태: (q.match(/searchStatus\D{0,3}(\d)/) || [])[1], totalCount: r.total, 응답행: r.list.length, 고유계정: new Set(ids).size, 화면행: shown, 하단: foot };
          cy.writeFile(`cypress/probe/${obsKey}.json`, got, { log: false });
          expect(Number(got[st].요청상태), `${page} 「${st}」 검색 요청 searchStatus`).to.eq(k + 1);
          expect(foot.replace(/,/g, ''), `${page} 「${st}」 하단 전체 건수 = 응답 totalCount(${r.total})`).to.match(new RegExp(`(of|/)\\s*${r.total}\\s*$`));
          check(st, got[st]);
        });
      });
    };
    // 정보 사용자 / 그룹 관리 : 상태별 결과가 화면에 그대로 (probe_298b : 사용자 167 · 퇴직자 5 · 퇴직 예정자 2 · 휴가자 3 · 기타 휴직 5)
    cy.get('input[aria-label="값"]').filter(':visible').clear({ force: true });
    byStatus1310('정보 사용자 / 그룹 관리', /\/common\/com09\/user\/list\?/, 'B14_1310_정보사용자', (st, g) => {
      expect(g.화면행, `정보 사용자 「${st}」 화면 행 = 응답 행`).to.eq(g.응답행);
      expect(g.고유계정, `정보 사용자 「${st}」 같은 계정 중복 없음`).to.eq(g.응답행);
    });
    cy.log('✅ [2.9.8.0 !1310] 정보 사용자 / 그룹 관리 — 조건(사용자 상태)별 검색');


  /*
    cy.wait(2000);
    // 관리 > 클러스터링 서버 관리 서브메뉴 선택 
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(2000);
    cy.log('--- 서브메뉴 [클러스터링 서버 관리] 클릭 ---');
    
    cy.get('.v-list__tile__title').filter(':visible').contains('클러스터링 서버 관리').click({ force: true });
    //cy.contains('.v-list__tile__title', '클러스터링 서버 관리').filter(':visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기
    // 관리 > 클러스터링 서버 관리 > [개인정보 탐색 서버(포그라운드 전용)] 탭 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('개인정보 탐색 서버(포그라운드 전용)').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    cy.contains('.c-headline', '개인정보 탐색 서버').should('exist');
    // 정책 추가 + 버튼 확인
    cy.get('.material-icons.theme--dark') .contains('add').should('be.visible');
    // 표 열 문구 확인 
    cy.get('th').filter(':visible').contains('아이디').should('be.visible');
    cy.get('th').filter(':visible').contains('서버 타입').should('be.visible');
    cy.get('th').filter(':visible').contains('서버 프로토콜').should('be.visible');
    cy.get('th').filter(':visible').contains('서버 ip').should('be.visible');
    cy.get('th').filter(':visible').contains('PORT').should('be.visible');
    cy.get('th').filter(':visible').contains('상세 설명').should('be.visible');
    cy.get('th').filter(':visible').contains('생성일').should('be.visible');
    cy.get('th').filter(':visible').contains('수정일시').should('be.visible');
    cy.get('th').filter(':visible').contains('관리').should('be.visible');
    cy.log('✅ 관리 - 클러스터링 서버 관리 - [개인정보 탐색 서버(포그라운드 전용)]탭 출력 확인 완료 ');
*/

    // 관리 > 내부 파일 다운로드 서브메뉴 선택
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(1000);
    cy.log('--- 서브메뉴 [내부 파일 다운로드] 클릭 ---');
    cy.contains('.v-list__tile__title', '내부 파일 다운로드').should('be.visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기
    // 관리 > 내부 파일 다운로드 > [생성된 파일 목록 조회 / 다운로드] 탭 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('생성된 파일 목록 조회 / 다운로드').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘확인
    dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
    // 종료날짜 달력 아이콘확인
    cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // 검색 조건 입력란 
    cy.get('input[aria-label="파일 다운로드 그룹"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label="조건"]').filter(':visible').should('be.visible');
     // 검색 버튼 확인
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 표 열 문구 확인 
    cy.get('th').filter(':visible').contains('파일 다운로드 그룹').should('be.visible');
    cy.get('th').filter(':visible').contains('제목').should('be.visible');
    cy.get('th').filter(':visible').contains('파일 명').should('be.visible');
    cy.get('th').filter(':visible').contains('시작 시간').should('be.visible');
    cy.get('th').filter(':visible').contains('종료 시간').should('be.visible');
    cy.get('th').filter(':visible').contains('조건').should('be.visible');
    
    
    // 기능확인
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

    // 월 정기점검 보고서 조회하기 -------------------------------------------------------------
    //파일 다운로드 그룹 클릭 
     pickDownloadGroup('월 정기점검 보고서');
     cy.wait(1000);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}');  

     //상태 클릭
     cy.get('input[aria-label="조건"]').filter(':visible').click({ force: true });
     cy.wait(1000);
     // 상태 리스트중 '완료' 클릭
     cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '완료').should('be.visible').click({ force: true });
     cy.wait(1000);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}');    

     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(1000);

     // 검색결과 검증코드
     cy.get('tbody tr').filter((i, el) => {
      const text = Cypress.$(el).text();
      return text.includes('월 정기점검 보고서') || text.includes('Depth검증용 보고서');
    })
    .first() // 혹시 목록에 여러 개가 있다면 가장 최신(첫 번째) 것을 선택
    .within(() => {
    // 2. 보고서 유형 검증
    cy.get('a.ellipsis').contains(/월 정기점검 보고서|Depth검증용 보고서/).should('be.visible');

     // 3. 파일명 검증 — [12-18] Depth 06 확장자 약식(pdf·docx·xlsx·hwp 내보내기)이 돈 뒤에는 맨 위가 .hwp 일 수 있어 보고서 내보내기 확장자 모두 허용
    cy.get('a.font-weight-bold').contains(/.*(월 정기점검 보고서|Depth검증용 보고서).*\.(docx?|pdf|xlsx|hwp|pptx)$/).should('be.visible');

    // 4. 처리 상태 검증
    cy.get('a.ellipsis').contains('완료').should('be.visible');
  });

     //-----------------------------------------------------------------------------------

     // 파일 다운로드 그룹 x버튼 클릭하여 초기화 
     cy.get('input[aria-label="파일 다운로드 그룹"]').closest('.v-input').filter((i, el) => Cypress.$(el).find('.v-chip').length > 0).first().find('.v-input__icon--clear').find('.v-icon').click({ force: true }); 
     cy.wait(1000);

     //접속이력 조회 화면 결과 파일 보고서 조회하기 -----------------------------------------------
     //파일 다운로드 그룹 클릭 
     pickDownloadGroup('접속이력 조회 화면 결과 파일');
     cy.wait(1000);
     // 선택한 컨텍스트 메뉴 닫기
     cy.get('body').type('{esc}'); 
     
     // 검색버튼 클릭 
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(1000);
     // 검색결과 검증코드 
     cy.contains('tbody tr', '접속이력 조회 화면 결과 파일')
     .within(() => {
     cy.get('a.font-weight-bold').contains(/log-excel-.*\.zip/).should('exist');
     cy.get('a').contains('완료').should('be.visible');
      });

     //-----------------------------------------------------------------------------------


     // 

     cy.log('✅ 관리 - 내부 파일 다운로드 - [생성된 파일 목록 조회 / 다운로드]탭 출력 확인 완료 ');

/*
    // 관리 > 메뉴 관리 서브메뉴 선택
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(1000);
    cy.log('--- 서브메뉴 [메뉴 관리] 클릭 ---');
    cy.contains('.v-list__tile__title', '메뉴 관리').should('be.visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기
    cy.log('--- 화면 검증 시작 ---');
    // 좌 상단 폴더 아이콘 확인
    cy.get('.v-icon').filter(':visible').contains('fd folder').should('be.visible');
    //검색문구 확인
    cy.contains('.vue-treeselect__placeholder', '검색').should('be.visible');
    // root문구 라벨 확인
    cy.get('.text-label').filter(':visible').contains('root').should('be.visible');
    cy.log('✅ 관리 - 메뉴 관리 출력 확인 완료 ');

*/
    // [2026-11-25] 메니저 메뉴 코드 관리는 개발이 끝나 주석에서 꺼냄 (메뉴 관리 · 데이터 시각화 관리는 그대로 막아 둠)
    // 관리 > 메니저 메뉴 코드 관리 서브메뉴 선택
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(1000);
    cy.log('--- 서브메뉴 [매니저 메뉴 코드 관리] 클릭 ---');
    // [2.9.11.0 !1734-9 · Mantis 39327] 메뉴 이름 오타 정정 → 「매니저」 로만 통과
    cy.contains('.v-list__tile__title', /^\s*매니저 메뉴 코드 관리\s*$/).should('be.visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기
    cy.log('--- 화면 검증 시작 ---');
    // 새로고침 버튼확인 
    cy.get('.material-icons').filter(':visible').contains('autorenew').should('be.visible');
    // 돋보기 아이콘이 확인
    cy.get('.v-icon.fa-search').should('be.visible');
    // [12-22 · 2.9.15.0 !2048-2 · Mantis 36182] 정보 사용자 목록 제목 「소속(전체)」 → 「사용자(전체)」 — .21 이 2.9.14 인 동안 둘 다 통과
    cy.contains('.c-headline', /^\s*(소속|사용자)\s*\(전체\)\s*$/).should('exist');
    // 검색 조건 입력란 
    cy.get('input[aria-label="이름"]').filter(':visible').should('be.visible');
    // [2.9.9.0] 「상태」 칸 이름이 「조건」으로 바뀜 (probe_298b 11-25)
    cy.get('input[aria-label="조건"]').filter(':visible').should('be.visible');
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 동기화 버튼 확인 
    cy.get('input[aria-label="동기화 그룹 선택"]').filter(':visible').should('be.visible');
    cy.get('.v-btn__content').filter(':visible').contains('동기화').should('be.visible');
     // 표 열 문구 확인 
     cy.get('th').filter(':visible').contains('이름').should('be.visible');
     cy.get('th').filter(':visible').contains('아이디').should('be.visible');
     cy.get('th').filter(':visible').contains('그룹').should('be.visible');
     cy.get('th').filter(':visible').contains('조회가능 업무시스템').should('be.visible');
     cy.get('th').filter(':visible').contains('조회가능 그룹').should('be.visible');
     cy.get('th').filter(':visible').contains('저장').should('be.visible');
     cy.get('th').filter(':visible').contains('개인정보 열람 권한').should('be.visible');
     // 이름 검색 → 사원_160(user160) 1건 · 편집(연필) → 「조회가능 그룹 지정」 창 확인 후 취소 (저장 안 함 · 저장 확인은 14_Depth_관리자페이지 관리_메니저메뉴코드관리)
     cy.get('input[aria-label="이름"]').filter(':visible').first().clear({ force: true }).type('사원_160', { force: true });
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait(3000);
     cy.contains('table tbody tr', 'user160').should('be.visible').find('i.fa-edit').first().click({ force: true });
     cy.wait(2000);
     cy.get('.v-dialog--active').filter(':visible').last().within(() => {
       cy.contains('조회가능 그룹 지정').should('exist'); // 제목 span 이 ellipsis 라 visible 판정이 안 됨
       cy.get('input[aria-label="업무시스템"]').should('exist');
       cy.get('input[aria-label="그룹"]').should('exist');
       cy.get('input[aria-label="개인정보 열람 권한"]').should('exist');
       cy.get('input').filter((i, e) => e.value === '사원_160').should('have.length.at.least', 1);
       cy.contains('button', '취소').click({ force: true });
     });
     cy.wait(1000);
     cy.get('input[aria-label="이름"]').filter(':visible').first().clear({ force: true });
     cy.log('✅ 관리 > 매니저 메뉴 코드 관리 출력 확인 완료');
    // [2.9.8.0 !1310] 메니저 메뉴 코드 관리 : 조건(사용자 상태)별 검색
    //   Mantis 0039239 · probe_298b (11-25) : 같은 계정이 여러 줄로 나와 하단 건수와 화면 행이 어긋남 (퇴직 예정자 「1-1 of 1」에 6줄 · 기타 휴직 「1-4 of 4」에 10줄) — 기록만
    //   [2.9.10.0 !1594-8 · Mantis 0039239 해결] 기록만 → 판정 : 같은 계정 중복 줄 없음 · 화면 행 = 응답 행
    // [12-01 · Mantis 0039336] 메뉴 코드 관리 상태별 건수가 정보사용자와 다름 (퇴직자 1496 / 0 · 사용자 13 / 172 — 정보사용자에 없는 계정이 퇴직자로 표시). 건수 비교는 판정하지 않고 B14_1310_*.json 에 기록만
    byStatus1310('매니저 메뉴 코드 관리', /\/common\/com42\/searchUserAccountRule/, 'B14_1310_메뉴코드', (st, g) => {
      expect(g.고유계정, `매니저 메뉴 코드 관리 「${st}」 같은 계정 중복 줄 없음 (0039239) — 응답 ${g.응답행}줄 · 하단 ${g.하단}`).to.eq(g.응답행);
      expect(g.화면행, `매니저 메뉴 코드 관리 「${st}」 화면 행 = 응답 행`).to.eq(g.응답행);
    });
   
/*
    // 관리 > 데이터 시각화 관리 서브메뉴 선택
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(1000);
    cy.log('--- 서브메뉴 [데이터 시각화 관리] 클릭 ---');
    cy.contains('.v-list__tile__title', '데이터 시각화 관리').should('be.visible').click({ force: true });
    cy.wait(4000); // 화면 전환 대기

    // 관리 > 데이터 시각화 관리  > [대시보드 관리] 탭 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('대시보드 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '대시보드 목록').should('exist');
    // 표 열 문구 확인 
    cy.get('th').filter(':visible').contains('이름').should('be.visible');
    cy.get('th').filter(':visible').contains('생성일').should('be.visible');
    cy.get('th').filter(':visible').contains('변경 일자').should('be.visible');
    cy.get('th').filter(':visible').contains('...').should('be.visible');
    cy.log('✅ 관리 - 데이터 시각화 관리 - [대시보드 관리] 출력 확인 완료');

    
    // 관리 > 데이터 시각화 관리  > [위젯 관리] 탭 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('위젯 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '위젯 목록').should('exist');
    // 표 열 문구 확인
    cy.get('th').filter(':visible').contains('이름').should('be.visible');
    cy.get('th').filter(':visible').contains('위젯 타입').should('be.visible');
    cy.get('th').filter(':visible').contains('생성일').should('be.visible');
    cy.get('th').filter(':visible').contains('변경 일자').should('be.visible');
    cy.get('th').filter(':visible').contains('...').should('be.visible');
    // 정책 추가 + 버튼 확인
    cy.get('.material-icons.theme--dark') .contains('add').should('be.visible');
    cy.log('✅ 관리 - 데이터 시각화 관리 - [위젯 관리] 출력 확인 완료');


    // 관리 > 데이터 시각화 관리  > [차트 관리] 탭 클릭 
    cy.get('.v-btn__content').filter(':visible').contains('차트 관리').last().click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '차트 목록').should('exist');
    cy.get('.v-btn__content').filter(':visible').contains('모든 쿼리 실행').should('be.visible');
    // 표 열 문구 확인
    cy.get('th').filter(':visible').contains('이름').should('be.visible');
    cy.get('th').filter(':visible').contains('설명').should('be.visible');
    cy.get('th').filter(':visible').contains('수정일시').should('be.visible');
    cy.get('th').filter(':visible').contains('..').should('be.visible');
    // 정책 추가 + 버튼 확인
    cy.get('.material-icons.theme--dark') .contains('add').should('be.visible');
    cy.contains('.c-headline', '통계 데이터 조회').should('exist');
    //STATS_% 문구 확인
    cy.get('.subheading').filter(':visible').contains('STATS_%').should('be.visible');
    //돋보기 버튼 확인
    cy.get('.v-icon.fa-search').filter(':visible').should('be.visible');
    cy.log('✅ 관리 - 데이터 시각화 관리 - [차트 관리] 출력 확인 완료');


  
    // [2.9.11.0 !1814] 「통계 모듈 관리」 탭 제거 (미사용 통계 모듈 정리 · 메뉴 주소 404) → 탭이 없어야 함
    cy.get('.v-btn__content').filter(':visible').filter((i, e) => /통계 모듈 관리/.test(e.textContent)).should('have.length', 0);
    cy.log('✅ 관리 - 데이터 시각화 관리 - [통계 모듈 관리] 탭 없음 확인 (!1814)');

*/
    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 관리자페이지 -관리  테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
