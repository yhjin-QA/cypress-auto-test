// [12-10 · 0039517/0039483] 앞 엑셀 요청(log-excel-20261210143141.zip 0%)이 다시 로그인해도 다운로드 진행 창에 남음
//   → 「닫기」 단추를 못 찾는 경우가 생김: 보이는 「닫기」 단추 중 마지막을 누르고, 없으면 열린 팝업의 X(또는 Esc)로 닫음
const closeBtn0039517 = () => cy.get('body').then(($b) => {
  const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const btn = $b.find('button.v-btn').filter((i, e) => vis(e) && /^\s*닫기\s*$/.test(e.innerText || e.textContent || '')).last();
  if (btn.length) { cy.wrap(btn).click({ force: true }); return; }
  const x = $b.find('.v-dialog--active i.v-icon, .v-dialog--active i.material-icons').filter((i, e) => vis(e) && (e.textContent || '').trim() === 'close').last();
  cy.log('⚠️ [0039517/0039483] 「닫기」 단추 없음 → 팝업 X 로 닫음 (다운로드 진행 창 0% 남음)');
  cy.writeFile('cypress/probe/닫기단추_대체.json', { 시각: new Date().toISOString(), 방법: x.length ? '팝업 X' : 'Esc' }, { log: false });
  if (x.length) cy.wrap(x).click({ force: true }); else cy.get('body').type('{esc}');
});
// [12-10 · Mantis 0039517] 엑셀 다운로드 태스크가 날짜 변환 오류('20260201')로 끝나지 않고 로그를 수 GB 기록 → .21 /home 100% · 서비스 응답 없음
//   진행 중 태스크가 남으면 뒤 요청(엑셀 · 내보내기)도 처리되지 않음 (0039483 증상 동반)
//   → 수정 빌드 전까지 서버 파일 다운로드 요청 단계를 보내지 않고 「생략」만 기록. 수정 확인되면 false 로 바꿀 것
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
      'ChunkLoadError',
      'ResizeObserver loop' // [2.9.9.0] 플로우 시스템 화면 크기 변경 시 브라우저 경고 (기능 영향 없음)
    ];

    // 위 목록 중 하나라도 포함되면 에러를 무시함
    if (ignoredErrors.some(e => err.message.includes(e))) {
      return false;
    }
  });

  
  it('로그캐치 기본동작 체크', () => {

    // [2026-11-17] 검출 데이터 생성 — CRM(.27) 실시간 DLP 테스터(dlp_tester.jsp)에 「등록」 사용자 user001(AI개발2팀)로 개인정보가 든 채팅 메시지 전송
    //   (손으로 하던 dlp_tester.jsp 전송과 같은 요청: POST action=send · chatMsg) → 이 스크립트가 뒤에서 오늘 날짜 「검출」 을 조회
    //   값은 형식만 맞춘 가짜 (주민번호 체크섬 맞춤 · 테스트 카드번호). 비밀번호는 Node(crmFetch)가 cypress.env.json 에서 직접 읽음
    // [12-16] GitHub 2.9.13.0 Basic : 첫 시도에서 전송 응답 없음(status null · .27 응답 지연) → 재시도로 통과. 테스트 전체 재시도 대신 전송만 최대 3번 (10초 간격)
    const dlpOpts = () => ({
      userId: 'user001', path: '/crm/dlp_tester.jsp', method: 'POST', maxBody: 0,
      // [2.9.10.0] 사업자번호 추가 — 검출 탭에는 PATH 검출(사업자번호)만 나오고 이메일 등 PATTERN 검출은 안 나옴 (Mantis 0039177 · Depth 02_검출과 같은 메시지)
      form: { action: 'send', chatMsg: `[자동화 검출 생성 ${new Date().toISOString()}] 주민번호 900101-1234568 / 휴대폰 010-1234-5678 / 이메일 auto.dlp@test.co.kr / 카드 4111-1111-1111-1111 / 사업자번호 124-81-00998` },
    });
    const dlpTries = [];
    const sendDlp = (n = 1) => cy.task('crmFetch', dlpOpts(), { timeout: 90000, log: false }).then((r) => {
      dlpTries.push({ 번째: n, status: r.status, error: r.error || null });
      if (r.status !== 200 && n < 3) { cy.log(`⚠️ dlp_tester.jsp 전송 ${n}번째 응답 ${r.status} ${r.error || ''} — 10초 뒤 다시`); cy.wait(10000); return sendDlp(n + 1); }
      return cy.wrap(r, { log: false });
    });
    sendDlp().then((r) => {
      cy.log(`🧪 검출 데이터 생성 (dlp_tester.jsp) : 로그인 ${r.login} · 전송 ${r.status} ${r.error || ''} (시도 ${dlpTries.length}번)`);
      cy.writeFile('cypress/probe/검출생성_dlp_tester.json', { at: new Date().toISOString(), login: r.login, status: r.status, error: r.error, 시도: dlpTries }, { log: false });
      cy.then(() => expect(r.status, 'dlp_tester.jsp 전송 응답 (200)').to.eq(200));
    });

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
    // 이력 - 자동화 시니라오 테스트 
    // ==========================================

    cy.contains('button', '이력').should('be.visible').click({ force: true });
    cy.wait(1000); // 서브 메뉴가 펼쳐질 시간 대기


    // 이력 > 사용자 추척 서브메뉴 클릭 
    cy.log('--- 이력 > 사용자 추적 클릭 ---');
    // 설명: .v-list__tile__title 클래스 내의 '사용자 추적' 글자를 찾아 클릭
    cy.contains('.v-list__tile__title', '개인정보 이력').should('be.visible').click({ force: true }); // [2.9.10.0 !1589] 「사용자 추적」 → 「개인정보 이력 > 주체정보 추적」
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 검색 조건 이름 입력란 확인
    
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 칸 이름이 「사용자 IP」 또는 「사용자 아이피」
     cy.get('input[aria-label="사용자 IP"], input[aria-label="사용자 아이피"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="행위 유형"]').filter(':visible').should('be.visible');
  
     // 시작날짜 달력 아이콘확인
     dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
     // 종료날짜 달력 아이콘확인
     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
     // 전체선택 확인
     // [2.9.7] '전체 선택' 표시 없어짐 (UI 03_이력과 동일하게 제외)
     // cy.get('span[title="전체 선택"]').should('be.visible');

     //2.9.4.0 추가사항
         // [UI 확인] 사용자 상태 콤보박스
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible').and('have.attr', 'role', 'combobox');
   
  
      // [UI 확인] 엑셀 다운로드 버튼
    cy.get('.v-btn__content:visible').contains('엑셀 다운로드').should('be.visible').find('.material-icons').should('contain.text', 'get_app');
     
    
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
    // 클릭동작 
    //cy.get('.v-input__icon--append').filter(':visible').find('.material-icons').contains('arrow_drop_down').click({ force: true });
    //cy.get('label').filter(':visible').contains('업무시스템').closest('.v-input').find('.v-input__slot').click({ force: true });
    //부서/소속 클릭하여 전체 선택 
    cy.get('.material-icons').filter(':visible').contains('settings').click({ force: true });
    cy.wait(1000);
    cy.get('.v-list__tile__title').filter(':visible').contains('전체 선택').closest('.v-list__tile').click({ force: true });
    // 화면 본문(body)에 ESC 키 전송 (팝업창 닫는 동작 )
    cy.get('body').type('{esc}');
    cy.wait(1000);
    cy.log('✅ 팝업 닫기 성공');

     // 기간 - 시작 날짜 달력 지정하기 
     // 시작날짜 달력 아이콘확인
     dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
     cy.wait(1000);
     // 1일 클릭
     cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '1일').click({ force: true });
     cy.wait(1000);

     // 검색버튼 클릭 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
  
     cy.log('✅ 시작 날짜 지정 성공');


    // 이력 > 접속 기록 이력 서브메뉴 클릭  -----------------------
    cy.contains('button', '이력').click({ force: true });
    cy.log('--- 이력 > 접속기록 이력  클릭 ---');
    cy.wait(3000);
    // 설명: .v-list__tile__title 클래스 내의 '사용자 추적' 글자를 찾아 클릭
    cy.contains('.v-list__tile__title', '접속기록 이력').should('be.visible').click({ force: true });
    cy.wait(3000);
    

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
    // 시작날짜 달력 아이콘확인
     dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
     // 종료날짜 달력 아이콘확인
     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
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
     cy.get('input[aria-label="파일 명"]').filter(':visible').should('be.visible');
     // v3.0.5.1191_r35135 제거됨.
     //cy.get('input[aria-label="파일 경로"]').filter(':visible').should('be.visible');
     // v3.0.5.0_r34908 추가
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible');
     
     
     //토글
     cy.get('.v-label').filter(':visible').contains('개인정보').should('be.visible');
     // v3.0.5.0_r34908 제거
     //cy.get('.v-label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
     
     // 포함 버튼 확인 
     cy.get('input[aria-label="URI"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     cy.get('input[aria-label="파일 명"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     //v3.0.5.1191_r35135 제거됨.
     //cy.get('input[aria-label="파일 경로"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     
    
     //검색 버튼 존재확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    //개인정보 문구 확인
    cy.get('label').filter(':visible').contains('개인정보').should('be.visible');
    //표열 문구확인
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
    // [2.9.10.0 !1515] 처리 열 머리글 「확인」 → 「처리」(⚙ 아이콘)
    cy.get('th').filter(':visible').contains('처리').should('be.visible');
    cy.get('th').filter(':visible').contains('파일 다운로드').should('be.visible');

    //기능동작
    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });

    cy.log('✅ 이력 - 파일 다운로드 탭 진입 및 데이터 출력 확인 완료!');

    // ==========================================
    // [2.9.10.0 !1578 · Mantis 38746] 파일 다운로드 목록 응답에 개인정보 원문이 없어야 함 (암호문만 · 복호화는 상세 팝업에서)
    // [2.9.10.0 !1515 · Mantis 38878 · 38882] 처리 열 ⚙ → 「개인정보 사용 내역」 팝업 (유형 체크박스 · 「개인정보 식별 값」 표 · 마스킹 해제 단추)
    //   기간 1월 20일 ~ 오늘 (파일 다운로드 이력이 있도록) · 조회 전용 (마스킹 해제는 누르지 않음) · 기록 cypress/probe/B02F_1578.json
    // ==========================================
    {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      const R = { 시각: new Date().toISOString() };
      const nF = () => cy.writeFile('cypress/probe/B02F_1578.json', R, { log: false });
      const PLAIN = /@[\w-]+\.|^\d{2,3}-\d{3,4}-\d{4}$|^\d{6}-?[1-4]\d{6}$|^\d{4}-\d{4}-\d{4}-\d{4}$/;
      const collect = (o, out = []) => { if (Array.isArray(o)) o.forEach((x) => collect(x, out)); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (/privacyValue/i.test(k)) out.push(o[k]); else collect(o[k], out); }); return out; };
      const flat = (a, out = []) => { (Array.isArray(a) ? a : [a]).forEach((x) => { if (Array.isArray(x)) flat(x, out); else if (x && typeof x === 'object') Object.values(x).forEach((v) => flat(v, out)); else if (x !== null && x !== undefined) out.push(String(x)); }); return out; };
      cy.intercept({ url: /log-file-download/ }).as('B02F_list');
      // 시작일 1월 20일
      dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
      cy.wait(800);
      cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
      cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤
      cy.get('.v-date-picker-table--month').filter(':visible').contains('1월').click({ force: true });
      cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '20일').closest('.v-btn').click({ force: true });
      cy.get('body').type('{esc}');
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      cy.wait('@B02F_list', { timeout: 30000 }).then((x) => {
        const vals = flat(collect(x.response && x.response.body));
        R.응답상태 = x.response && x.response.statusCode;
        R.개인정보값수 = vals.length;
        R.값예시 = vals.slice(0, 5).map((v) => v.slice(0, 40));
        R.원문으로보이는값 = vals.filter((v) => PLAIN.test(v.trim())).slice(0, 5);
        nF();
      });
      cy.wait(2500);
      // [12-07 실행 확인] 처리 열 ⚙ 는 통합 탭과 같이 「검출 내역」 팝업(오탐/확정 · 키워드 · 불용 데이터)을 엶
      //   「개인정보 사용 내역」 팝업은 「개인정보 상세」 열의 단추로 엶 → 두 가지를 따로 확인
      const closeDlg = () => cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
        if (!d.length) return;
        const x = d.find('button, .v-btn').filter((i, e) => vis(e) && /^(닫기|확인)$/.test(tx(e)))[0] || d.find('i.v-icon').filter((i, e) => vis(e) && tx(e) === 'close')[0];
        if (x) cy.wrap(x).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
        cy.wait(1200);
      });
      cy.get('body').then(($b) => {
        const head = $b.find('thead th').filter((i, e) => vis(e)).toArray().map((e) => tx(e).replace(/arrow_(upward|downward)/g, '').trim());
        const iDet = head.findIndex((h) => h === '개인정보 상세');
        const rows = $b.find('tbody tr').filter((i, e) => vis(e) && e.querySelectorAll('td').length > 5).toArray();
        R.화면행수 = rows.length;
        R.머리 = head;
        const gear = rows.map((r) => r.querySelector('i.g.g-IConfig, i.g-IConfig')).find(Boolean);
        const detBtn = iDet >= 0 ? rows.map((r) => r.children[iDet] && r.children[iDet].querySelector('button, .v-btn, a')).find(Boolean) : null;
        R.처리아이콘 = !!gear;
        R.상세단추 = detBtn ? tx(detBtn) : null;
        nF();
        if (gear) {
          cy.wrap(gear).click({ force: true });
          cy.wait(3000);
          cy.get('body').then(($b2) => {
            const d = $b2.find('.v-dialog--active').filter((i, e) => vis(e)).last();
            const t = d.length ? tx(d[0]) : '';
            R.처리팝업_검출내역 = /검출 내역/.test(t) && /오탐\/확정/.test(t);
            nF();
          });
          closeDlg();
        }
        if (detBtn) {
          cy.wrap(detBtn).click({ force: true });
          cy.wait(3000);
          cy.get('body').then(($b3) => {
            const d = $b3.find('.v-dialog--active').filter((i, e) => vis(e)).last();
            const t = d.length ? tx(d[0]) : '';
            R.팝업제목_개인정보사용내역 = /개인정보 사용 내역/.test(t);
            R.팝업_유형체크박스 = d.find('input[type="checkbox"]').length;
            R.팝업_식별값열 = /개인정보 식별 값/.test(t);
            R.팝업_마스킹해제 = d.find('button, .v-btn').filter((i, e) => /마스킹\s*해제/.test(tx(e))).length > 0;
            R.팝업글자 = t.slice(0, 300);
            nF();
          });
          closeDlg();
        }
      });
      cy.then(() => {
        expect(R.응답상태, '[1578] 파일 다운로드 목록 응답').to.eq(200);
        expect(R.원문으로보이는값, `[38746] 파일 다운로드 목록 응답에 개인정보 원문 없음 (값 ${R.개인정보값수}개)`).to.deep.eq([]);
        if (!R.화면행수) { cy.log('ℹ️ 파일 다운로드 이력 없음 — 팝업 확인 생략'); return; }
        expect(R.처리아이콘, '[38878] 처리 열 ⚙ 아이콘').to.eq(true);
        expect(R.처리팝업_검출내역, '[38878] 처리 열 ⚙ → 「검출 내역」 팝업 (통합 탭과 같은 동작)').to.eq(true);
        expect(R.상세단추, '[38882] 「개인정보 상세」 열 단추').to.be.a('string');
        expect(R.팝업제목_개인정보사용내역, '[38882] ⚙ → 「개인정보 사용 내역」 팝업').to.eq(true);
        expect(R.팝업_유형체크박스, '[38882] 개인정보 유형 상세 선택 체크박스').to.be.greaterThan(0);
        expect(R.팝업_식별값열, '[38882] 표 열 「개인정보 식별 값」').to.eq(true);
        expect(R.팝업_마스킹해제, '[38882] 마스킹 해제 단추').to.eq(true);
      });
    }

    if (!SKIP_EXCEL_0039517) {
    // ==========================================
    // [2.9.10.0 !1578 · Mantis 38750] 파일 다운로드 이력 엑셀 : 「건수」 = 화면 목록 건수 · 「상세 포함」 유형별 열 합 = 건수 · 「파일 크기」 열 (화면과 같은 표기)
    //   위 블록의 검색(1월 20일 ~ 오늘) 그대로 · 엑셀 2번(상세 미포함 / 포함) · 받은 zip 안 xlsx 를 SheetJS 로 읽음
    //   조회 · 다운로드만 · 기록 cypress/probe/B02F_38750.json
    // ==========================================
    {
      const XLSX = require('xlsx');
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      const R = { 시각: new Date().toISOString() };
      const nX = () => cy.writeFile('cypress/probe/B02F_38750.json', R, { log: false });
      const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
      const num = (v) => { const n = Number(String(v).replace(/[^\d.-]/g, '')); return Number.isNaN(n) ? null : n; };

      // 화면 첫 쪽 : 접속 일시 · 파일 명 · 파일 크기 · 건수
      cy.get('body').then(($b) => {
        // 머리글 글자에 정렬 아이콘 이름(arrow_upward 등)이 섞여 있어 빼고 비교
        const hx = (h) => tx(h).replace(/\barrow_(upward|downward)\b/g, '').trim();
        const tbl = $b.find('table').filter((i, e) => vis(e) && !e.closest('.v-dialog') && [...e.querySelectorAll('thead th')].some((h) => hx(h) === '파일 크기')).first()[0];
        const head = tbl ? [...tbl.querySelectorAll('thead th')].map(hx) : [];
        const c = (k) => head.indexOf(k);
        R.화면머리글 = head;
        R.화면행 = tbl ? [...tbl.querySelectorAll('tbody tr')].filter((r) => vis(r) && r.children.length > 3).slice(0, 25).map((r) => ({
          일시: tx(r.children[c('접속 일시')]), 파일명: tx(r.children[c('파일 명')]), 크기: tx(r.children[c('파일 크기')]), 건수: tx(r.children[c('건수')]),
        })) : [];
        nX();
      });

      const readZip = (file, key) => cy.readFile(`cypress/downloads/${file}`, null).then((buf) => {
        let datas = [new Uint8Array(buf)];
        if (/\.zip$/i.test(file)) {
          const z = XLSX.CFB.read(datas[0], { type: 'array' });
          const ents = z.FullPaths.map((q, i) => ({ q, e: z.FileIndex[i] })).filter((o) => /\.xlsx?$/i.test(o.q) && o.e && o.e.content);
          R[key].zip안 = ents.map((o) => o.q.split('/').pop());
          datas = ents.map((o) => o.e.content);
        }
        let head = null; const rows = [];
        datas.forEach((d) => {
          const wb = XLSX.read(d, { type: 'array' });
          wb.SheetNames.forEach((sn) => {
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' });
            const hi = aoa.findIndex((r) => r.map(norm).includes('건수'));
            if (hi < 0) return;
            if (!head) head = aoa[hi].map(norm);
            aoa.slice(hi + 1).filter((r) => r.some((x) => norm(x))).forEach((r) => rows.push(r));
          });
        });
        R[key].머리글 = head || [];
        R[key].행수 = rows.length;
        return rows;
      });

      // 엑셀 다운로드 창 : 비어 있는 선택칸은 첫 항목 · detail 이면 「상세」 체크 · 저장 → 새 파일
      // [12-09 · Mantis 0039483] 두 번째 요청은 파일이 안 오고, 다시 한 번 요청하면 내려옴 (윤호 수동 확인)
      //   → 60초 안에 안 오면 같은 조건으로 다시 요청 (최대 3번) · 몇 번째에 내려왔는지 R[key].요청기록 · R.관찰_0039483 에 남김
      // [12-15 · 2.9.12.0 !1900 0039483 해결] 다시 요청 우회 해제 → 한 번 요청에 파일이 와야 통과 (다시 켜려면 3)
      const MAX_REQ_0039483 = 1;
      const doExcel = (key, detail, attempt = 1) => {
        if (attempt === 1) R[key] = { 요청기록: [] };
        let before = [];
        cy.task('readDirectory', 'cypress/downloads').then((f0) => { before = f0; });
        cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
        cy.wait(1500);
        cy.get('.v-dialog--active').filter(':visible').last().then(($d) => {
          R[key].창 = tx($d[0]).slice(0, 200);
          const sels = $d.find('.v-select').filter((i, e) => vis(e)).toArray();
          R[key].선택칸 = sels.map((e) => ({ 라벨: tx(e.querySelector('label')), 값: tx(e.querySelector('.v-select__selections')) }));
          sels.forEach((e, i) => {
            if (tx(e.querySelector('.v-select__selections'))) return;
            cy.wrap(e).find('.v-select__selections').click({ force: true });
            cy.wait(800);
            cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile').first().click({ force: true });
            cy.wait(500);
          });
          const chk = $d.find('label').filter((i, e) => vis(e) && /상세/.test(tx(e)))[0];
          R[key].상세체크라벨 = chk ? tx(chk) : null;
          if (chk) {
            const inp = chk.closest('.v-input') && chk.closest('.v-input').querySelector('input[type="checkbox"]');
            const on = inp ? (inp.checked || inp.getAttribute('aria-checked') === 'true') : false;
            if (on !== detail) cy.wrap(chk).click({ force: true });
          }
          nX();
        });
        cy.get('.v-dialog--active').filter(':visible').last().find('.v-btn__content').filter((i, e) => /^(저장|확인|다운로드)$/.test(tx(e))).first().click({ force: true });
        cy.wait(2000);
        // [12-09] 2.9.11.0 .21 : 「상세 포함」 은 저장 뒤 3분이 지나도 파일이 안 내려옴 (손으로 누르면 진행 창과 함께 내려옴)
        //   → 저장 뒤 떠 있는 창 · 알림 · 진행 창 글자를 기록하고, 확인 창이 남아 있으면 확인을 누름
        cy.get('body').then(($b) => {
          R[key].저장뒤 = {
            창: $b.find('.v-dialog--active').filter((i, e) => vis(e)).toArray().map((e) => tx(e).slice(0, 200)),
            알림: $b.find('.v-snack__content, .v-alert, [role="alert"]').filter((i, e) => vis(e)).toArray().map((e) => tx(e).slice(0, 150)),
            진행창: $b.find('*').filter((i, e) => vis(e) && !e.children.length && /file-download-log-\d+\.zip|\d+\s*%/.test(tx(e))).toArray().map((e) => tx(e)).slice(0, 6),
          };
          nX();
          const ok = $b.find('.v-dialog--active .v-btn__content').filter((i, e) => vis(e) && /^(확인|예|OK)$/.test(tx(e)))[0];
          if (ok) cy.wrap(ok).click({ force: true });
        });
        const waitX = (n = 0) => cy.task('readDirectory', 'cypress/downloads').then((fs) => {
          const nw = fs.filter((x) => !before.includes(x) && !/\.(crdownload|tmp)$/.test(x));
          // [12-09] 2.9.11.0 .21 에서 「상세 포함」 파일이 2분 안에 안 내려옴 → 3분까지 기다림
          if (nw.length || n >= (attempt < MAX_REQ_0039483 ? 12 : 36)) return nw;
          cy.wait(5000, { log: false });
          return waitX(n + 1);
        });
        return waitX().then((nw) => {
          R[key].새파일 = nw;
          R[key].요청기록.push({ 번째: attempt, 파일: nw.length ? nw : '안 옴' });
          if (!nw.length && attempt < MAX_REQ_0039483) {
            nX();
            cy.log(`⚠️ [0039483] ${key} ${attempt}번째 요청 파일 안 옴 → 다시 요청`);
            cy.get('body').then(($b) => { const c = $b.find('.v-snack__content .v-btn, .v-snack__content button').filter((i, e) => vis(e)); if (c.length) cy.wrap(c).click({ force: true, multiple: true }); });
            return doExcel(key, detail, attempt + 1);
          }
          if (attempt > 1) R.관찰_0039483 = `${key} : ${attempt - 1}번 요청에서 파일이 안 오고 ${nw.length ? `${attempt}번째에 내려옴` : `${attempt}번째도 안 옴`}`;
          nX();
          const x = nw.find((y) => /\.(zip|xlsx?)$/i.test(y));
          // [12-09] 파일이 없을 때 [] 를 바로 돌려주면 cy 명령(nX)과 섞여 「mixing up async and sync」 오류 → cy.wrap 으로 감싸 아래 판정(파일이 내려옴)에서 실패하게 함
          return x ? readZip(x, key) : cy.wrap([], { log: false });
        });
      };

      let rowsA = []; let rowsB = [];
      doExcel('상세미포함', false).then((r) => { rowsA = r; nX(); });
      cy.wait(3000);
      // [12-09 · Mantis 0039483] 2.9.11.0 .21 : 파일 다운로드 탭에서 엑셀 다운로드를 연달아 요청하면 두 번째 파일이 내려오지 않음
      //   (「엑셀 다운로드 요청에 성공했습니다.」 알림만 · 새로 고침이나 다른 탭 이동 없이 다시 한 번 요청하면 내려옴 — 윤호 수동 확인)
      //   결함이 고쳐지면 이 블록을 지워 연속 요청으로 확인
      //   [12-09 2차] 탭 이동 · 새로 고침(F5) 모두 안 풀림 → [12-09 3차] 안 오면 다시 요청 (doExcel 안에서 최대 3번)
      doExcel('상세포함', true).then((r) => { rowsB = r; nX(); });

      // ---------- 비교 · 판정 ----------
      cy.then(() => {
        const A1 = R.상세미포함; const B1 = R.상세포함;
        const ha = A1.머리글 || []; const hb = B1.머리글 || [];
        const ca = (k) => ha.indexOf(k); const cb = (k) => hb.indexOf(k);
        // 화면 행 ↔ 엑셀 행 (접속 일시 + 파일 명)
        const key = (d, f) => `${norm(d).slice(0, 19)}|${norm(f)}`;
        const mapA = new Map(rowsA.map((r) => [key(r[ca('접속 일시')], r[ca('파일 명')]), r]));
        R.비교 = R.화면행.slice(0, 25).map((s) => {
          const r = mapA.get(key(s.일시, s.파일명));
          return r ? { 일시: s.일시, 화면건수: s.건수, 엑셀건수: norm(r[ca('건수')]), 화면크기: s.크기, 엑셀크기: ca('파일 크기') >= 0 ? norm(r[ca('파일 크기')]) : null } : { 일시: s.일시, 엑셀에없음: true };
        });
        // 상세 포함 : 미포함 머리글에 없는 열 = 유형별 열
        const typeCols = hb.map((h, i) => ({ h, i })).filter((o) => o.h && !ha.includes(o.h));
        R.유형별열 = typeCols.map((o) => o.h);
        R.유형합불일치 = rowsB.filter((r) => {
          const cnt = num(r[cb('건수')]);
          const sum = typeCols.reduce((a, o) => a + (num(r[o.i]) || 0), 0);
          return cnt !== null && typeCols.length && sum !== cnt;
        }).slice(0, 5).map((r) => ({ 일시: norm(r[cb('접속 일시')]), 건수: norm(r[cb('건수')]), 유형값: typeCols.map((o) => norm(r[o.i])) }));
        nX();

        expect((A1.새파일 || []).length, '[38750] 엑셀(상세 미포함) 파일이 내려옴').to.be.greaterThan(0);
        expect((B1.새파일 || []).length, '[38750] 엑셀(상세 포함) 파일이 내려옴').to.be.greaterThan(0);
        expect(ha, '[38750] 엑셀에 「파일 크기」 열').to.include('파일 크기');
        const matched = R.비교.filter((x) => !x.엑셀에없음);
        expect(matched.length, `엑셀에서 찾은 화면 행 (${R.비교.length}행 중)`).to.be.greaterThan(0);
        matched.forEach((x) => {
          expect(num(x.엑셀건수), `[38750] ${x.일시} 엑셀 건수 = 화면 건수`).to.eq(num(x.화면건수));
          expect(x.엑셀크기, `[38750] ${x.일시} 엑셀 파일 크기 = 화면 표기`).to.eq(x.화면크기);
        });
        expect(R.유형별열.length, '[38750] 상세 포함 엑셀의 유형별 열').to.be.greaterThan(0);
        expect(R.유형합불일치, '[38750] 상세 포함 · 유형별 열 합 = 건수').to.deep.eq([]);
      });
    }
    } else { skipExcel0039517('B02F_38750', '파일 다운로드 이력 엑셀(상세 미포함·포함)'); } // SKIP_EXCEL_0039517


 // ==========================================
// 기간 - "기간" input 클릭하여 달력 오픈 (한 달 전 날짜 동적 지정)
// ==========================================

// 1. 오늘 날짜 기준 한 달 전 날짜 계산
const targetDate = new Date();
targetDate.setMonth(targetDate.getMonth() - 1);
const targetYear = targetDate.getFullYear();
const targetMonth = targetDate.getMonth() + 1; // 0부터 시작하므로 +1
const targetDay = targetDate.getDate();

cy.log(`🎯 선택할 날짜: ${targetYear}년 ${targetMonth}월 ${targetDay}일`);    
 
// v2.9.4.0  이상행위 탭 삭제됨.
//     // 이력 > 접속기록 이력 > [이상행위] 탭 선택
//     cy.get('.tab-btn').contains('이상행위').should('be.visible').click({ force: true });
//     cy.wait(3000);
//     cy.log('--- 화면 검증 시작 ---');
//     cy.get('.tab-btn').contains('이상행위').closest('button').should('not.have.class', 'inactive');
//     // 설명: 'c-headline' 클래스를 가진 요소 중에 '이상행위' 글자가 보여야 한다.
//     cy.contains('.c-headline', '이상행위').should('exist');
//     // 시작날짜 달력 아이콘확인
//      dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
//     // 종료날짜 달력 아이콘확인
//     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
//     // 검색 조건 이름 입력란 확인
//     cy.get('input[aria-label="이상행위 유형"]').filter(':visible').should('be.visible');
//     cy.get('input[aria-label="경보 등급"]').filter(':visible').should('be.visible');
//     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible');
//     // v3.0.5.0_r34908 추가
//     //v3.0.5.0_r34908 토글문구 제거
//     //cy.get('.v-label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
//     //검색버튼 존재확인
//     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    
//     //표열 문구확인
//     cy.get('th').filter(':visible').contains('접근이력 일시').should('be.visible');
//     cy.get('th').filter(':visible').contains('사용자').should('be.visible');
//     cy.get('th').filter(':visible').contains('이상행위 유형').should('be.visible');
//     cy.get('th').filter(':visible').contains('이상행위 정책').should('be.visible');
//     cy.get('th').filter(':visible').contains('경보 등급').should('be.visible');
//     cy.get('th').filter(':visible').contains('개인정보 유무').should('be.visible');
//     // 3.0.5.1191_r35135 소명대상여부 -> 소명 대상 문구변경 
//     cy.get('th').filter(':visible').contains('소명 대상').should('be.visible');
//     cy.get('th').filter(':visible').contains('선택').should('be.visible'); 


//     //  // 기간 - 시작 날짜 달력 지정하기 
//     //  dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
//     //  cy.wait(1000);
//     //  // 1일 클릭
//     //  cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '1일').click({ force: true });
//     //  cy.wait(1000);
//     //  //달력창 닫기
//     //  cy.get('body').type('{esc}');
//     //  cy.log('✅ 시작 날짜 지정 성공');



// // 2. "기간" input 클릭하여 달력 오픈
// dateInputs().eq(0).find('input').first().click({ force: true });
// cy.wait(1000);

// // 3. 🌟 달력 헤더의 연/월과 목표 연/월을 비교해서, 필요한 만큼 이전/다음 달 화살표 클릭
// cy.get('.v-date-picker-header__value').filter(':visible').invoke('text').then((headerText) => {
//   // 헤더 텍스트 예: "2026년 8월"
//   const match = headerText.match(/(\d{4})년\s*(\d{1,2})월/);

//   if (match) {
//     const displayedYear = parseInt(match[1], 10);
//     const displayedMonth = parseInt(match[2], 10);

//     const diffMonths = (targetYear - displayedYear) * 12 + (targetMonth - displayedMonth);

//     if (diffMonths !== 0) {
//       const clicks = Math.abs(diffMonths);
//       // diffMonths < 0 이면 이전 달(chevron_left)로, > 0 이면 다음 달(chevron_right)로 이동
//       const iconName = diffMonths < 0 ? 'chevron_left' : 'chevron_right';

//       cy.log(`📅 달력 이동: ${clicks}회 ${diffMonths < 0 ? '이전' : '다음'} 달로 이동`);

//       for (let i = 0; i < clicks; i++) {
//         cy.get('.v-date-picker-header')
//           .filter(':visible')
//           .find('i.material-icons')
//           .contains(iconName)
//           .click({ force: true });
//         cy.wait(300);
//       }
//     }
//   }
// });

// // 4. 목표 일자 클릭 (예: "3일")
// cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', `${targetDay}일`).click({ force: true });
// cy.wait(1000);
// //달력창 닫기
// cy.get('body').type('{esc}');

// cy.log('✅ 시작 날짜 지정 성공');
// //-----------------------------------------------------------------
  



     
//     //조건입력 기능 동작 
//     //이상행위 유형 클릭하는 코드 
//     cy.get('input[aria-label=\"이상행위 유형\"]').closest('.v-input').filter(':visible').find('.v-input__slot').click({ force: true });
//     cy.wait(1000);
//     // 이상행위 유형중 개인정보 과다조회 클릭하는 코드
//     cy.get('.v-list__tile__title').filter(':visible').contains('개인정보 과다조회').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
//     // 선택 후 메뉴 닫기
//     cy.get('body').type('{esc}');


//     //검색버튼 클릭
//     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
//     cy.wait(1000);
    
//     //표 안의 결과 확인 
//     //표안의 소명 대상 문구확인 
//     cy.get('tbody').filter(':visible').contains('tr', '개인정보 과다조회').should('be.visible').invoke('text').should('match', /소명 대상|소명 불필요/);
  

//     cy.log('✅ 이력 - 이상행위 탭 진입 및 데이터 출력 확인 완료!');


    // 이력 > 접속기록 이력 > [검출] 탭 선택
    cy.get('.tab-btn').contains('검출').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('검출').closest('button').should('not.have.class', 'inactive');
    // 설명: 'c-headline' 클래스를 가진 요소 중에 '이상행위' 글자가 보여야 한다.
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘확인
    dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
    // 종료날짜 달력 아이콘확인
    cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
    // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="사용자 계정"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 파일 다운로드 등 일부 탭은 IP 범위(시작 IP · 종료 IP) → 「사용자 아이피」 한 칸으로 바뀜 — 둘 중 하나면 통과
     cy.get('body').should(($b) => {
       const v = (sel) => $b.find(sel).filter(':visible').length;
       const range = v('input[aria-label="시작 IP"]') > 0 && v('input[aria-label="종료 IP"]') > 0;
       const single = v('input[aria-label="사용자 아이피"]') + v('input[aria-label="사용자 IP"]') > 0;
       expect(range || single, 'IP 검색칸 (시작/종료 IP 또는 사용자 아이피)').to.be.true;
     });
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI"]').filter(':visible').should('be.visible');
     //3.0.3.0_R34785에서 해당항목 사라짐 
     //cy.get('input[aria-label="개인정보 건수"]').filter(':visible').should('be.visible');
     //토글문구 확인
    // cy.get('.v-label').filter(':visible').contains('미등록 사용자 제외').should('be.visible');
     // 3.0.5.1191_r35135 like -> 포함 문구 변경
     cy.get('input[aria-label="사용자 계정"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     cy.get('input[aria-label="URI"]').parents('.v-input').find('.v-chip__content').contains('포함').should('be.visible');
     //3.0.3.0_R34785에서 해당항목 사라짐 
     //cy.get('input[aria-label="개인정보 건수"]').parents('.v-input').find('.v-chip__content').contains('≥').should('be.visible');
     
    //검색버튼 존재확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    
    //표열 문구확인
    cy.get('th').filter(':visible').contains('접속 일시').should('be.visible');
    cy.get('th').filter(':visible').contains('업무시스템').should('be.visible');
    cy.get('th').filter(':visible').contains('정보 사용자').should('be.visible');
    cy.get('th').filter(':visible').contains('부서/소속').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 IP 주소').should('be.visible');
    cy.get('th').filter(':visible').contains('접속 메뉴/행위').should('be.visible'); 
    cy.get('th').filter(':visible').contains('검출 유형').should('be.visible');
    cy.get('th').filter(':visible').contains('개인정보 유형').should('be.visible'); 
    //화면가로스크롤 발생으로 존재만 확인
    //cy.get('th').filter(':visible').contains('검출 건수').should('exist');
    //cy.get('table.v-datatable').filter(':visible').find('th').filter(':visible').contains('검출 건수').should('exist'); 

    // 기능동작
    // 달력표를 펼침 
    // dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
    // cy.wait(1000);
    // // 1. 상단 제목('2026년 1월')을 클릭하여 '월 선택 모드'로 바꿉니다.
    // cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });

    // // 2. '4월'이라는 글자를 찾아 클릭합니다.
    //  cy.get('.v-date-picker-table--month').filter(':visible').contains('4월').click({ force: true });
    // // 달력 20일 클릭
    // cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '20일').closest('.v-btn').click({ force: true });
    // //달력창 닫기
    // cy.get('body').type('{esc}');

//=============================
// 한달전 선택하기
//=================================
    // 2. "기간" input 클릭하여 달력 오픈
dateInputs().eq(0).find('input').first().click({ force: true });
cy.wait(1000);

// 3. 🌟 달력 헤더의 연/월과 목표 연/월을 비교해서, 필요한 만큼 이전/다음 달 화살표 클릭
cy.get('.v-date-picker-header__value').filter(':visible').invoke('text').then((headerText) => {
  // 헤더 텍스트 예: "2026년 8월"
  const match = headerText.match(/(\d{4})년\s*(\d{1,2})월/);

  if (match) {
    const displayedYear = parseInt(match[1], 10);
    const displayedMonth = parseInt(match[2], 10);

    const diffMonths = (targetYear - displayedYear) * 12 + (targetMonth - displayedMonth);

    if (diffMonths !== 0) {
      const clicks = Math.abs(diffMonths);
      // diffMonths < 0 이면 이전 달(chevron_left)로, > 0 이면 다음 달(chevron_right)로 이동
      const iconName = diffMonths < 0 ? 'chevron_left' : 'chevron_right';

      cy.log(`📅 달력 이동: ${clicks}회 ${diffMonths < 0 ? '이전' : '다음'} 달로 이동`);

      for (let i = 0; i < clicks; i++) {
        cy.get('.v-date-picker-header')
          .filter(':visible')
          .find('i.material-icons')
          .contains(iconName)
          .click({ force: true });
        cy.wait(300);
      }
    }
  }
});

// 4. 목표 일자 클릭 (예: "3일")
cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', `${targetDay}일`).click({ force: true });
cy.wait(1000);
//달력창 닫기
cy.get('body').type('{esc}');

cy.log('✅ 시작 날짜 지정 성공');
//-----------------------------------------------------------------

    //사용자 상태 클릭
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

    // 사용자 상태 리스트 중 '등록' 선택 (안정화 버전)
    // ※ 검출 데이터가 '등록' 사용자로 있어야 함 (없으면 CRM dlp_tester.jsp 로 데이터 생성)
    cy.get('.v-menu__content.v-autocomplete__content').filter(':visible').contains('.v-list__tile__title', /^등록$/).click({ force: true });
    cy.wait(1000); // 선택 후 리스트가 닫히는 시간 확보


    //검색버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);



   // [2.9.9.0] 검출 탭의 날짜가 「하루 단위 목록(v-select)」 → 「기간(시작 일시 ~ 종료 일시)」으로 바뀜 (2026-11-23 .21 확인)
   //   위에서 시작일을 한 달 전으로 지정하고 검색했으므로, 그 기간 결과에서 검출 링크를 바로 찾는다
   //   없으면 dlp_tester 로 만든 검출이 반영될 때까지 30초 간격 최대 10회(약 5분) 다시 검색
   //   (이전 2.9.7 의 날짜별 순차 탐색 코드는 cypress/probe/bak/02_Basic_이력_spec.bak2_20261123 에 보관)
// [관찰 0039111] 2.9.9.0 검출 탭 — 시작일을 이전 날짜로 지정하면 검출이 조회되지 않음 (당일 범위만 조회, 하루 단위 날짜 목록 미표시)
//   한 달 기간 검색 결과가 0건이면 관찰로 기록하고, 시작일을 오늘로 바꿔 오늘 만든 검출을 확인한다
//   0039111 이 고쳐지면(한 달 기간에서 바로 조회되면) 로그에 「0039111 해결 확인 필요」가 남음 → 그때 아래 오늘 전환을 지우고 확인 조건으로 바꾼다
const pickStartToday = () => {
    const now = new Date();
    dateInputs().eq(0).find('input').first().click({ force: true });
    cy.wait(1000);
    cy.get('.v-date-picker-header__value').filter(':visible').should('have.length', 1).invoke('text').then((headerText) => {
        const m = headerText.match(/(\d{4})년\s*(\d{1,2})월/);
        if (!m) throw new Error(`달력 헤더 형식을 읽지 못했습니다: "${headerText.trim()}"`);
        const diff = (now.getFullYear() - Number(m[1])) * 12 + (now.getMonth() + 1 - Number(m[2]));
        for (let i = 0; i < Math.abs(diff); i++) {
            cy.get('.v-date-picker-header').filter(':visible').find('i.material-icons').contains(diff < 0 ? 'chevron_left' : 'chevron_right').click({ force: true });
            cy.wait(300);
        }
    });
    cy.get('.v-date-picker-table--date').filter(':visible').find('button')
        .filter((i, el) => el.textContent.replace(/\D/g, '') === String(now.getDate())).not('.v-btn--disabled').first().click({ force: true });
    cy.wait(1000);
    cy.get('body').type('{esc}');
    cy.wait(500);
    cy.log('📅 [0039111 대응] 시작일을 오늘로 변경');
};
// [2.9.10.0 !1661 · Mantis 0039111] 검출 탭은 기간 검색 뒤 표 위 「하루 단위 날짜 선택 목록」으로 그날 결과를 봄 (11-30 .21 확인)
//   수정 내용 = 이 날짜 목록을 다시 보이게 한 것 (한 달 기간 전체를 한 번에 보여 주는 것이 아님) → 목록이 보이는지 판정하고 오늘 날짜를 고름
const _dayToday = () => { const k = new Date(Date.now() + 9 * 3600e3); return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, '0')}-${String(k.getUTCDate()).padStart(2, '0')}`; };
const _daySel = ($b) => $b.find('.v-select').filter((i, e) => Cypress.$(e).is(':visible') && /^\s*\d{4}-\d{2}-\d{2}\s*$/.test(Cypress.$(e).find('.v-select__selection').first().text()))[0];
// 날짜 목록은 처음 20개만 그려짐 (Vuetify 목록) → 한 달 기간이면 오늘(맨 아래)이 아직 없음 → 목록을 아래로 내려 다음 20개를 그리게 한 뒤 찾음
const _pickDayInMenu = (day, n = 0) => cy.get('.v-menu__content:visible').last().then(($m) => {
    const hit = $m.find('.v-list__tile__title').filter((i, e) => e.textContent.trim() === day)[0];
    if (hit) { cy.wrap(hit).scrollIntoView().click({ force: true }); return; }
    const tiles = $m.find('.v-list__tile__title').toArray().map((e) => e.textContent.trim());
    if (n >= 10) { cy.log(`⚠️ [0039111] 날짜 목록에 ${day} 없음 (그려진 ${tiles.length}개 · 마지막 ${tiles[tiles.length - 1] || '-'})`); return; }
    $m[0].scrollTop = $m[0].scrollHeight;
    $m[0].dispatchEvent(new Event('scroll'));
    cy.wait(500);
    _pickDayInMenu(day, n + 1);
});
const pickDayToday = () => cy.get('body').then(($b) => {
    const sel = _daySel($b);
    if (!sel) { cy.log('⚠️ [0039111] 검출 탭 날짜 선택 목록이 보이지 않음'); return; }
    const today = _dayToday();
    const cur = Cypress.$(sel).find('.v-select__selection').first().text().trim();
    if (cur === today) return;
    cy.wrap(Cypress.$(sel).find('.v-select__slot')[0]).click({ force: true });
    cy.wait(800);
    _pickDayInMenu(today);
    cy.wait(2500);
    // 고른 날짜가 오늘로 바뀌었는지 확인 (목록에 오늘이 없으면 여기서 실패)
    cy.get('body', { timeout: 10000 }).should(($b2) => {
        const s2 = _daySel($b2);
        expect(s2 ? Cypress.$(s2).find('.v-select__selection').first().text().trim() : null, `[0039111] 날짜 목록에서 오늘(${today}) 선택`).to.eq(today);
    });
    cy.log(`📅 [0039111] 날짜 선택 ${cur} → ${today}`);
});
const checkDayList = () => cy.get('body').then(($b) => {
    const sel = _daySel($b);
    cy.writeFile('cypress/probe/검출탭_날짜목록_2910.json', { 시각: new Date().toISOString(), 보임: !!sel, 고른날짜: sel ? Cypress.$(sel).find('.v-select__selection').first().text().trim() : null }, { log: false });
    expect(!!sel, '!1661 검출 탭 하루 단위 날짜 선택 목록 표시 (Mantis 0039111)').to.eq(true);
});
const monthCheck = () => {
    cy.wait(3000);
    checkDayList();   // 날짜 선택 목록이 보여야 함 (0039111 수정 확인)
    pickDayToday();   // 오늘 날짜 고르기 (오늘 만든 검출)
    // pickStartToday(); — 옛 우회 (시작일을 오늘로) 는 쓰지 않음
    findDetection(0);
};
// [12-23] 검출 탭은 오래된 것부터 10건씩 표시 → 그날 앞쪽에 「자동 확정」 행(이메일만 든 기록)이 10건 이상이면 「검출」 행이 다음 페이지로 밀림
//   (12-23 GitHub · 로컬 실패 원인) → 「검출」 링크가 보일 때까지 다음 페이지로 넘김. 끝까지 없으면 그대로 두고 부른 쪽에서 판단
const toDetectPage = (p = 1) => cy.get('body').then(($b) => {
    const shown = (e) => Cypress.$(e).is(':visible') && !e.closest('.v-dialog, .v-menu__content, .v-date-picker');
    if ($b.find('tbody:visible a:contains("검출"):visible').length) { if (p > 1) cy.log(`📄 「검출」 행이 ${p}페이지에 있음`); return; }
    const next = $b.find('.list-pager-center button, button.v-pagination__navigation').filter((i, e) => shown(e) && /chevron_right/.test(e.textContent)).last()[0];
    if (!next || next.disabled || /disabled/.test(next.className) || p >= 30) { cy.log(`📄 ${p}페이지까지 「검출」 행 없음 (다음 버튼 ${next ? '있음' : '못 찾음'})`); return; }
    cy.wrap(next).click({ force: true });
    cy.wait(2500);
    toDetectPage(p + 1);
});
const DET_TRIES = 10;
const findDetection = (n) => {
    cy.wait(2000);
    toDetectPage(); // 「검출」 행이 있는 페이지로
    cy.get('body').then(($b) => {
        if ($b.find('tbody:visible a:contains("검출"):visible').length) {
            cy.log(`✅ 기간 안 검출 결과 발견 (${n}회 다시 검색)`);
            cy.get('tbody', { timeout: 10000 }).filter(':visible').contains('a', '검출').should('be.visible').click({ force: true });
            cy.wait(1000);
            return;
        }
        if (n >= DET_TRIES) {
            cy.log('❌ 한 달 기간 안에 검출 데이터가 없습니다 (약 5분 대기 후에도 반영 안 됨)');
            cy.get('tbody:visible a:contains("검출")').should('be.visible'); // 의도적 실패
            return;
        }
        cy.log(`⏳ 기간 안 검출 결과 없음 — 30초 후 다시 검색 (${n + 1}/${DET_TRIES})`);
        cy.wait(30000);
        cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
        cy.wait(2000);
        pickDayToday(); // 다시 검색하면 날짜 목록이 처음 날짜로 돌아갈 수 있음
        findDetection(n + 1);
    });
};
monthCheck();


// =====================================================
// 검출창 닫기 (위의 함수 안에서 팝업을 열었으므로 공통 실행)
// =====================================================
cy.log('검출 팝업 닫기 진행');
closeBtn0039517();
cy.wait(1000);
    
    cy.log('✅ 이력 - 검출 탭 진입 및 데이터 출력 확인 완료!');
 

    //이력 > 접속기록 이력 > [통합]탭 선택
    cy.get('.tab-btn').contains('통합').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('통합').closest('button').should('not.have.class', 'inactive');
    // 설명: 'c-headline' 클래스를 가진 요소 중에 '이상행위' 글자가 보여야 한다.
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘확인
    dateInputs().eq(0).find('.material-icons').contains('event').should('be.visible');
     // 종료날짜 달력 아이콘확인
     cy.get('input[type="text"][readonly="readonly"]').filter(':visible').eq(1).closest('.v-input').find('.material-icons:contains("event")').should('be.visible');
     // 검색 조건 이름 입력란 확인
     cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="부서/소속"]').filter(':visible').should('be.visible');
     //왜 2개 정보사용자?? (맨티스 이슈보고 : 37121 ) 
     // v3.0.5.0_r34908 제거됨.
     cy.get('input[aria-label="정보 사용자"][role="combobox"]').filter(':visible').should('be.visible');
     //cy.get('input[aria-label="정보 사용자"]').filter(':visible').should('be.visible');
     // [2.9.9.0] 칸 이름이 「사용자 IP」 또는 「사용자 아이피」
     cy.get('input[aria-label="사용자 IP"], input[aria-label="사용자 아이피"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="URI 주소"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="접속 메뉴"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="행위 유형"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="개인정보 건수"]').filter(':visible').should('be.visible');
     cy.get('input[aria-label="개인정보 건수"]').parents('.v-input').find('.v-chip__content').contains('이상').should('be.visible');
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').should('be.visible');

    //검색 버튼 존재확인 
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 전체 건수 버튼 존재확인 
    cy.get('.v-btn__content').filter(':visible').contains('전체 건수').should('be.visible');
    //토글 문구 확인
    cy.get('label').filter(':visible').contains('개인정보').should('be.visible');
    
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
    // 3.0.5.1191_r35135 가로 스크롤 문제로 DOM 존재 확인으로 처리 
    cy.get('th').contains('처리').should('exist');

    //달력표를 펼침 
    //dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
    dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });

    cy.wait(1000);
    // 1. 상단 제목('2026년 1월')을 클릭하여 '월 선택 모드'로 바꿉니다.
    cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
    cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤

    // 2. '1월'이라는 글자를 찾아 클릭합니다.
     cy.get('.v-date-picker-table--month').filter(':visible').contains('1월').click({ force: true });
    // 달력 20일 클릭
    cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '20일').closest('.v-btn').click({ force: true });
    //달력창 닫기
    cy.get('body').type('{esc}');


    // 조건 입력 
    //업무시스템 클릭하는 코드 
    cy.get('input[aria-label=\"업무시스템\"]').closest('.v-input').filter(':visible').find('.v-input__slot').click({ force: true });
    cy.wait(1000);
    // 업무시스템중 리눅스_배송관리 클릭하는 코드
    cy.get('.v-list__tile__title').contains('리눅스_배송관리').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    // 선택 후 메뉴 닫기
    cy.get('body').type('{esc}');



    // 사용자 상태 - 미등록  선택----------------------------------------------- 
     cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
     cy.wait(1000);

     cy.get('.v-list__tile__title').contains('미등록').should('be.visible').click({ force: true });
     cy.wait(1000);

     //검색버튼 클릭
     // [2.9.10.0 !1594-16 · Mantis 0039210] 「검색」 앞에 「검색 조건 초기화」 단추가 생김 → 그 단추가 눌리면 조건이 모두 기본값(오늘)으로 바뀜
     //   정확히 「검색」을 눌러 고른 조건(1월 20일 · 리눅스_배송관리 · 미등록)으로 조회되는지 요청 주소로 확인 · 주소는 probe/B02_미등록검색_요청.json
     cy.intercept('GET', /\/logcatch\/api\/v1\/access-log\?/).as('B02_unreg');
     cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
     cy.wait('@B02_unreg', { timeout: 30000 }).then((x) => {
       const u = decodeURIComponent(x.request.url);
       cy.writeFile('cypress/probe/B02_미등록검색_요청.json', { url: u }, { log: false });
       expect(u, '고른 시작일(1월 20일)로 조회 — 오늘 날짜면 「검색 조건 초기화」가 눌린 것').to.match(/startDate=\d{4}-01-20/);
     });
     cy.wait(1000);

    // [검증] 검색 결과 검증
cy.get('tbody tr').filter(':visible').first().within(() => {
  
  // 1. 정규식을 사용하여 '비로그인' 또는 '미등록 사용자'가 포함된 a 태그가 있는지 확인
  cy.get('a').contains(/비로그인|미등록 사용자/).should('exist').then(($el) => {
    
    // 2. 만약 화면에 보인다면 색상까지 디테일하게 검증
    if ($el.is(':visible')) {
      // [2.9.7] 테마별 글자색: 라이트 rgb(0, 0, 0) / 다크 rgb(241, 245, 249) — 계정 테마가 다크로 저장되어 있으면 흰색 계열
      const dark = Cypress.$($el[0].ownerDocument).find('.application.theme--dark, .v-application.theme--dark').length > 0;
      cy.wrap($el).should('have.css', 'color', dark ? 'rgb(241, 245, 249)' : 'rgb(0, 0, 0)');
      
      // 어떤 텍스트로 통과했는지 Cypress 로그에 남겨두면 나중에 디버깅하기 좋습니다.
      cy.log(`검증 통과 텍스트: ${$el.text()}`); 
      
    } else {
      // 안 보인다면 로그만 남기고 패스
      cy.log('데이터(비로그인/미등록 사용자)가 존재하지만 화면에는 숨겨져 있습니다.');
    }
  });
});

      // 사용자 상태 - 전체 선택----------------------------------------------- 
      cy.get('input[aria-label="사용자 상태"]').filter(':visible').click({ force: true });
      cy.wait(1000);

      // 🌟 [핵심 수정] .v-menu__content:visible 를 추가하여 
      // "현재 화면에 열려있는(보이는) 메뉴 창" 안에서만 '전체'를 찾도록 스코프를 제한합니다.
      cy.get('.v-menu__content:visible').contains('.v-list__tile__title', '전체').click({ force: true });
        
      cy.wait(1000);

      //검색버튼 클릭
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      cy.wait(1000);

    // [검증] 검색 결과 검증
cy.get('tbody tr').filter(':visible').first().then(($row) => {
  
  // 1. '미등록 부서'가 행 안에 존재하는지 확인
  const hasDept = $row.find('a:contains("미등록 부서")').length > 0;
  if (hasDept) {
    cy.log('✅ [미등록 부서] 발견: 검증을 수행합니다.');
    cy.wrap($row).contains('a', '미등록 부서').should('be.visible');
  } else {
    cy.log('⚪ [미등록 부서] 없음: 검증을 건너뜁니다.');
  }

  // 2. '미등록 사용자'로 시작하는 텍스트가 존재하는지 확인 (정규식 활용)
  // jQuery의 filter를 사용하여 텍스트 패턴을 찾습니다.
  const hasUser = $row.find('a').filter((i, el) => /^미등록 사용자/.test(el.innerText)).length > 0;
  if (hasUser) {
    cy.log('✅ [미등록 사용자] 발견: 검증을 수행합니다.');
    cy.wrap($row).contains('a', '미등록 사용자').should('be.visible');
  } else {
    cy.log('⚪ [미등록 사용자] 없음: 검증을 건너뜁니다.');
  }

});

    if (!SKIP_EXCEL_0039517) {
    // 엑셀 다운로드 클릭하는 코드 
    // [12-09 · Mantis 0039483 관련] 앞 파일 다운로드 탭 엑셀 뒤 통합 탭에서 「엑셀 다운로드」를 눌러도 창이 안 열림 (.21 2.9.11.0)
    //   → 창이 안 열리면 10초 뒤 다시 누름 (최대 4번) · 몇 번째에 열렸는지 cypress/probe/B02_통합엑셀창.json 에 기록
    const openExcelDlg = (n = 1) => {
      cy.get('.v-btn__content').filter(':visible').contains('엑셀 다운로드').click({ force: true });
      cy.wait(1500);
      return cy.get('body').then(($b) => {
        const open = $b.find('.v-dialog--active').filter((i, e) => !!(e.offsetWidth || e.offsetHeight)).length > 0;
        if (open || n >= 2) { // [12-16] 0039483 해결 뒤에도 GitHub 실행에서 첫 클릭에 창이 안 열린 적 있음 (테스트 전체 재시도로 통과) → 1번만 다시 누르고, 2번째에 열리면 관찰 기록
          cy.writeFile('cypress/probe/B02_통합엑셀창.json', { 시각: new Date().toISOString(), 열림: open, 번째: n }, { log: false });
          if (n > 1) cy.log(`⚠️ [0039483 관련] 통합 탭 엑셀 다운로드 창 : ${n}번째 눌러서 ${open ? '열림' : '안 열림'}`);
          return;
        }
        cy.get('body').then(($c) => { const x = $c.find('.v-snack__content .v-btn, .v-snack__content button').filter((i, e) => !!(e.offsetWidth || e.offsetHeight)); if (x.length) cy.wrap(x).click({ force: true, multiple: true }); });
        cy.wait(10000);
        openExcelDlg(n + 1);
      });
    };
    openExcelDlg();
    // 엑셀 파일 다운로드 확인창 진행
    // 파일다운로드 그룹 선택 (팝업창에서찾기 )
    cy.get('.v-dialog--active').find('.v-select__selections').first().click({ force: true });
    
    cy.wait(1000);
    cy.get('.v-list__tile__title').filter(':visible').contains('접속이력 조회 화면 결과 파일').closest('.v-list__tile').click({ force: true });
    // 다운로드 유형 선택
    cy.get('.v-dialog--active').find('.v-select__selections').eq(1).click({ force: true });
    cy.get('.v-list__tile__title').filter(':visible').contains('날짜별').closest('.v-list__tile').click({ force: true });
    //개인정보 유형별 상세내역 포함 클릭 
    cy.get('.v-dialog--active').contains('label', '개인정보 유형별 상세 내역 포함').click({ force: true });
    cy.get('.v-btn__content').filter(':visible').contains('저장').click({ force: true });
    
    // 2. [수정] be.visible 대신 exist를 먼저 사용하고, 텍스트 확인을 결합합니다.
    //cy.contains('엑셀 다운로드 요청에 성공했습니다', { timeout: 10000 }).should('exist'); // 찰나의 순간이라도 DOM에 나타나면 성공 처리
    cy.contains(/엑셀.*요청.*성공/, { timeout: 30000 }).should('exist');

    // 3. 사라지는 것 확인
    cy.get('.v-snack__content', { timeout: 30000 }).should('not.exist');
     
    // [12-01] 7초 한 번 확인 → 최대 90초 동안 5초마다 확인
    //   2.9.10.0 부터 「검색」이 고른 조건(1월 20일 ~ 오늘)으로 조회되어 엑셀이 커짐 (전에는 「검색 조건 초기화」가 눌려 오늘 하루치만 받음)
    //   Auto-PC 12-01 실행 : 7초 안에 zip 이 없어 실패
    // 폴더경로 : C:\Users\user\Desktop\CypressWork\cypress\downloads (수행 시 기존 파일은 자동으로 지움)
    const waitZip = (n = 0) => cy.task('readDirectory', 'cypress/downloads').then((files) => {
      const myFile = files.find((file) => file.includes('log-excel') && file.endsWith('.zip'));
      if (myFile) { cy.log(`✅ 다운로드 성공! 파일명: ${myFile} (${n * 5}초)`); return; }
      if (n >= 18) { expect(myFile, `엑셀 zip 다운로드 (90초 동안 없음 · 폴더: ${files.join(', ') || '비어 있음'})`).to.not.be.undefined; return; }
      cy.wait(5000, { log: false });
      waitZip(n + 1);
    });
    cy.wait(2000);
    waitZip();
    } else { skipExcel0039517('B02_통합', '통합 탭 엑셀 다운로드'); } // SKIP_EXCEL_0039517

    
    cy.log('✅ 이력 - 통합 탭 진입 및 데이터 출력 확인 완료!');


//===========================================
// 접속 메뉴 - 단일 업무시스템 확인 Case
//========================================
// 업무시스템 초기화
cy.get('input[aria-label=\"업무시스템\"]').closest('.v-input').filter(':visible').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
cy.wait(1000);
// 업무시스템 선택
cy.get('input[aria-label=\"업무시스템\"]').closest('.v-input').filter(':visible').find('.v-input__slot').click({ force: true });
cy.wait(1000);
// 업무시스템 - 리녹스_VIP고객 선택
cy.get('.v-list__tile__title').contains('리눅스_VIP고객').scrollIntoView().should('be.visible').click({ force: true });
cy.get('body').type('{esc}');
cy.wait(1000); // 상위 메뉴가 완전히 닫히고 내부 상태가 업데이트될 때까지 넉넉히 대기

// 접속메뉴 선택
cy.get('input[aria-label="접속 메뉴"]').filter(':visible').click({ force: true }); // slot이 아닌 input 본체를 클릭
cy.wait(1500); 

// ✨사용자님의 수동 해결법 적용: 창을 닫습니다. (No data 상태 갱신 목적)
cy.get('body').type('{esc}');
cy.wait(500);

// ✨ 4. 두 번째 클릭: 다시 접속 메뉴를 엽니다. 이제 데이터가 그려져 있을 것입니다.
cy.get('input[aria-label="접속 메뉴"]').filter(':visible').click({ force: true });
cy.wait(1000); // 애니메이션 대기

//'VIP_대량 조회 훈련 접속메뉴 선택
cy.get('.v-list__tile__title', { timeout: 10000 }).contains('VIP_대량 조회 훈련').scrollIntoView().should('be.visible').click({ force: true });
cy.get('body').type('{esc}');

//검색버튼 클릭
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
cy.wait(1000);

// 검색 결과 검증 
// [검증] 검색 결과의 모든 행(Row)에 'VIP_대량 조회 훈련'이 포함되어 있는지 확인
cy.get('tbody tr')
  .filter(':visible') // 화면에 보이는 실제 데이터 행만 추려냄
  .each(($row, index) => {
    // 각 행(tr) 안에서 a 태그를 찾아 텍스트 검증
    cy.wrap($row).within(() => {
      cy.get('a')
        .contains('VIP_대량 조회 훈련')
        .should('exist') // DOM에 존재하는지 확인
        .and('be.visible'); // 사용자 눈에도 잘 보이는지 확인
        
      // (선택) 몇 번째 줄 검증 중인지 로그를 남기면 디버깅할 때 아주 편합니다.
      cy.log(`${index + 1}번째 줄 검증 완료!`);
    });
  });
/*
// 맨티스 이슈 : 38305
// 복수 업무시스템 선택하라는 알림창 뜨는 이슈
//===========================================
// 접속 메뉴 - 복수 or 전체선택시 업무시스템 확인 Case
//========================================
// 업무시스템 초기화
cy.get('input[aria-label=\"업무시스템\"]').closest('.v-input').filter(':visible').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
cy.wait(1000);
// 업무시스템 선택
cy.get('input[aria-label=\"업무시스템\"]').closest('.v-input').filter(':visible').find('.v-input__slot').click({ force: true });
cy.wait(1000);
// 업무시스템 - 전체 선택
cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', '리눅스_VIP고객').scrollIntoView().should('be.visible').click({ force: true });
cy.wait(1000);
cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', 'JEUS_CRM고객관리').scrollIntoView().should('be.visible').click({ force: true });
cy.get('body').type('{esc}');
cy.wait(1000); // 상위 메뉴가 완전히 닫히고 내부 상태가 업데이트될 때까지 넉넉히 대기

// 접속메뉴 선택
cy.get('input[aria-label="접속 메뉴"]').filter(':visible').click({ force: true }); // slot이 아닌 input 본체를 클릭
cy.wait(1500); 

// ✨사용자님의 수동 해결법 적용: 창을 닫습니다. (No data 상태 갱신 목적)
cy.get('body').type('{esc}');
cy.wait(500);

// ✨ 4. 두 번째 클릭: 다시 접속 메뉴를 엽니다. 이제 데이터가 그려져 있을 것입니다.
cy.get('input[aria-label="접속 메뉴"]').filter(':visible').click({ force: true });
cy.wait(1000); // 애니메이션 대기

//'VIP_대량 조회 훈련 접속메뉴 선택
cy.get('.v-list__tile__title', { timeout: 10000 }).contains('VIP_대량 조회 훈련').scrollIntoView().should('be.visible').click({ force: true });
cy.get('.v-list__tile__title', { timeout: 10000 }).contains('사전소명_JEUS_CRM').scrollIntoView().should('be.visible').click({ force: true });

cy.get('body').type('{esc}');

//검색버튼 클릭
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
cy.wait(1000);

// 검색 결과 검증 
// [검증] 검색 결과의 모든 행(Row)에 'VIP_대량 조회 훈련'이 포함되어 있는지 확인
cy.get('tbody tr')
  .filter(':visible')
  .each(($row, index) => {
    cy.wrap($row).within(() => {
      cy.get('a')
        .contains(/VIP_대량 조회 훈련|사전소명_JEUS_CRM/)
        .should('exist')
        .and('be.visible');

      cy.log(`${index + 1}번째 줄 검증 완료!`);
    });
  });

 */


    // ==========================================
    // [2.9.11.0 !1200 · Mantis 38305] 통합 탭 — 업무시스템 2개 선택 후 접속 메뉴 → 「하나만 선택」 안내 (조회 전용)
    //   이전 2.9.x : 「업무시스템을 선택해주세요.」 로 이유를 알 수 없었음 (위 주석 블록은 옛 시나리오)
    //   기록 cypress/probe/B02_38305.json
    // ==========================================
    {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      const R = { 시각: new Date().toISOString() };
      // [12-09] 업무시스템 칩이 있으면 입력란이 숨겨져 :visible 로 안 잡힘 → 보이는 칸(.v-input)으로 찾음
      const bsn = () => cy.get('input[aria-label="업무시스템"]').then(($i) => cy.wrap($i.toArray().map((e) => e.closest('.v-input')).filter((v) => v && vis(v))[0]));
      // [12-09] 「접속 메뉴」 입력칸이 화면에 2개(다른 탭의 숨은 칸 포함) → .first() 가 숨은 칸을 집어 ✕ · 클릭이 엉뚱한 칸에 감 → 보이는 칸(.v-input)만
      const menu = () => cy.get('input[aria-label="접속 메뉴"]').then(($i) => cy.wrap($i.toArray().map((e) => e.closest('.v-input')).filter((v) => v && vis(v))[0]));
      // [12-09 · Mantis 0039486] 업무시스템을 바꿔도 이전 업무시스템의 접속 메뉴 선택이 남아 조건이 꼬임 → 우회 : 시작 전 · 끝난 뒤 접속 메뉴 선택을 지움 (✕)
      //   0039486 이 고쳐지면 clearMenu 를 빼고, 업무시스템을 바꾼 뒤 접속 메뉴 선택이 자동으로 풀리는지 판정으로 바꿈
      const clearMenu = () => menu().then(($v) => { const c = $v.find('.v-input__icon--clear .v-icon')[0]; R.접속메뉴_지우기전 = tx($v.find('.v-select__selections')[0]); if (c) cy.wrap(c).click({ force: true }); });
      cy.get('body').type('{esc}');
      clearMenu();
      cy.wait(800);
      bsn().then(($v) => { const c = $v.find('.v-input__icon--clear .v-icon')[0]; if (c) cy.wrap(c).click({ force: true }); });
      cy.wait(800);
      bsn().find('.v-input__slot').click({ force: true });
      cy.wait(1000);
      ['리눅스_VIP고객', 'JEUS_CRM고객관리'].forEach((n) => cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', n).scrollIntoView().click({ force: true }));
      cy.get('body').type('{esc}');
      cy.wait(1000);
      // [12-09] 접속 메뉴 칩이 있으면 입력칸이 숨겨져 :visible 로 안 잡힘 → 칸(.v-input__slot)을 누름
      // [12-09] 칸(.v-input__slot)만 누르면 목록은 열리는데 안내가 안 뜸 (손으로 누르면 목록 + 안내 같이 뜸) → 보이는 칸 안의 입력란(input)을 직접 누름
      menu().find('input[aria-label="접속 메뉴"]').first().click({ force: true });
      // [12-09] 앞 실행에서 화면에는 「알림」 창이 떴는데 기록(안내)이 빈 값 → 창 종류에 상관없이 보이는 글자에 안내 문구가 나올 때까지 최대 8초 기다린 뒤 읽음
      cy.get('body', { timeout: 8000 }).should(($b) => {
        const hit = $b.find('*').filter((i, e) => vis(e) && !e.children.length && /하나만 선택|업무시스템을 선택/.test(tx(e))).length;
        expect(hit, '접속 메뉴 클릭 뒤 안내 문구').to.be.greaterThan(0);
      });
      cy.get('body').then(($b) => {
        const box = $b.find('*').filter((i, e) => vis(e) && !e.children.length && /하나만 선택|업무시스템을 선택/.test(tx(e))).first();
        R.안내 = tx(box[0]);
        R.안내창 = tx(box.closest('.v-dialog, .v-card, .v-snack, [role="dialog"], [role="alert"]')[0]).slice(0, 200);
        cy.writeFile('cypress/probe/B02_38305.json', R, { log: false });
        // 안내창 닫기 (확인 · Esc)
        const ok = $b.find('.v-dialog--active .v-btn').filter((i, e) => vis(e) && /^(확인|OK)$/.test(tx(e)))[0];
        if (ok) cy.wrap(ok).click({ force: true }); else cy.get('body').type('{esc}');
      });
      cy.wait(800);
      // 업무시스템 · 접속 메뉴 선택 되돌림
      bsn().then(($v) => { const c = $v.find('.v-input__icon--clear .v-icon')[0]; if (c) cy.wrap(c).click({ force: true }); });
      cy.wait(800);
      clearMenu();
      cy.then(() => expect(R.안내, '[!1200 · 38305] 업무시스템 2개 선택 시 「접속메뉴 검색은 업무시스템을 하나만 선택해주세요.」').to.match(/하나만 선택/));
    }

    // ==========================================
    // [2.9.9.0 Basic] 이력 > 접속기록 이력 > 이상행위 탭 — 검색 조건 확인 (조회 전용)
    //   1) 탭 이동 · 안내문 · 검색 조건 구성  2) 위험도 「심각」 + 기간 「최근 7일」 → 검색 요청에 조건이 실리는지
    //   3) 결과 0건이면 빈 목록 문구
    // ==========================================
    {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      const btn = (s) => cy.get('button, .v-btn').filter((i, e) => vis(e) && tx(e) === s);
      cy.visit('https://10.10.54.21:18443/logcatch/record/accessLog/fileDownloadLog');
      cy.wait(4000);
      cy.intercept('GET', /anomaly\/detection\/alerts/).as('B02A_alerts');
      cy.get('.tab-btn').contains('이상행위').should('be.visible').click({ force: true });
      cy.url({ timeout: 15000 }).should('include', '/record/accessLog/anomalyResult');
      cy.wait('@B02A_alerts', { timeout: 30000 }).its('response.statusCode').should('eq', 200);
      cy.contains('각 정책의 최신 버전에서 생성된 경보만 표시됩니다').should('be.visible');
      cy.get('input[placeholder="정책 선택"]').filter(':visible').should('have.length', 1);
      cy.get('input[placeholder="메시지 + 정책명 검색"]').filter(':visible').should('have.length', 1);
      cy.get('input[placeholder="YYYY-MM-DD"]').filter(':visible').should('have.length', 2);
      ['전체', '심각', '경계', '주의', '오늘', '최근 7일', '최근 30일', '3개월', '1년'].forEach((s) => btn(s).should('have.length.at.least', 1));
      // 숨은 창(트리)에도 같은 글자가 있어, 화면에 보이는 글자만 찾음
      ['위험도', '기간'].forEach((l) => cy.get('body').should(($b) => expect($b.find('*').filter((i, e) => vis(e) && e.children.length === 0 && tx(e) === l).length, `「${l}」 조건 이름`).to.be.at.least(1)));

      // 2) 조건 넣고 검색
      btn('심각').first().click({ force: true });
      btn('최근 7일').first().click({ force: true });
      cy.wait(800);
      cy.get('input[placeholder="YYYY-MM-DD"]').filter(':visible').first().invoke('val').then((start) => {
        expect(start, '최근 7일 선택 후 시작일').to.match(/^\d{4}-\d{2}-\d{2}$/);
        cy.get('.v-btn').filter((i, e) => vis(e) && /검색$/.test(tx(e))).last().click({ force: true });
        // [2026-11-23] 「심각」을 누를 때도 바로 조회가 나가므로, 검색 버튼 뒤의 마지막 요청으로 판정
        cy.wait('@B02A_alerts', { timeout: 30000 });
        cy.wait(2500);
        cy.get('@B02A_alerts.all').then((all) => all[all.length - 1]).then((x) => {
          const url = decodeURIComponent(x.request.url);
          cy.writeFile('cypress/probe/B02A_이상행위탭_검색요청.json', { url, 응답: x.response.body && x.response.body.data && { totalCount: x.response.body.data.totalCount } });
          expect(x.response.statusCode, '이상행위 경보 검색').to.eq(200);
          expect(x.response.body.success, '응답 success').to.eq(true);
          // [2026-11-23] 이전 관찰(기간 조건 없음)은 「심각」 클릭 때 나간 요청을 본 것 — Depth 08 에서 최근 7일 · 30일 · 오늘 모두 기간 전달 확인
          expect(url, '검색 요청에 시작일 (최근 7일)').to.match(new RegExp(`dateFrom=${start}`));
          expect(url, '검색 요청에 위험도 조건').to.match(/severit/i);
          const n = (x.response.body.data && x.response.body.data.totalCount) || 0;
          if (n === 0) cy.get('body').should(($b) => expect($b.find('*').filter((i, e) => vis(e) && e.children.length === 0 && /데이터가 없습니다|경보가 없습니다|없습니다/.test(tx(e))).length, '0건 안내 문구').to.be.at.least(1));
          else cy.get('tbody tr, .alert-row, .v-card').filter(':visible').should('have.length.at.least', 1);
        });
      });
      cy.log('✅ [2.9.9.0] 이력 이상행위 탭 검색 확인 완료');
    }

    // ==========================================
    // [2.9.9.0 Basic] 이력 릴리즈노트 확인 (조회 전용)
    //   !1479 상세 접속기록 정보 열 · 상세 팝업 이동 버튼에 이상행위 없음 (통합 · 그룹)
    //   !1491 통합 — 접속 일시 내림차순 후 다음 페이지에서도 sort=accessDate,desc 유지
    //   !1446 전체 건수 조회 전에도 다음 페이지 이동(1-25 → 26-50) · 「전체 건수」 → 「전체: N」 (통합 · 사용자 추적)
    //   !1477 검출 탭 — 행(링크 아닌 칸) · 개인정보 유형 아이콘을 눌러도 검출 팝업이 한 번만 열림
    // ==========================================
    {
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const tx = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      const H = 'https://10.10.54.21:18443';
      const openDlg = ($b) => $b.find('.v-dialog--active').filter((i, e) => vis(e));
      const closeDlgs = () => {
        cy.get('body').then(($b) => {
          const d = openDlg($b);
          if (!d.length) return;
          // 「개인정보 사용 내역」 팝업은 Esc 로 닫히지 않고 머리 오른쪽 X(아이콘)로만 닫힘
          const cand = d.last().find('button, .v-btn, i, .v-icon, svg, [class*="close"]').filter((i, e) => vis(e) && (
            /^(닫기|close|×|✕)$/.test(tx(e)) || /close/i.test(String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className)) || /닫기|close/i.test(e.getAttribute('aria-label') || '')));
          const x = cand.filter((i, e) => /^닫기$/.test(tx(e)))[0] || cand.closest('button, .v-btn')[0] || cand[0];
          if (x) cy.wrap(x).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
        });
        cy.wait(1000);
        cy.get('body').should(($b) => expect(openDlg($b).length, '팝업 닫힘').to.eq(0));
      };
      const pickDay1 = () => {
        dateInputs().eq(0).find('.material-icons').contains('event').click({ force: true });
        cy.wait(1000);
        cy.get('.v-date-picker-table').filter(':visible').contains('.v-btn__content', '1일').click({ force: true });
        cy.wait(800);
        cy.get('body').type('{esc}');
        cy.wait(500);
      };
      // 검색 한 번에 조회가 2번 나갈 때가 있어, 동작마다 새 별칭을 등록해 그 동작 뒤의 요청만 기다림
      let reqN = 0;
      const listReq = () => { reqN += 1; const a = `B02R_l${reqN}`; cy.intercept('GET', /\/api\/v1\/access-log\?/).as(a); return `@${a}`; };
      const doSearch = () => cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      const mainTable = () => cy.get('table').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.querySelectorAll('thead th').length > 5).first();
      const detailCol = ($tbl) => $tbl.find('thead th').toArray().map(tx).findIndex((h) => /상세 접속기록/.test(h));
      const checkDetailCol = (label) => mainTable().then(($tbl) => {
        const di = detailCol($tbl);
        expect(di, `${label} 「상세 접속기록 정보」 열`).to.be.at.least(0);
        const names = [...new Set($tbl.find('tbody tr').toArray().flatMap((r) => [...(r.children[di] ? r.children[di].querySelectorAll('button, .v-btn') : [])].map(tx)).filter(Boolean))];
        cy.log(`${label} 상세 열 버튼: ${names.join(', ')}`);
        expect(names.length, `${label} 상세 열 버튼`).to.be.greaterThan(0);
        expect(names.filter((n) => /이상행위/.test(n)), `!1479 ${label} 상세 열에 이상행위 버튼 없음`).to.have.length(0);
      });
      // 페이지 이동은 표 아래 v-pagination 의 chevron_right 버튼, 표시는 「25 ▾ 26-50」 칸 (2.9.9.0)
      // [2.9.10.0 !1492] 목록 페이저 통일 : .list-pager-center 의 chevron 버튼 2개 + 「26-50 / N」 (.list-pager-info) → 두 모양 모두 찾음
      const nextPage = () => cy.get('.list-pager-center button, button.v-pagination__navigation').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /chevron_right/.test(tx(e))).last().click({ force: true });
      const pageLabel = (re, label) => cy.get('body').should(($b) => {
        const txt = $b.find('*').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.children.length === 0 && /^\d+\s*-\s*\d+/.test(tx(e))).toArray().map(tx);
        expect(txt.join(' | '), label).to.match(re);
      });

      // ---- 1) 통합 : 상세 열 · 상세 팝업 (!1479) ----
      cy.visit(`${H}/logcatch/record/accessLog/comprehensiveLog`);
      cy.wait(4000);
      closeDlgs();
      // 화면을 열 때 나가는 기본 조회는 빼고, 이후 요청만 기다리도록 화면을 연 뒤 등록
      cy.intercept('GET', /\/api\/v1\/access-log\?/).as('B02R_list');
      pickDay1();
      doSearch();
      cy.wait('@B02R_list', { timeout: 30000 });
      cy.wait(3000);
      checkDetailCol('통합');
      mainTable().then(($tbl) => {
        const di = detailCol($tbl);
        const btn = $tbl.find('tbody tr').toArray().map((r) => r.children[di]).flatMap((c) => (c ? [...c.querySelectorAll('button, .v-btn')] : []))
          .find((b) => vis(b) && /개인정보|HTTP/.test(tx(b)));
        expect(btn, '상세 열 개인정보 · HTTP 버튼').to.exist;
        cy.wrap(btn).click({ force: true });
      });
      cy.get('.v-dialog--active', { timeout: 10000 }).filter(':visible').last().then(($d) => {
        const names = [...new Set($d.find('button, .v-btn').filter((i, e) => vis(e)).toArray().map(tx).filter(Boolean))];
        cy.log(`상세 팝업 버튼: ${names.join(', ')}`);
        expect(names.filter((n) => /이상행위/.test(n)), '!1479 상세 팝업 이동 버튼에 이상행위 없음').to.have.length(0);
      });
      closeDlgs();

      // ---- 2) 통합 : 정렬 방향 유지 (!1491) · 조회 전 페이지 이동 (!1446) ----
      const sortClick = () => cy.get('thead th').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /접속 일시/.test(tx(e))).first().click({ force: true });
      cy.wait(2000);
      const s1 = listReq();
      sortClick();
      cy.wait(s1, { timeout: 30000 }).its('request.url').then((u) => expect(decodeURIComponent(u), '첫 정렬 클릭').to.include('sort=accessDate,asc'));
      cy.wait(2000);
      const s2 = listReq();
      sortClick();
      cy.wait(s2, { timeout: 30000 }).then((x) => {
        expect(decodeURIComponent(x.request.url), '두 번째 정렬 클릭').to.include('sort=accessDate,desc');
        const n = (x.response.body && x.response.body.resultObject || []).length;
        if (n < 25) { cy.log(`ℹ️ 1쪽 ${n}건 — 다음 페이지 확인 생략`); return; }
        const next = nextPage;
        const p2 = listReq();
        next();
        cy.wait(p2, { timeout: 30000 }).its('request.url').then((u) => {
          const d = decodeURIComponent(u);
          expect(d, '!1491 2쪽 요청 정렬 방향 유지').to.include('sort=accessDate,desc');
          expect(d, '!1446 전체 건수 조회 전 2쪽 이동').to.include('page=1&');
        });
        pageLabel(/26\s*-\s*50/, '!1446 2쪽 표시 26-50');
        cy.wait(1500);
        const p3 = listReq();
        next();
        cy.wait(p3, { timeout: 30000 }).its('request.url').then((u) => {
          const d = decodeURIComponent(u);
          expect(d, '!1491 3쪽 요청 정렬 방향 유지').to.include('sort=accessDate,desc');
          expect(d, '3쪽 요청').to.include('page=2&');
        });
      });

      // ---- 3) 통합 : 전체 건수 → 「전체: N」 (!1446) ----
      cy.get('button, .v-btn').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /^전체 건수$/.test(tx(e))).first().click({ force: true });
      // 확인창 「조회에 많은 시간이 소요될 수 있습니다. 진행 하시겠습니까?」 → 확인
      cy.get('.v-dialog--active', { timeout: 10000 }).filter(':visible').last().should('contain.text', '조회에 많은 시간이 소요될 수 있습니다')
        .find('button, .v-btn').filter((i, e) => vis(e) && tx(e) === '확인').first().click({ force: true });
      cy.wait(4000);
      cy.get('body').should(($b) => expect(openDlg($b).length, '전체 건수 확인창 닫힘').to.eq(0));
      cy.get('body').should(($b) => {
        const lbl = $b.find('button, .v-btn').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /^전체/.test(tx(e)) && !/전체 선택/.test(tx(e))).toArray().map(tx);
        expect(lbl.join(' | '), '!1446 전체 건수 버튼 라벨 「전체: N」').to.match(/전체\s*[:：]\s*[\d,]+/);
      });

      // ---- 4) 그룹 : 상세 열 (!1479) ----
      cy.get('.tab-btn').then(($t) => {
        const g = $t.filter((i, e) => tx(e) === '그룹')[0];
        if (!g) { cy.log('ℹ️ 그룹 탭 없음(이력 그룹화 OFF 서버) — 생략'); return; }
        cy.wrap(g).click({ force: true });
        cy.wait(3000);
        pickDay1();
        const g1 = listReq();
        doSearch();
        cy.wait(g1, { timeout: 30000 });
        cy.wait(3000);
        checkDetailCol('그룹');
      });

      // ---- 5) 사용자 추적 : 조회 전 다음 페이지 (!1446) ----
      cy.visit(`${H}/logcatch/record/privacy/privacyAccessLog`);
      cy.wait(4000);
      pickDay1();
      cy.wait(1500);
      cy.intercept('POST', /\/api\/v1\/privacy-access-log/).as('B02R_priv');
      doSearch();
      cy.wait('@B02R_priv', { timeout: 30000 }).then((x) => {
        const n = (x.response.body && x.response.body.resultObject || []).length;
        if (n < 25) { cy.log(`ℹ️ 사용자 추적 1쪽 ${n}건 — 다음 페이지 확인 생략`); return; }
        cy.wait(1500);
        cy.intercept('POST', /\/api\/v1\/privacy-access-log/).as('B02R_priv2');
        nextPage();
        cy.wait('@B02R_priv2', { timeout: 30000 }).its('request.body.offset').should('eq', 25);
        pageLabel(/26\s*-\s*50/, '!1446 사용자 추적 2쪽 표시 26-50');
      });

      // ---- 6) 검출 탭 : 행 · 아이콘 클릭 → 검출 팝업 한 번 (!1477) ----
      cy.visit(`${H}/logcatch/record/accessLog/fileDownloadLog`);
      cy.wait(4000);
      cy.get('.tab-btn').contains('검출').click({ force: true });
      cy.wait(3000);
      doSearch();
      cy.wait(5000);
      // [2.9.10.0 !1661 · Mantis 0039111] 검출 탭은 표 위 날짜 목록으로 하루씩 보여 줌 → 기간이 여러 날이면 첫 날짜가 골라져 있어 오늘 검출이 안 보임 → 오늘을 고름
      if (typeof pickDayToday === 'function') pickDayToday();
      if (typeof toDetectPage === 'function') toDetectPage(); // [12-23] 첫 페이지가 「자동 확정」뿐이면 「검출」 행이 있는 페이지로
      cy.get('body').then(($b) => {
        const rows = $b.find('tbody tr').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.children.length > 3 && /검출/.test(tx(e)));
        if (!rows.length) { cy.writeFile('cypress/probe/B02R_검출_관찰.json', { 시각: new Date().toISOString(), 결과: '오늘 검출 행 없음 — !1477 확인 생략' }); return; }
        const TABS = ['오탐/확정', '키워드', '불용 데이터 - 키워드', '불용 데이터 - 값'];
        const expectOne = (label) => cy.get('body').should(($x) => {
          const d = openDlg($x);
          expect(d.length, `!1477 ${label} — 검출 팝업 1개`).to.eq(1);
          TABS.forEach((tb) => expect(tx(d[0]), `${label} 팝업 「${tb}」 탭`).to.include(tb));
        });
        cy.wrap(rows[0].children[0]).click({ force: true });
        cy.wait(2500);
        expectOne('행(접속 일시 칸) 클릭');
        closeDlgs();
        cy.get('tbody tr').filter((i, e) => vis(e) && !e.closest('.v-dialog') && e.children.length > 3 && /검출/.test(tx(e))).first()
          .find('.c-data-grid-icons-icon-big-siz, i.v-icon.g').filter(':visible').first().click({ force: true });
        cy.wait(2500);
        expectOne('개인정보 유형 아이콘 클릭');
        closeDlgs();
      });
      cy.log('✅ [2.9.9.0] 이력 릴리즈노트(!1479 · !1491 · !1446 · !1477) 확인 완료');
    }

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 이력 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
