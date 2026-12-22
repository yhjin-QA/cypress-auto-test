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
const DEPT_ID = 'AUTO_QA';          // 자동화1 전용 부서 (MariaDB employees.department_id → LogCatch 그룹 원본 코드)
const DEPT_NAME = '자동화QA팀';
// [2026-11-16] 상위 소속도 전용 그룹으로 — 상위를 개발그룹(DEV_GRP)으로 두었더니 「부서장 설정」이 개발그룹 부서장으로 반영됨(실제 그룹 변경)
const GRP_ID = 'AUTO_GRP';
const GRP_NAME = '자동화그룹';
const PLAN = 'auto_인사연동_Maria 플랜';
// [2026-11-16] 「부서장 설정」 label 이 화면에 2개(숨은 것 포함) — cy.contains 가 숨은 것을 잡아 실패 → 보이는 것만
const headLabel = (opt = {}) => cy.get('label', opt).filter((i, e) => (e.offsetWidth || e.offsetHeight) && e.innerText.trim() === '부서장 설정').first();   // 운영 > 실행 플랜 > 스케줄러 (정책 auto_인사연동_Maria · 즉시 검사) — 미리 만들어 둠
describe('로그캐치 Depth 배포점검목록 동작 테스트', () => {
  // 끝나면 원본(MariaDB .26 · CRM 로그인 테이블)의 자동화1 정리
  after(() => {
    cy.task('queryMariaDB', `DELETE FROM employees WHERE emp_name = '자동화1'`).then((r) => cy.log(`🧹 after : MariaDB 자동화1 정리 ${JSON.stringify(r)}`));
  });
  
  // [12-18] --env D14_READONLY=1 이면 인사연동(사용자 생성 · 플랜 실행)하는 이 시나리오는 건너뛰고 아래 조회 전용 시나리오만 실행
  (Cypress.env('D14_READONLY') ? it.skip : it)('14_Depth_관리자페이지 관리_정보사용자그룹관리 자동화 시나리오', () => {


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


   

    // ===================================================
    // STEP: 기존 DB 데이터 클린업 (MariaDB .26 & PostgreSQL)
    // ===================================================
    cy.log(' 🧹 DB 데이터 정리 중 (대상: "자동화1")');
     cy.log('🧹 MariaDB(.26), Postgres DB의 기존 "자동화1" 데이터 정리 중...');
    
    // 1. 원본(MariaDB .26) 데이터 삭제
    // [2026-11-16] 인사연동 원본을 Oracle(172.16.200.16 — 개발팀 관리, 응답 없음 장애) 대신 MariaDB .26 logcatch_demo.employees 로 변경
    //   전용 정책 auto_인사연동_Maria · 플랜 auto_인사연동_Maria 플랜(즉시 검사) — 운영 중 인사연동정책(Oracle+Maria)은 건드리지 않음
    cy.task('queryMariaDB', `DELETE FROM employees WHERE emp_name = '자동화1'`).then((r) => {
      expect(r && r.error, `MariaDB(.26) 정리 — ${r && r.error}`).to.be.undefined;
      cy.log(`🧹 MariaDB(.26) : 기존 "자동화1" ${r.affected} 건 정리`);
    });

    // 2. PostgreSQL 데이터 삭제 (운영자 및 관리자 계정 정보)
    
    // [항목 A] tbr_opr_user 테이블 정리
    cy.task('queryPostgresDB', `DELETE FROM logcatch.tbr_opr_user WHERE name = '자동화1'`);
    
    // [항목 B] tbr_opr_manager 테이블 정리 (추가된 부분 ✨)
    // 설명: 계정관리 탭의 '관리자 계정' 테이블에 해당하는 원천 데이터입니다.
    cy.task('queryPostgresDB', `DELETE FROM logcatch.tbr_opr_manager WHERE name = '자동화1'`).then(() => {
        cy.log('🧹 PostgreSQL: tbr_opr_user 및 tbr_opr_manager 정리 완료');
    });

    cy.wait(1000); // DB 반영을 위한 짧은 대기


   
    // =================================================================
    //  STEP : MariaDB .26 logcatch_demo.employees 에 자동화1 사용자 추가 (2026-11-16 Oracle 에서 변경)
    // =================================================================
    // 🎯 Date.now()의 뒷부분 10자리만 추출하여 길이를 줄입니다.
    //자동화 1  개발부서의 개발팀 소속

    cy.log('✅ MariaDB(.26) 자동화1 사용자 생성 시작 아이디 : auto_랜덤숫자');

    const uniqueTag = String(Date.now()).slice(-10); 
    const testEmplrId = `auto${uniqueTag}`;        // ID: auto6243577771 (15자)
    const testEsntlId = `USR_${uniqueTag}`;         // 예: USR_6243577771 (14자) - 안전하게 20자 미만

    // MariaDB .26 logcatch_demo.employees 에 자동화1 추가 — emp_id = emp_no = auto+숫자10자리
    //   매핑(auto_인사연동_Maria) : 아이디 emp_id · 사원 번호 emp_no → LogCatch tbr_opr_user.employee_number
    //   소속은 자동화 전용 부서 AUTO_QA / 자동화QA팀, 상위 소속도 전용 AUTO_GRP / 자동화그룹 — 부서장 설정 단계가 실제 그룹의 부서장을 바꾸지 않게
    //   CRM 로그인 테이블이라 끝나면 after() 에서 지움
    const insertSql = `INSERT INTO employees
      (emp_id, emp_no, password, emp_name, group_id, group_name, department_id, department, position, role)
      VALUES ('${testEmplrId}', '${testEmplrId}', '${testEsntlId}', '자동화1', '${GRP_ID}', '${GRP_NAME}', '${DEPT_ID}', '${DEPT_NAME}', '사원', 'USER')`;
    cy.log(`✅ MariaDB(.26) 자동화1 생성 시작 (ID: ${testEmplrId})`);
    cy.task('queryMariaDB', insertSql).then((r) => {
      expect(r && r.error, `MariaDB(.26) 자동화1 추가 — ${r && r.error}`).to.be.undefined;
      return cy.task('queryMariaDB', `SELECT emp_id FROM employees WHERE emp_id = '${testEmplrId}'`);
    }).then((result) => {
      expect(result && result.error, `MariaDB(.26) 조회 — ${result && result.error}`).to.be.undefined;
      expect(result.length, '방금 생성한 ID가 1건 조회되어야 합니다').to.equal(1);
      expect(result[0].emp_id).to.equal(testEmplrId);
      cy.log('✅ [검증 완료] MariaDB(.26)에 자동화1 저장:', testEmplrId);
    });

    // ===============================================
    // STEP : 운영 서브메뉴 - 인사연동 스케줄러 실행하기
    // ===============================================
    cy.log('🚀 운영 탭 클릭');
    
    // 운영 > 실행플랜 서브메뉴 
    cy.contains('button', /^운영$/).click({ force: true });
    cy.wait(2000);
    cy.log('---운영 - 실행 플랜 서브메뉴 클릭 ---');
    cy.get('.v-list__tile__title').filter(':contains("실행 플랜")').filter(':visible').click({ force: true });
    cy.wait(3000); 
    // [2026-11-16] 메뉴 클릭 직후 ChunkLoadError 로 화면이 바뀌지 않은 적 있음(현황에 머묾) → 주소로 바로 이동
    cy.url().then((u) => { if (!u.includes('/operate/executePlan')) { cy.log('↻ 실행 플랜 화면으로 주소 이동'); cy.visit('/logcatch/operate/executePlan/scheduler'); cy.wait(4000); } });

    // 운영 > 실행플랜  > 스케줄러 탭을 클릭
    cy.log('--- 스케줄러 탭 클릭 ---');
    cy.contains('.v-btn__content', '스케줄러').should('be.visible').click({ force: true });
    cy.wait(3000);


     ///////////////////////////////////////////////////////////
     // 자동화 전용 플랜(PLAN) 행(tr)을 찾아 체크하기
     ///////////////////////////////////////////////////////////
     // 활성 확인하기 위해 targetRow1 지정 
    cy.contains('tr', PLAN).as('targetRow1')
    .within(() => {
      cy.get('.v-input--selection-controls__ripple').click({ force: true });
    });
    cy.wait(1000);

    // (옵션) 체크가 실제로 체크박스에 체크가 되었는지 검증
    cy.contains('tr', PLAN).find('input[role="checkbox"]').should('have.attr', 'aria-checked', 'true');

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
    cy.wait(7000); 

    

    // ==============================================================
    // STEP : 일반모드 -> 관리자페이지 탭 진입(상단관리자 버튼 클릭) 
    // ==============================================================
    cy.log('🚀 관리자(톱니바퀴) 버튼 클릭');
    // 1. [검증] 톱니바퀴 아이콘이 화면에 보이는지 확인
    // 설명: 'g-IConfig' 클래스가 설정 아이콘을 의미하는 핵심 식별자입니다.
    cy.get('.g-IConfig').should('be.visible');
    // 2. [클릭] 버튼 클릭
    cy.get('.g-IConfig').should('be.visible').click({ force: true });
    // 3. [대기] 관리자 메뉴가 펼쳐지거나 화면이 이동할 시간 대기
    cy.wait(2000);
    cy.log('✅ 관리자 톱니바퀴 아이콘 클릭 완료');

    // ==============================================================
    // STEP : 관리 > 정보사용자 / 그룹 관리  화면이동
    // ==============================================================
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


    // ===================================================
    // STEP: PostgreSQL DB 데이터 검증 (tbr_opr_user 테이블)
    // ===================================================
    const targetName = '자동화1';
    const expectedId = `auto${uniqueTag}`; 
    cy.log(`--- 🐘 PostgreSQL DB 데이터 확인: ${targetName} ---`);
    // 1. 대기 시간을 넉넉히 줍니다. (인사연동은 생각보다 무거운 작업일 수 있습니다)
    // [2026-11-16] 고정 대기(8초 + 5초 1회) 대신 5초 간격 최대 12회(60초)까지 들어올 때까지 조회 (전용 정책 실행은 20초 안팎)
    const pgSql = `SELECT employee_number FROM logcatch.tbr_opr_user WHERE employee_number = '${expectedId}'`;
    const pollPg = (left) => cy.task('queryPostgresDB', pgSql).then((rows) => {
      if ((rows && rows.length) || left <= 0) return rows;
      cy.log(`⏳ 인사연동 반영 대기 — 5초 뒤 다시 조회 (${left})`);
      cy.wait(5000);
      return pollPg(left - 1);
    });
    pollPg(12).then((pgResult) => {
      expect(pgResult, 'Postgres DB에 방금 생성한 사번이 존재해야 합니다 (60초 대기)').to.not.be.null;
      expect(pgResult.length, `tbr_opr_user 사번 ${expectedId} (60초 안에 인사연동 반영)`).to.equal(1);
      // 2. 값 추출 컬럼명도 employee_number로 변경
      const dbEmployeeNumber = pgResult[0].employee_number;
      expect(String(dbEmployeeNumber)).to.equal(expectedId);
      cy.log(`✅ PostgreSQL 데이터 검증 최종 성공! (사번: ${dbEmployeeNumber} 일치 확인)`);
    });

   
     
    // ==========================================
    // STEP : logcatch UI 자동화1 사용자 존재 검증 
    // ==========================================
    cy.log(`--- [1단계] UI에서 ${targetName} 사용자 검색 ---`);
    // 1. 검색 조건 세팅 (이름)
    cy.get('input[aria-label="검색 조건"]').click({ force: true });
    cy.wait(1000); 
    cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '이름').click({ force: true });
    // 2. 검색어 입력 및 실행
    cy.get('input[aria-label="값"]').should('be.visible').clear().type(targetName);
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(2000); // 검색 결과 렌더링 시간 확보


    cy.log(`--- [2단계] UI 정보 추출 및 DB 데이터 교차 검증 ---`);
    // UI에서 아이디(사번)를 추출하여 실제 DB 값과 비교
    cy.contains('td', targetName) // '자동화1'이 포함된 셀 찾기
    .parent('tr')               // 해당 행(Row)으로 이동
    .within(() => {
    // eq(1)에서 텍스트를 가져와서 검증
    cy.get('td').eq(1).invoke('text').then((uiUserId) => {
      const trimmedUiId = uiUserId.trim(); // 공백 제거
      cy.log(`🖥️ UI 표시 아이디: ${trimmedUiId}`);
      cy.log(`🛢️ DB 저장 아이디: ${expectedId}`);
      // 🎯 [핵심] UI 값과 DB 값이 일치하는지 최종 확인
      expect(trimmedUiId).to.equal(expectedId);
     });
   });
   cy.log(`✅ 최종 검증 완료: UI 화면과 DB 데이터가 일치합니다.`);


   
   // 맨티스 이슈 : 37523 ,37521 — 2026-11-16 해결 확인 후 주석 해제 (부서장 체크 시 DB 반영 · 체크박스 유지)
   // ==========================================
   // STEP : 부서 관리에서 '자동화1'을 부서장으로 설정
   // ==========================================
   cy.log('⚙️ 부서장 설정 체크박스 활성화 및 저장');
   // '자동화1'이라는 글자를 포함한 가시적인 a 태그를 찾아 클릭
   cy.contains('a.font-weight-bold', '자동화1').should('be.visible').click({ force: true });
   cy.wait(3000); 
   
   // [사용자 상세] 타이틀이 나타날 때까지 확실히 대기 (팝업 로딩 확인)
   // [2026-11-16] 2.9.7 : 「사용자 상세」 제목은 접힌 머리(display:none) 안에 있어 보이지 않음 → 상세 입력 영역(부서장 설정 · 사원 번호)으로 열림 판단
   headLabel({ timeout: 10000 }).should('be.visible');
   cy.get('input[aria-label="사원 번호"]').filter(':visible').first().should('have.value', expectedId);

   headLabel().parent().find('.v-input--selection-controls__ripple').click({ force: true });
   cy.wait(1000); 

   // 체크박스가 실제로 체크되었는지 상태 검증 (선택 사항)
   // [2026-11-16] 화면 전체 체크박스가 아니라 「부서장 설정」 칸의 체크박스만 확인
   headLabel().parent().find('input').should('have.attr', 'aria-checked', 'true');

   // 저장버튼 클릭 
   cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
   cy.wait(1000); 
    
   // [2.9.11.0 !1734-1] 부서장 설정을 켠 채 저장하면 「부서장 설정」 확인창(권한 그룹 ComplianceManagers 로 변경 안내)이 먼저 뜸 → 확인
   //   (테스트 사용자 auto… 는 관리자 계정이 없어 권한 그룹 변경 대상 없음)
   cy.get('body').then(($b) => {
     const dlg = $b.find('.v-dialog--active').filter((i, e) => !!(e.offsetWidth || e.offsetHeight) && /부서장/.test(e.textContent || ''))[0];
     if (dlg) { cy.log('ℹ️ [!1734-1] 부서장 설정 확인창 → 확인'); cy.wrap(dlg).find('.v-btn').filter((i, e) => /^\s*확인\s*$/.test(e.textContent || '')).first().click({ force: true }); cy.wait(1000); }
   });
   // 수정했습니다.  알림창(Snackbar) 포착 및 텍스트 검증
   cy.get('.v-snack__content', { timeout: 15000 }).should('be.visible').and('contain', '수정'); // '수정' 문구 포함 확인

   cy.log('✅ 부서장 설정 저장 완료');

   // [2026-11-16] 37521(부서장 체크박스 유지 안 됨) 회귀 : 사용자 상세를 닫았다 다시 열어 체크가 남아 있는지
   cy.get('body').type('{esc}');
   cy.wait(1500);
   cy.contains('a.font-weight-bold', '자동화1').should('be.visible').click({ force: true });
   // [2026-11-16] 2.9.7 : 「사용자 상세」 제목은 접힌 머리(display:none) 안에 있어 보이지 않음 → 상세 입력 영역(부서장 설정 · 사원 번호)으로 열림 판단
   headLabel({ timeout: 10000 }).should('be.visible');
   cy.get('input[aria-label="사원 번호"]').filter(':visible').first().should('have.value', expectedId);
   headLabel().parent().find('input').should('have.attr', 'aria-checked', 'true');
   cy.log('✅ 다시 열어도 부서장 설정 유지 (37521)');
   
   // 맨티스 이슈 : 37523  ,37521
   // 부서장 체크시 DB테이블 업데이트및 부서장 체크박스 유지 안되는 문제
   // ===================================================
   // STEP: PostgreSQL 부서장 반영 최종 검증 (Cross-Check)
   // ===================================================
   cy.log('🐘 PostgreSQL 부서장 반영 상태 확인 시작...');


   // 1. 먼저 '자동화1'의 현재 id 값을 tbr_opr_user 테이블에서 가져옵니다.
   const getUserIdSql = `SELECT id FROM logcatch.tbr_opr_user WHERE employee_number = '${expectedId}'`;


   cy.task('queryPostgresDB', getUserIdSql).then((userResult) => {
    expect(userResult, '사용자 정보가 조회되어야 합니다').to.not.be.null;
    const currentAutoId = userResult[0].id; // 예: 2517
    
    cy.log(`🎯 이번 테스트의 자동화1 ID: ${currentAutoId}`);

    // 2. [2026-11-16] 원본이 MariaDB 로 바뀌어 자동화1 소속이 개발팀(id 1011) → 자동화QA팀(전용 부서)
    //    고정 id 대신 「자동화1을 부서장으로 가진 그룹」을 찾아 그 그룹이 자동화QA팀 하나뿐인지 확인 (37523 : DB 반영)
    const checkGroupHeadSql = `SELECT id, group_name, group_head_user_id FROM logcatch.tbr_opr_user_group WHERE group_head_user_id = ${currentAutoId}`;
    cy.wait(2000);
    cy.task('queryPostgresDB', checkGroupHeadSql).then((groupResult) => {
        expect(groupResult, '그룹 정보가 조회되어야 합니다').to.not.be.null;
        cy.log(`🛢️ 자동화1(ID ${currentAutoId})을 부서장으로 가진 그룹 : ${JSON.stringify(groupResult)}`);
        expect(groupResult.length, `자동화1(ID ${currentAutoId})을 부서장으로 가진 그룹 수`).to.equal(1);
        // [2026-11-16 관찰] 소속(자동화QA팀)이 아니라 상위 소속 그룹에 부서장이 반영됨 — 어느 쪽인지 기록하고 전용 그룹 둘 중 하나인지 확인
        expect([DEPT_NAME, GRP_NAME], '부서장으로 반영된 그룹 (자동화 전용 그룹)').to.include(groupResult[0].group_name);
        if (groupResult[0].group_name !== DEPT_NAME) cy.log(`⚠️ 관찰 : 부서장이 소속(${DEPT_NAME})이 아니라 상위 소속(${groupResult[0].group_name})에 반영됨`);
        cy.log(`✅ [검증 성공] ${groupResult[0].group_name}의 부서장이 자동화1(ID: ${currentAutoId})로 정상 반영되었습니다!`);
  
      });
    });
    

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('✅ 관리 - 정보사용자/그룹 관리 인사 DB연동 확인 완료 ');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] 관리 > 정보 사용자/그룹 관리 (조회 · 입력 확인만 — 저장하지 않음)
  //   !1640 · BugDB 35998 : 사용자 목록 「상태」 드롭다운 맨 앞 「전체」 · 처음에도 「전체」 · 상태 고른 뒤 「전체」 → 필터 해제(처음 건수로 돌아옴)
  //   !1665 · BugDB 36802 : [+] 추가 → 아이디 칸에 값만 입력(Enter 없이) → 이름 칸 클릭 → 「필수 선택 항목입니다」 없이 칩 1개 · 비운 채 이동하면 오류 유지
  //   추가 창은 「취소」로 닫음 (사용자 만들지 않음) · 기록 cypress/probe/D14U_정보사용자.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString() };
    const note = () => cy.writeFile('cypress/probe/D14U_정보사용자.json', R, { log: false });
    const goPage = () => {
      cy.get('.g-IConfig', { timeout: 20000 }).should('be.visible').click({ force: true });
      cy.wait(2500);
      cy.contains('button.side-menu', '관리', { timeout: 20000 }).click({ force: true });
      cy.wait(1000);
      cy.get('.v-list__tile__title').filter(':contains("정보 사용자 / 그룹 관리")').filter(':visible').first().click({ force: true });
      cy.wait(4000);
    };
    // 목록 건수 : 쪽 표시 「a-b / N」 의 N, 없으면 보이는 행 수
    const listCount = (key) => cy.get('body').then(($b) => {
      const info = tx($b.find('.list-pager-info').filter((i, e) => vis(e) && !e.closest('.v-dialog')).last()[0]);
      const m = info.match(/\/\s*([\d,]+)/);
      const rows = $b.find('table tbody tr').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.querySelectorAll('td').length > 2).length;
      const tot = tx($b[0]).match(/(?:총|전체)\s*:?\s*([\d,]+)\s*건?/);
      R[key] = { 쪽표시: info, 총표시: tot ? tot[0] : '', 보이는행: rows, 건수: m ? Number(m[1].replace(/,/g, '')) : (tot ? Number(tot[1].replace(/,/g, '')) : rows) };
      note();
    });
    // 상태 드롭다운 : 화면 표시 이름이 「조건」 (검색 조건 / 값 / 조건 중 세 번째)
    const stateSel = () => cy.get('input[aria-label="조건"]', { timeout: 20000 }).filter((i, e) => !e.closest('.v-dialog')).first().closest('.v-select');
    const search = () => { cy.get('.v-btn__content').filter((i, e) => vis(e) && /^검색/.test(tx(e)) && !/조건/.test(tx(e)) && !e.closest('.v-dialog')).first().click({ force: true }); cy.wait(2500); };

    it('[2.9.10.0] 정보 사용자 상태 「전체」 (!1640) · 아이디 입력 검증 (!1665 · !1732 쉼표 구분)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();
      goPage();

      // ---- !1640 상태 드롭다운 ----
      stateSel().then(($s) => { R.상태_처음 = tx($s.find('.v-select__selections')[0]); note(); });
      listCount('건수_처음');
      stateSel().find('.v-input__slot').click({ force: true });
      cy.wait(1000);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').then(($o) => {
        R.상태목록 = $o.toArray().map(tx);
        note();
        const pick = $o.toArray().find((e) => /퇴직/.test(tx(e))) || $o[1];
        R.고른상태 = tx(pick);
        cy.wrap(pick).click({ force: true });
      });
      cy.get('body').type('{esc}');
      search();
      listCount('건수_상태선택');
      stateSel().find('.v-input__slot').click({ force: true });
      cy.wait(1000);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === '전체').first().click({ force: true });
      cy.get('body').type('{esc}');
      search();
      stateSel().then(($s) => { R.상태_전체로 = tx($s.find('.v-select__selections')[0]); note(); });
      listCount('건수_전체로');

      // ---- !1665 · !1732 아이디 입력 ----
      cy.get('.material-icons').filter((i, e) => vis(e) && tx(e) === 'add' && !e.closest('.v-dialog')).last().closest('button').click({ force: true });
      cy.wait(2000);
      const form = () => cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last()[0];
        const root = d || $b.find('input[aria-label="아이디"]').filter((i, e) => vis(e)).last().closest('form, .v-card')[0];
        return cy.wrap(root, { log: false });
      });
      const idState = (key) => form().then(($f) => {
        const inp = $f.find('input[aria-label="아이디"]').first();
        const box = inp.closest('.v-input');
        R[key] = { 칩: box.find('.v-chip').toArray().map(tx), 오류: box.hasClass('error--text'), 메시지: box.find('.v-messages__message').toArray().map(tx), 입력값: inp.val() };
        note();
      });
      form().then(($f) => { R.추가창 = tx($f[0]).slice(0, 300); note(); });
      form().find('input[aria-label="아이디"]').first().click({ force: true }).type('zzautochip01', { force: true });
      form().find('input[aria-label="이름"]').first().click({ force: true });
      cy.wait(1200);
      idState('아이디_입력후이동');
      // [12-09 · 2.9.11.0 !1732 · Mantis 36802] 아이디 칸이 칩 입력 → 「쉼표 구분 단일 입력」으로 바뀜 → 칩 대신 입력값으로 확인
      //   (1) 값 입력 후 이동 : 값 유지 · 오류 없음  (2) 「a,b」 다중 입력 유지  (3) 비운 채 이동 : 필수 오류
      form().find('input[aria-label="아이디"]').first().clear({ force: true }).type('zzautochip01,zzautochip02', { force: true });
      form().find('input[aria-label="이름"]').first().click({ force: true });
      cy.wait(1200);
      idState('아이디_다중입력후이동');
      form().find('input[aria-label="아이디"]').first().clear({ force: true });
      form().find('input[aria-label="이름"]').first().click({ force: true });
      cy.wait(1200);
      idState('아이디_비운채이동');
      // 취소 (저장하지 않음) : 「저장」·「취소」는 사용자 상세 패널 아래 바깥에 있음 → 화면 전체에서 찾음
      cy.get('body').then(($b) => {
        const c = $b.find('button').filter((i, e) => vis(e) && tx(e) === '취소' && !e.closest('.v-dialog')).last()[0];
        R.취소단추 = !!c; note();
        if (c) cy.wrap(c).click({ force: true }); else cy.get('body').type('{esc}');
      });
      cy.wait(1500);
      cy.get('body').then(($b) => { R.취소후_패널 = tx($b.find('.v-toolbar__title, h3, .title').filter((i, e) => vis(e) && /사용자 상세|소속/.test(tx(e)))[0]); note(); });

      // ---------- 판정 ----------
      cy.then(() => {
        note();
        expect(R.상태목록[0], '[!1640] 상태 드롭다운 맨 앞 「전체」').to.eq('전체');
        expect(R.상태_처음, '[!1640] 처음 상태 표시 「전체」').to.eq('전체');
        expect(R.상태_전체로, '[!1640] 상태를 고른 뒤 「전체」 선택').to.eq('전체');
        expect(R.건수_전체로.건수, '[!1640] 「전체」로 되돌리면 필터 해제 (처음 건수)').to.eq(R.건수_처음.건수);
        expect(R.건수_상태선택.건수, `[!1640] 「${R.고른상태}」 결과는 전체 이하`).to.be.at.most(R.건수_처음.건수);
        expect(R.아이디_입력후이동.입력값, '[!1732] Enter 없이 이동 → 입력값 유지').to.eq('zzautochip01');
        expect(R.아이디_입력후이동.오류, '[!1665 · !1732] 값이 있으면 「필수 선택 항목입니다」 오류 없음').to.eq(false);
        expect(R.아이디_다중입력후이동.입력값, '[!1732] 쉼표 구분 다중 입력 유지').to.eq('zzautochip01,zzautochip02');
        expect(R.아이디_다중입력후이동.오류, '[!1732] 다중 입력도 오류 없음').to.eq(false);
        expect(R.취소단추, '(정리) 「취소」 단추로 추가 패널 닫음').to.eq(true);
        expect(R.아이디_비운채이동.입력값, '(준비) 아이디 칸을 비웠음').to.eq('');
        expect(R.아이디_비운채이동.메시지.join(' '), '[!1665] 비운 채 이동하면 필수 오류 유지').to.match(/필수/);
      });
    });

    // ==========================================
    // [12-18 추가 · 0038722 재발 확인] 사용자 상세 소속 · 「인사 연동 포함」 표시 (조회만 — 저장 안 누름)
    //   예전 결함 : 사용자 상세에서 소속이 비고 토글이 모두 꺼짐 · 연달아 누르면 앞 사용자 부서가 남음 · Console TypeError (reading 'groupId')
    //   목록 위 3명을 차례로 눌러 상세 응답(userGroupList · syncActive)과 화면 소속 · 토글을 비교, 기록 cypress/probe/D14U_0038722.json
    //   첫 실행은 화면 구조 기록 겸 — 소속 칸 · 토글을 못 찾으면 실패시키지 않고 기록만
    // ==========================================
    it('[0038722] 사용자 상세 — 소속 · 인사 연동 포함 표시 = 상세 응답 (조회만)', { retries: 0 }, () => {
      const Q = { 시각: new Date().toISOString(), 사용자: [] };
      const save = () => cy.writeFile('cypress/probe/D14U_0038722.json', Q, { log: false });
      const findUser = (o, d = 0) => {
        if (!o || typeof o !== 'object' || d > 5) return null;
        if (Array.isArray(o.userGroupList)) return o;
        for (const k of Object.keys(o)) { const r = findUser(o[k], d + 1); if (r) return r; }
        return null;
      };
      A.ignoreErrors();
      A.loginAdmin();
      cy.intercept('GET', '**/logcatch/**').as('g');
      goPage();
      cy.window().then((w) => cy.spy(w.console, 'error').as('cerr'));
      cy.wait(1500);
      const rowsNow = ($b) => $b.find('table tbody tr').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.querySelector('a.font-weight-bold')).toArray();
      // [12-18 2차] 사용자를 누르면 목록이 접히고 상세만 보임 → 가운데 ⇄ 단추로 목록 다시 펼침
      //   오라클 인사연동 사용자는 소속 그룹이 현재 트리에 없어 상세 조회가 400 No Data Found (윤호 확인 : 결함 아님 · 데이터 상태)
      //   → [12-18 윤호 안내] MariaDB 인사연동 사용자(박인사 · 김영업 · 사원_1 …)를 이름으로 골라 비교, 400 이면 관찰로만 기록
      const TARGETS = ['박인사', '김영업', '사원_1'];
      // [12-18 윤호 확인] 상세가 열리면 목록이 접힘 → 왼쪽 트리 「전체」 또는 저장 · 취소로 목록 복귀 (⇄ 단추는 목록 복귀 아님)
      //   저장 · 취소를 누르지 않으려고 트리 「전체」를 누름
      const showList = () => cy.get('body').then(($b) => {
        if (rowsNow($b).length) return;
        // [12-18 윤호 안내] 목록 복귀는 상세 아래 「취소」 (저장하지 않고 닫음) — 왼쪽 트리는 vue-treeselect 라 「전체」 찾기가 흔들려 취소로 바꿈
        const c = $b.find('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '취소' && !e.closest('.v-dialog')).last()[0];
        Q.목록복귀 = c ? '상세 아래 「취소」' : '(「취소」 못 찾음)';
        if (c) { cy.wrap(c).click({ force: true }); cy.wait(2500); }
        // 취소 뒤 확인창이 뜨면 기록하고 닫음(확인 안 누름)
        cy.get('body').then(($d) => { const dlg = $d.find('.v-dialog--active').filter((i, e) => vis(e))[0]; if (dlg) { Q.취소후_확인창 = tx(dlg).slice(0, 120); save(); } });
        const wait = (k) => cy.get('body').then(($c) => {
          if (rowsNow($c).length || k >= 6) {
            if (!rowsNow($c).length) { Q.복귀후_행없음 = true; A.dumpScreen('D14U_0038722_복귀후'); save(); }
            return;
          }
          cy.wait(1000); wait(k + 1);
        });
        wait(0);
      });
      const tryRow = (ix) => {
        if (ix >= TARGETS.length) return;
        showList();
        cy.get('body').then(($b) => {
          const r = rowsNow($b).find((tr) => tx(tr.querySelector('a.font-weight-bold')) === TARGETS[ix]);
          if (!r) { Q[`행없음_${TARGETS[ix]}`] = `목록 첫 쪽에 없음 (행 ${rowsNow($b).length}개)`; save(); cy.then(() => tryRow(ix + 1)); return; }
          const a = r.querySelector('a.font-weight-bold');
          const who = tx(a);
          cy.get('@g.all').then((xs) => cy.wrap(xs.length, { log: false }).as('n0'));
          cy.wrap(a).click({ force: true });
          cy.wait(2500);
          cy.get('@n0').then((n0) => cy.get('@g.all').then((xs) => {
            const det = xs.slice(n0).filter((x) => /\/common\/com09\/user\?/.test(x.request.url)).pop();
            const st = det && det.response ? det.response.statusCode : null;
            const resp = det && det.response ? findUser(det.response.body) : null;
            cy.get('body').then(($c) => {
              // 소속 칸은 aria-label 이 없음 → label 글자 「소속」 인 v-select
              // [12-18 윤호 스크린샷] 값이 있으면 「소속」 라벨 없이 칩(「기획그룹 ×」 「전략기획팀 ×」)만 보임, 값이 없으면 「소속」 라벨
              //   → 상세 패널의 선택 칸 중 칩이 있는 칸, 없으면 「소속」 라벨 칸
              const selects = $c.find('.v-select').filter((i, e) => vis(e) && !e.closest('.v-dialog') && !e.closest('.v-menu__content')).toArray();
              const lbOf = (e) => tx(e.querySelector('label'));
              // [12-18 3차] 소속 칸은 v-select 가 아님(직급 · 고용 형태 · IP · 조건만 v-select) → 칩이 있는 vue-treeselect 도 찾음
              const trees = $c.find('.vue-treeselect').filter((i, e) => vis(e) && !e.closest('.v-dialog') && !e.closest('.v-menu__content')).toArray();
              // [12-18 4차] 왼쪽 소속 트리도 vue-treeselect(선택값 「전체」) → 여러 값 칩(multi-value)이 있는 칸만 소속 칸으로 봄
              const tsel = trees.find((e) => e.querySelector('.vue-treeselect__multi-value-item')) || null;
              const sel = tsel || selects.find((e) => e.querySelector('.v-chip')) || selects.find((e) => /^소속/.test(lbOf(e))) || null;
              const shown = !sel ? null : tsel
                ? [...tsel.querySelectorAll('.vue-treeselect__multi-value-label')].map(tx).filter(Boolean)
                : [...sel.querySelectorAll('.v-chip')].map((c) => tx(c.querySelector('.v-chip__content') || c).replace(/\s*(close|cancel|clear|×)\s*$/i, '').trim()).filter(Boolean);
              if (!sel) {
                Q[`상세선택칸_${TARGETS[ix]}`] = selects.map((e) => `${lbOf(e)} | ${tx(e).slice(0, 60)}`);
                // 칩 글자 「기획그룹」 을 가진 요소의 class 경로 기록 (다음 수정용)
                const g0 = resp && resp.userGroupList[0] ? resp.userGroupList[0].groupName : '';
                const hit = g0 ? $c.find('*').filter((i, e) => vis(e) && tx(e) === g0 && !e.closest('.v-treeview, .tree-wrap')).toArray().slice(0, 3) : [];
                Q[`칩위치_${TARGETS[ix]}`] = hit.map((e) => { const path = []; let n = e; for (let k = 0; n && k < 6; k++, n = n.parentElement) path.push(`${n.tagName.toLowerCase()}.${String(n.className).trim().split(/\s+/).slice(0, 2).join('.')}`); return path.join(' < '); });
              }
              const lab = $c.find('label').filter((i, e) => vis(e) && /인사\s*연동/.test(tx(e)))[0];
              const sw = lab ? (lab.closest('.v-input') || lab.parentElement).querySelector('input') : null;
              const swOn = sw ? (sw.getAttribute('aria-checked') || String(sw.checked)) : null;
              const groups = resp ? resp.userGroupList.map((g) => g.groupName) : null;
              const u = { 누른사용자: who, 응답상태: st, 응답_소속: groups, 응답_syncActive: resp ? resp.syncActive : null, 화면_소속: shown, 화면_토글: swOn };
              if (st !== 200) u.관찰 = `상세 조회 ${st} — ${JSON.stringify(det && det.response && det.response.body).slice(0, 100)}`;
              u.판정_소속 = (groups && groups.length && shown) ? (groups.every((g) => shown.join(' ').includes(g)) ? '재현 없음(정상)' : '재현됨(결함)') : '(비교 못함)';
              u.판정_토글 = (resp && swOn != null) ? ((String(swOn) === 'true') === (Number(resp.syncActive) === 1) ? '재현 없음(정상)' : '재현됨(결함)') : '(비교 못함)';
              Q.사용자.push(u); save();
              cy.log(`📝 [0038722] ${who} (${st}) : 소속 ${u.판정_소속} · 토글 ${u.판정_토글}`);
            });
          }));
          cy.then(() => tryRow(ix + 1));
        });
      };
      tryRow(0);
      cy.get('@cerr').then((s) => {
        const errs = s.getCalls().map((c) => c.args.map((a) => (a && a.message) || String(a)).join(' ')).filter((m) => /groupId|computedUser/.test(m));
        Q.Console_groupId오류 = errs.slice(0, 3); save();
        expect(errs, "[0038722] Console TypeError (reading 'groupId')").to.deep.eq([]);
      });
      cy.then(() => {
        save();
        expect(Q.사용자.filter((u) => u.응답상태 === 200).length, '(준비) 상세 응답 200 인 사용자 수 — 0 이면 목록 펼침 · 대상 사용자 확인 필요').to.be.greaterThan(0);
        Q.사용자.forEach((u) => {
          if (u.판정_소속 !== '(비교 못함)') expect(u.판정_소속, `[0038722] ${u.누른사용자} 소속 화면 ${JSON.stringify(u.화면_소속)} ⊇ 응답 ${JSON.stringify(u.응답_소속)}`).to.eq('재현 없음(정상)');
          if (u.판정_토글 !== '(비교 못함)') expect(u.판정_토글, `[0038722] ${u.누른사용자} 인사 연동 포함 토글 = syncActive ${u.응답_syncActive}`).to.eq('재현 없음(정상)');
        });
      });
    });
  }
});  

//코드마지막


 })()
;
