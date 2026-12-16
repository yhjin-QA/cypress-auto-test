// [12-10 · Mantis 0039517] 엑셀 다운로드 태스크가 날짜 변환 오류('20260201')로 끝나지 않고 로그를 수 GB 기록 → .21 /home 100% · 서비스 응답 없음
//   진행 중 태스크가 남으면 뒤 요청(엑셀 · 내보내기)도 처리되지 않음 (0039483 증상 동반)
//   → 수정 빌드 전까지 서버 파일 다운로드 요청 단계를 보내지 않고 「생략」만 기록. 수정 확인되면 false 로 바꿀 것
const SKIP_EXCEL_0039517 = false; // [12-15] 2.9.12.0 확인 위해 원복 (다시 문제 생기면 true)
const skipExcel0039517 = (key, what) => {
  cy.log(`⏭️ [0039517] ${what} 생략 — 엑셀 다운로드 태스크 결함 (디스크 가득 참 장애 재발 방지)`);
  cy.writeFile(`cypress/probe/${key}_엑셀생략.json`, { 시각: new Date().toISOString(), 단계: what, 생략_0039517: '엑셀 다운로드 태스크 미종료·로그 수 GB 기록 결함으로 수정 빌드 전까지 생략' }, { log: false });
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
describe('로그캐치 사이트 테스트', () => {
  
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
     
 

       ///////////////////////////////////////////////
       // 검출탭 > 검출 메뉴 관리  서브메뉴 선택 
       /////////////////////////////////////////////// 
       cy.log('🚀 검출 탭 > 검출 메뉴 관리 서브메뉴 선택 ');
       cy.contains('button', '검출').should('be.visible').should('be.visible').click({ force: true });
       cy.wait(2000);
       cy.get('.v-list__tile__title').filter(':contains("검출 메뉴 관리")').filter(':visible').click({ force: true });
       cy.wait(3000); 
      
      //검출탭 > 검출 메뉴 관리 > 메뉴관리 선택 
       cy.contains('.v-btn__content', '메뉴 관리').click({ force: true });
       cy.log('--- 화면 검증 시작 ---');
       // 검색조건 확인
       cy.contains('.c-headline', '검색 조건').should('exist');
       cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
       cy.get('input[aria-label="HTTP Method"]').filter(':visible').should('be.visible');
       cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
       cy.get('.v-label').filter(':visible').contains('메뉴 등록 필요').should('be.visible');
       cy.get('.v-label').filter(':visible').contains('오탐/확정').should('be.visible');
       
       //3.0.3.0_R34785 에서 파일 선택 버튼식으로 변경 
       // 파일선택 확인
       //cy.get('input[type="file"][accept=".xls, .xlsx"]').filter(':visible').should('be.visible');
       
       // 버튼 확인 
       cy.get('.v-btn__content').filter(':visible').contains('들여오기').should('be.visible');
       //3.0.3.0_R34785 에서 파일선택 버튼식으로 변경 
       cy.get('.v-btn__content').filter(':visible').contains('파일 선택').should('be.visible');
       cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').should('be.visible');
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
       // 표 컬럼 확인
       cy.get('th').filter(':visible').contains('발견 일시').should('be.visible');
       cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
       cy.get('th').filter(':visible').contains('URI 주소').should('be.visible');
       cy.get('th').filter(':visible').contains('접속 메뉴').should('be.visible');
       cy.get('th').filter(':visible').contains('행위 유형').should('be.visible');
       cy.get('th').filter(':visible').contains('HTTP Method').should('be.visible');
       cy.get('th').filter(':visible').contains('처리').should('be.visible');

       //기능 확인 1-------------------------------------------------------
       // 메뉴 등록 필요 URI 검색 동작 
       // 업무시스템 - 리눅스_배송관리 선택
       cy.get('.v-icon').filter(':visible').contains('arrow_drop_down').click();
       cy.wait(1000);
       cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true });
       // 업무시스템중 리눅스_배송관리 클릭하는 코드
       cy.contains('.v-list__tile__title', '리눅스_배송관리').should('be.visible').click();
       cy.wait(1000);
       // 선택한 컨텍스트 메뉴 닫기
       cy.get('body').type('{esc}');

       // HTTP Method 클릭하는 코드 
       cy.get('input[aria-label="HTTP Method"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
       cy.wait(1000);
       // HTTP Method중 POST 클릭하는 코드
       cy.get('.v-menu__content').filter(':visible').contains('GET').click({ force: true });
       cy.wait(500);
       cy.get('.v-menu__content').filter(':visible').contains('POST').click({ force: true });
       cy.wait(500);
       // 선택 후 메뉴 닫기
       cy.get('body').type('{esc}');


       // URI 주소 입력하기 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').clear({ force: true }).type('/cop/logcatch/privacyFileDownloadAfter.do', { force: true });
       cy.wait(500);

       // 검색 버튼 클릭 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       cy.wait(500);
       

       // 메뉴등록 필요 검색값 결과 검증코드  
       cy.contains('tr', '/cop/logcatch/privacyFileDownloadAfter.do').scrollIntoView({ block: 'center' }) 
       .within(() => {
       // 2. 그 행(tr) 내부에서 텍스트와 주소가 모두 올바르게 존재하는지 확인합니다.
       cy.contains('a', '리눅스_배송관리').should('be.visible'); 
       cy.contains('a', '메뉴 등록 필요').should('be.visible'); 

       });

        cy.wait(500);

        //기능 확인 2-------------------------------------------------------
       // 메뉴 등록 완료 URI 검색 동작 
       
       // 메뉴 등록 필요 ON(디폴트값) -> OFF 로 변경
       cy.contains('label', '메뉴 등록 필요').closest('.v-input').find('input[type="checkbox"]').uncheck({ force: true }); // 상태를 무조건 OFF로 만듭니다.
       cy.wait(500);

       // 메뉴 등록 필요 상태 OFF인지 검증코드
       cy.contains('label', '메뉴 등록 필요').closest('.v-input').find('input[type="checkbox"]').should('not.be.checked'); // 꺼져 있어야 정상!

       //배송관리 - 상품 배송 현황  URI 주소 입력하기 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').clear({ force: true }).type('/cop/logcatch/selectOrderList.do', { force: true });
       cy.wait(500);

       // 검색 버튼 클릭 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       cy.wait(500);
       

       // 메뉴등록 필요 검색값 결과 검증코드  
       // '/cop/logcatch/selectOrderList.do' 텍스트를 포함하고 있는 테이블 행(tr)을 찾습니다.
       cy.contains('tr', '/cop/logcatch/selectOrderList.do')
       .scrollIntoView({ block: 'center' }) 
       .within(() => {
       // 2. 그 행(tr) 내부에서 텍스트와 주소가 모두 올바르게 존재하는지 확인합니다.
       cy.contains('a', '리눅스_배송관리').should('be.visible'); 
       cy.contains('a', '조회').should('be.visible'); 

       });

       // 기능 확인 3-------------------------------------------------------
       // 오탐/확정 ON 검색 동작 
       cy.wait(1000);

       // 선택한 그룹 x버튼 클릭하여 초기화 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
       cy.wait(500);
  
       // 오탐/확정 OFF(디폴트값) -> ON 상태로 변경
       cy.contains('.v-input:visible', '오탐/확정').find('.v-input--selection-controls__input').click(); // force 없이 정직하게 클릭!
       cy.wait(500);

       // 오탐/확정 상태 ON 인지 검증코드
       cy.contains('.v-input', '오탐/확정').find('input[type="checkbox"]').should('be.checked'); 

       // 오탐/확정 ON상태 검색값 결과 검증코드  
      // 1. 중복이 많은 '리눅스_배송관리' 대신, 가장 고유한 값인 'URI 주소'를 기준으로 해당 줄(tr)을 정확히 짚어냅니다.
      cy.contains('tr', '/cop/logcatch/searchUserInfoList.do')
      .scrollIntoView({ block: 'center' }) 
      .within(() => {
      cy.contains('a', '리눅스_배송관리').should('be.visible'); 
      cy.contains('a', '없음').should('be.visible'); 
         });
      

       // 기능 확인 4-------------------------------------------------------
    if (!SKIP_EXCEL_0039517) {
       //엑셀 다운로드 확인기능 -----------------
    
       // 엑셀 다운로드 클릭하는 코드 
       cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
       cy.wait(500);

       // 엑셀 파일 다운로드 팝업 확인창 진행
       cy.get('input[aria-label="확장자"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
       cy.wait(1000);
    
       // 엑셀파일 다운로드 팝업 확인창에서 콤보박스 메뉴 첫번째 xlsx 선택    
       cy.get('.v-menu__content').filter(':visible').find('.v-list__tile').first().click({ force: true });
       cy.wait(1000);
    
       // 엑셀 다운로드 팝업 확인창에서 AutoDetect1 파일명 입력 
       cy.get('input[aria-label="파일 명"]').filter(':visible').first().type('AutoDetect1', { force: true });
       cy.wait(1000);
    
      //  // 엑셀다운로드 팝업 확인창에서 확인 버튼 클릭
      //  cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
      //  // 엑셀파일다운로드 알림창 확인 
      //  cy.get('.v-snack__content', { timeout: 10000 }).should('be.visible').and('contain', '파일 다운로드를 요청했습니다');
           //엑셀파일다운로드 알림창 사라졌는지 확인
       // 알림창이 사라질 때까지(보통 3~5초 뒤) 기다렸다가 안 보이는지 체크

      
       // ✅ 개선 - 저장 클릭 전 스냅샷 + 폴링
       cy.task('readDirectory', 'cypress/downloads').then((filesBefore) => {
        cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
        cy.get('.v-snack__content', { timeout: 10000 }).should('be.visible').and('contain', '파일 다운로드를 요청했습니다');
        cy.get('.v-snack__content', { timeout: 15000 }).should('not.exist');
        const checkNewFile = (attempt = 0) => {
          if (attempt > 15) throw new Error('❌ 엑셀 다운로드 타임아웃');
          cy.task('readDirectory', 'cypress/downloads').then((filesAfter) => {
            const myFile = filesAfter.find(f =>
              !filesBefore.includes(f) && f.includes('AutoDetect1') && f.endsWith('.xlsx')
            );
            if (myFile) {
              cy.log(`✅ 다운로드 성공! 파일명: ${myFile}`);
              cy.readFile(`cypress/downloads/${myFile}`, 'binary').then((buf) => {
                expect(buf.length).to.be.greaterThan(0);
              });
            } else {
              cy.wait(2000);
              checkNewFile(attempt + 1);
            }
          });
        };
        checkNewFile();
      }); 
    } else { skipExcel0039517('D10_메뉴관리', '검출 메뉴 관리 > 메뉴 관리 엑셀'); } // SKIP_EXCEL_0039517
      //  //실제 로컬 폴더 다운로드 시간 주기
      //  cy.wait(7000);
    
    
      //  // [검증] 다운로드 폴더를 확인합니다.
      //  // 수행시 기존에 다운로드 받아두었던 파일은 자동으로 지움(사전초기화)
      //  // 폴더경로 : C:\Users\user\Desktop\CypressWork\cypress\downloads
      //  cy.task('readDirectory', 'cypress/downloads').then((files) => {
      //  // files: 다운로드 폴더에 있는 모든 파일 이름들의 리스트
      //  // 조건에 맞는 파일 찾기 (이름에 'AutoDetect1'이 있고, 확장자가 '.xlsx'인 것)
      // const myFile = files.find(file => file.includes('AutoDetect1') && file.endsWith('.xlsx'));    
      //  // 로그 출력
      //   if (myFile) {
      //     cy.log(`✅ 다운로드 성공! 파일명: ${myFile}`);
      //   }

      //   // 검증: 파일이 존재해야 함 (없으면 에러 발생)
      //   expect(myFile).to.not.be.undefined; 
      //   });   

       cy.log('✅ 검출 - 검출메뉴관리 - [메뉴 관리] 출력 확인 완료 ');

      
       // 검출탭 > 검출 메뉴 관리 > URI 관리 선택 
       cy.contains('.v-btn__content', 'URI 관리').should('be.visible').click({ force: true });
       cy.wait(3000);
       cy.log('--- 화면 검증 시작 ---');
       // 검색조건 확인
       cy.contains('.c-headline', '검색 조건').should('exist');
       cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
       cy.get('input[aria-label="HTTP Method"]').filter(':visible').should('be.visible');
       cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
       cy.get('.v-label').filter(':visible').contains('등록된 URI').should('be.visible');
       // 버튼 확인 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
       // 표 컬럼 확인
       cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
       cy.get('th').filter(':visible').contains('HTTP Method').should('be.visible');
       cy.get('th').filter(':visible').contains('수집된 URI').should('be.visible');
       cy.get('th').filter(':visible').contains('등록된 URI').should('be.visible');
       // //3.0.3.0_R34785 표 처리 컬럼 없어짐 
       //cy.get('th').filter(':visible').contains('처리').should('be.visible');
       cy.get('th').filter(':visible').contains('수집 제외').should('be.visible');

       //기능 확인 1-------------------------------------------------------
       // 미등록 URI 검색 동작 
       // 업무시스템 - 리눅스_배송관리 선택
       //  cy.get('.v-icon').filter(':visible').contains('arrow_drop_down').click();
       //  cy.wait(1000);
       //  cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true });
       cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });


       // 업무시스템중 리눅스_배송관리 클릭하는 코드
       cy.contains('.v-list__tile__title', '리눅스_배송관리').should('be.visible').click();
       cy.wait(1000);
       // 업무시스템중 윈도우_배송관리 클릭하는 코드
       cy.contains('.v-list__tile__title', '윈도우_배송관리').scrollIntoView().should('be.visible').click();
       cy.wait(1000);
       // 선택한 컨텍스트 메뉴 닫기
       cy.get('body').type('{esc}');

       // HTTP Method 클릭하는 코드 
       cy.get('input[aria-label="HTTP Method"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
       cy.wait(1000);
       // HTTP Method중 POST 클릭하는 코드
       cy.get('.v-menu__content').filter(':visible').contains('GET').click({ force: true });
       cy.wait(500);
       cy.get('.v-menu__content').filter(':visible').contains('POST').click({ force: true });
       cy.wait(500);
       // 선택 후 메뉴 닫기
       cy.get('body').type('{esc}');


       //배송관리 - 배송 담당자 조회  URI 주소 입력하기 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').clear({ force: true }).type('/cop/logcatch/selectDeliveryList.do', { force: true });
       cy.wait(500);

       // 검색 버튼 클릭 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       cy.wait(500);

       // 미등록 URI 관리 검색값 결과 검증코드  
       // 1. 테이블의 모든 행(tr)을 가져와서 필터링
       cy.get('tbody tr').filter((index, $el) => {
        // 텍스트를 가져와 앞뒤 공백을 제거한 결과가 빈 값인지 확인
        return $el.querySelectorAll('td')[3].innerText.trim() === '';
      })
      .contains('/cop/logcatch/selectDeliveryList.do').parents('tr')
      .within(() => {
        // 4. '+' 버튼 노출 확인
        cy.get('.fa-plus').should('be.visible');
        // 🌟 [수정된 부분] should('have.text') 대신 공백 제거 후 비교
        cy.get('td').eq(3).invoke('text').then((text) => {
          expect(text.trim()).to.equal('');
        });
      });
       
       //기능 확인 2-------------------------------------------------------
       //등록된 URI검색

       // 등록된 URI 옵션 상태 OFF(디폴트)-> ON상태 변경하여 검색
       cy.contains('.v-input:visible', '등록된 URI').find('.v-input--selection-controls__input').click();
       cy.wait(500);

       // 메뉴 등록 필요 상태 ON인지 검증코드
       cy.contains('.v-input', '등록된 URI').find('input[type="checkbox"]').should('be.checked'); // 켜져 있어야 정상!

       //배송관리 - 배송 담당자 조회  URI 주소 입력하기 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').clear({ force: true }).type('/cop/logcatch/selectDeliveryList.do', { force: true });
       cy.wait(500);

       // 검색 버튼 클릭 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       cy.wait(500);

       // 등록된 URI 검색결과가 없는경우
       // 'No data available'이라는 문구가 화면에(또는 표 내부에) 나타나는지 확인 검증코드
       //cy.contains('td', 'No data available').should('be.visible');

       // 1. 검색 결과 테이블에 데이터가 존재하는지 확인 (최소 1개 이상의 행)
       cy.get('tbody tr').should('have.length.at.least', 1);
       // 2. 검색된 모든 행의 '등록된 URI'(4번째 칸)에 값이 차 있는지 검증
       cy.get('tbody tr').each(($el) => {
        cy.wrap($el).find('td').eq(3).invoke('text').then((text) => {
          // 등록된 URI 칸이 비어있지 않아야 함 (이미 등록된 데이터들이므로)
          expect(text.trim()).to.not.be.empty;
          expect(text.trim()).to.equal('/cop/logcatch/selectDeliveryList.do');
        });
      });

      // 검색된 모든 행의 5번째 칸(index 4)에 있는 버튼의 비활성화 상태를 확인합니다.
      cy.get('tbody tr').each(($tr) => {
        // 1. 해당 행의 5번째 열(td)을 찾습니다.
        cy.wrap($tr).find('td').eq(4) 
        // 2. 그 안의 버튼 요소를 찾아 클래스를 검증합니다.
        .find('button, .v-btn') 
        .should('have.class', 'v-btn--disabled'); 
      });

     

    

       //기능 확인 3-------------------------------------------------------
       // 등록 URI 검색 

        // 선택한 그룹 x버튼 클릭하여 초기화 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
       cy.wait(500);

       //배송관리 - 상품 배송현황  URI 주소 입력하기 
       cy.get('input[aria-label="URI 주소"]').filter(':visible').clear({ force: true }).type('/cop/logcatch/selectOrderList.do', { force: true });
       cy.wait(500);

       // 검색 버튼 클릭 
       cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
       cy.wait(500);

       // 미등록 URI 관리  검색값 결과 검증코드  
       // '/cop/logcatch/selectOrderList.do' 텍스트를 포함하고 있는 테이블 행(tr)을 찾습니다.
       // 1. 해당 URI 주소가 포함된 행(tr)을 찾습니다.
       cy.contains('tr', '/cop/logcatch/selectOrderList.do')
       .scrollIntoView({ block: 'center' })
       .within(() => {
    
       // [해결 1] 등록된 URI 열(4번째 td)의 값 검증
       // eq(3)은 0부터 시작하므로 4번째 칸을 의미합니다. 
       // 수집된 URI(eq(2))와 섞이지 않도록 칸을 정확히 지정합니다.
      cy.get('td').eq(3).within(() => {
      cy.contains('a', '/cop/logcatch/selectOrderList.do').should('be.visible');
       });

      // [해결 2] '+' 버튼 비활성화 상태 검증
      // 비활성화된 버튼은 보통 'v-btn--disabled' 클래스를 가지거나 pointer-events: none 등의 스타일이 적용됩니다.
      // 5번째 칸(eq(4))에 있는 버튼을 찾아 비활성화 상태인지 확인합니다.
       cy.get('td').eq(4).find('button, .v-btn').should('have.class', 'v-btn--disabled'); // Vuetify 비활성화 표준 클래스
       // 만약 클래스로 검증이 안 된다면, 버튼의 i 태그(아이콘) 색상이나 존재로 확인
       cy.get('.fa-plus').should('be.visible'); 
       });


       cy.log('✅ 검출 - 검출메뉴관리 - [URI 관리] 출력 확인 완료 ');
      

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 Depth 검출 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] 메뉴 엑셀 들여오기 — 비어 있는 행위 유형은 기존 값 유지 (!1553 · Mantis 0038764)
  //   검출 > 검출 메뉴 관리 > 메뉴 관리 : 메뉴 등록 필요 OFF → 엑셀 다운로드(전체 메뉴) → 받은 파일을 고치지 않고 「파일 선택」 → 「들여오기」
  //   들여오기 전후 DB(tbr_privacy_menu : id · name · action_type_cd)를 비교 → 바뀐 메뉴 없음 (특히 행위 유형 「없음」(0) 메뉴가 「조회」(1)로 바뀌지 않음)
  //   [데이터] .21 전용 · 받은 파일을 그대로 다시 넣으므로 값은 바뀌지 않아야 함 (12-08 사용자 결정 A안)
  //   [안전] 들여오기 전 DB 값을 cypress/probe/D10M_메뉴_들여오기전.json 에 저장 (바뀌면 이 기록으로 되돌릴 수 있음) · 비교 기록 D10M_메뉴_들여오기.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const XLSX = require('xlsx');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString() };
    const note = () => cy.writeFile('cypress/probe/D10M_메뉴_들여오기.json', R, { log: false });
    const Q = 'SELECT id, name, action_type_cd FROM logcatch.tbr_privacy_menu ORDER BY id';
    const FILE = 'AutoMenuImport';
    let BEFORE = []; let AFTER = [];

    // [12-08] Mantis 0039433 : 받은 엑셀을 그대로 들여오면 excelUpload 500 (code 9999 「JDBC rollback failed … Connection is closed」) · 「저장에 실패했습니다」
    //   DB 는 그대로 (462개 · 바뀐 메뉴 0 — 12-08 비교) → 고쳐질 때까지 매일 실행에서는 건너뜀 (GitHub Depth 실행이 매일 실패하지 않도록)
    //   손으로 돌릴 때 : --env D10M_IMPORT=1 (들여오기까지) · --env D10M_CHECK_ONLY=1 (지난 기록과 DB 비교만 · 읽기만)
    //   0039433 해결되면 아래 it1553 을 it 으로 바꿔 매일 실행
    // [12-08 · 2.9.11.0 .21] 0039433 재현됨 — 그대로 들여오기 업로드 500 {"code":1004,"message":"SQL Exception"} (!1812 로 해결 안 됨, 윤호 확인)
    //   → 다시 skip. 2.9.12.0 에서 재확인 : 그때 아래를 const it1553 = it; 로 바꿔 매일 실행 (단건 확인은 --env D10M_IMPORT=1)
    // [12-15 · 2.9.12.0 !1884 0039433 해결] 매일 실행으로 되돌림 (다시 건너뛰려면 아래 줄을 원래대로)
    // const it1553 = (Cypress.env('D10M_IMPORT') || Cypress.env('D10M_CHECK_ONLY')) ? it : it.skip;
    const it1553 = it;
    it1553('[2.9.10.0] 메뉴 엑셀 그대로 들여오기 → 행위 유형 유지 (!1553 · 0038764)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();

      // 0. 지난 실행의 「들여오기 전」 기록과 지금 DB 비교 (읽기만) — 지난 들여오기가 값을 바꿨는지 · 12-08 첫 실행은 업로드 500
      cy.task('readDirectory', 'cypress/probe').then((fs) => {
        if (!fs.includes('D10M_메뉴_들여오기전.json')) return;
        cy.readFile('cypress/probe/D10M_메뉴_들여오기전.json').then((prev) => {
          cy.task('queryPostgresDB', Q, { timeout: 60000 }).then((now) => {
            const pm = new Map((prev.rows || []).map((r) => [String(r.id), r]));
            const diff = (now || []).filter((r) => { const b = pm.get(String(r.id)); return b && (String(b.action_type_cd) !== String(r.action_type_cd) || b.name !== r.name); })
              .slice(0, 30).map((r) => ({ id: r.id, name: r.name, 전: pm.get(String(r.id)).action_type_cd, 지금: r.action_type_cd }));
            R.지난기록과비교 = { 기록시각: prev.시각, 기록메뉴수: (prev.rows || []).length, 지금메뉴수: (now || []).length, 바뀐메뉴: diff };
            note();
          });
        });
      });

      // [12-08] 들여오기 없이 0단계 비교만 : --env D10M_CHECK_ONLY=1 (읽기만 · 지난 들여오기 영향 확인용)
      if (Cypress.env('D10M_CHECK_ONLY')) {
        cy.then(() => { note(); expect((R.지난기록과비교 || {}).바뀐메뉴 || [], '지난 들여오기 뒤 바뀐 메뉴 없음 (읽기만)').to.deep.eq([]); });
        return;
      }

      // 1. 들여오기 전 DB
      cy.task('queryPostgresDB', Q, { timeout: 60000 }).then((rows) => {
        BEFORE = rows || [];
        R.전_메뉴수 = BEFORE.length;
        R.전_행위유형별 = BEFORE.reduce((a, r) => { a[r.action_type_cd] = (a[r.action_type_cd] || 0) + 1; return a; }, {});
        cy.writeFile('cypress/probe/D10M_메뉴_들여오기전.json', { 시각: new Date().toISOString(), rows: BEFORE }, { log: false });
        note();
      });

      // 2. 메뉴 관리 · 메뉴 등록 필요 OFF · 검색 · 엑셀 다운로드
      cy.contains('button', '검출').should('be.visible').click({ force: true });
      cy.wait(2000);
      cy.get('.v-list__tile__title').filter(':contains("검출 메뉴 관리")').filter(':visible').click({ force: true });
      cy.wait(3000);
      cy.contains('.v-btn__content', '메뉴 관리').click({ force: true });
      cy.wait(2500);
      cy.contains('label', '메뉴 등록 필요').closest('.v-input').find('input[type="checkbox"]').uncheck({ force: true });
      cy.wait(500);
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      cy.wait(3000);
      let filesBefore = [];
      cy.task('readDirectory', 'cypress/downloads').then((f0) => { filesBefore = f0; });
      cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
      cy.wait(800);
      cy.get('input[aria-label="확장자"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content').filter(':visible').find('.v-list__tile').filter((i, e) => /xlsx/i.test(tx(e))).first().click({ force: true });
      cy.wait(500);
      cy.get('input[aria-label="파일 명"]').filter(':visible').first().clear({ force: true }).type(FILE, { force: true });
      cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
      const waitX = (n = 0) => cy.task('readDirectory', 'cypress/downloads').then((fs) => {
        const x = fs.find((y) => !filesBefore.includes(y) && y.includes(FILE) && /\.xlsx$/i.test(y));
        if (x || n >= 20) return x || null;
        cy.wait(2000, { log: false });
        return waitX(n + 1);
      });
      waitX().then((x) => {
        R.엑셀파일 = x;
        note();
        expect(x, '엑셀 다운로드 파일').to.be.a('string');
        cy.readFile(`cypress/downloads/${x}`, null).then((buf) => {
          const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
          const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }).filter((r) => r.some((c) => String(c).trim()));
          const head = (aoa[0] || []).map((c) => String(c).trim());
          const ai = head.findIndex((h) => /행위/.test(h));
          R.엑셀 = { 머리글: head, 행수: Math.max(0, aoa.length - 1), 행위유형열: ai >= 0 ? head[ai] : null, 행위유형값: ai >= 0 ? aoa.slice(1).reduce((a, r) => { const v = String(r[ai]).trim() || '(빈 칸)'; a[v] = (a[v] || 0) + 1; return a; }, {}) : null };
          note();
        });

        // 3. 받은 파일 그대로 들여오기
        // [12-08 첫 실행] POST pams/unconfirmedconfig/menu/excelUpload → 500 · 안내 문구 없음 → 응답 상태 · 본문 기록
        cy.intercept('POST', /menu\/excelUpload/).as('D10M_up');
        cy.get('input[type="file"]').first().selectFile(`cypress/downloads/${x}`, { force: true });
        cy.wait(1500);
        cy.get('.v-btn__content').filter(':visible').contains('들여오기').click({ force: true });
        cy.wait(1500);
        cy.get('body').then(($b) => {
          const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
          if (!d.length) return;
          R.들여오기확인창 = tx(d[0]).slice(0, 150);
          const ok = d.find('button').filter((i, e) => vis(e) && /^(확인|들여오기|예)$/.test(tx(e)))[0];
          if (ok) cy.wrap(ok).click({ force: true });
        });
        cy.wait('@D10M_up', { timeout: 180000 }).then((x2) => {
          R.업로드 = { 상태: x2.response && x2.response.statusCode, 본문: JSON.stringify(x2.response && x2.response.body).slice(0, 600), 요청크기: x2.request && x2.request.headers && x2.request.headers['content-length'] };
          note();
        });
        cy.wait(3000);
        cy.get('body').then(($b) => { R.들여오기안내 = $b.find('.v-snack__content, .v-dialog--active').filter((i, e) => vis(e)).toArray().map(tx).slice(0, 3); note(); });
      });

      // 4. 들여오기 뒤 DB · 비교
      cy.task('queryPostgresDB', Q, { timeout: 60000 }).then((rows) => {
        AFTER = rows || [];
        const m0 = new Map(BEFORE.map((r) => [String(r.id), r]));
        R.후_메뉴수 = AFTER.length;
        R.후_행위유형별 = AFTER.reduce((a, r) => { a[r.action_type_cd] = (a[r.action_type_cd] || 0) + 1; return a; }, {});
        R.바뀐메뉴 = AFTER.filter((r) => { const b = m0.get(String(r.id)); return b && (String(b.action_type_cd) !== String(r.action_type_cd) || b.name !== r.name); })
          .slice(0, 30).map((r) => ({ id: r.id, name: r.name, 전: m0.get(String(r.id)).action_type_cd, 후: r.action_type_cd }));
        R.새로생긴메뉴 = AFTER.filter((r) => !m0.has(String(r.id))).slice(0, 10);
        R.없어진메뉴 = BEFORE.filter((r) => !AFTER.some((a) => String(a.id) === String(r.id))).slice(0, 10);
        note();
        expect(R.후_메뉴수, '들여오기 뒤 메뉴 수 = 전').to.eq(R.전_메뉴수);
        expect(R.없어진메뉴, '없어진 메뉴 없음').to.deep.eq([]);
        expect(R.바뀐메뉴.filter((x) => String(x.전) === '0'), '[!1553] 행위 유형 「없음」(0) 메뉴가 바뀌지 않음').to.deep.eq([]);
        expect(R.바뀐메뉴, '[!1553] 고치지 않은 엑셀을 들여오면 행위 유형 · 이름이 바뀐 메뉴 없음').to.deep.eq([]);
        expect(R.업로드 && R.업로드.상태, '[!1553] 받은 엑셀을 그대로 들여오기 — 업로드 응답 200').to.eq(200);
      });
    });
  }
});  


 })()
;
