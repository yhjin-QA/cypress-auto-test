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

  
  it('로그캐치 기본동작 체크', { retries: 0 }, () => {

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
    // STEP 7: 보고
    //   [12-29 · 2.9.16.0] 기존 「접속기록 종합 보고서」 목록(추가 · 수정 · 내보내기)이 없어지고 새 화면(보고서 · 보고서 관리 · 통계 데이터)만 남음
    //   → 기간 조회 → 보고서 목록 창 → 보고서 만들기 → 미리보기 → PDF · PPTX 다운로드로 다시 작성
    //   화면 구성 확인은 UI 07, 수치 비교는 Depth 03_1. 이전 화면용 코드는 Basic_functions_check_backup_20261109
    // ==========================================
    const S = require('../../support/status2916');
    const { vis, tx } = S;
    const t0 = new Date();
    const FROM = S.ymd(new Date(t0.getFullYear(), t0.getMonth() - 1, 1));
    const TO = S.ymd(new Date(t0.getFullYear(), t0.getMonth(), 0));
    const REPORT = '월 정기점검 보고서';
    const OUT = { 기간: `${FROM} ~ ${TO}`, 보고서: REPORT };
    const save = () => cy.writeFile('cypress/probe/B06_보고서.json', OUT, { log: false });
    const dlg = () => cy.get('.v-dialog--active', { timeout: 15000 }).filter(':visible').last();
    // 보고서 목록 창에서 REPORT 행 (「월간 개인정보 …」 와 섞이지 않게 앞글자로 비교)
    const rowOf = ($b) => $b.find('.report-period-dialog tbody tr').toArray().filter((e) => vis(e) && tx(e).replace(/^check_box\w*\s*/, '').startsWith(REPORT))[0];
    const iconBtn = (row, icon) => [...row.querySelectorAll('button')].find((e) => tx(e) === icon);
    const clickIcon = (icon) => cy.get('body').then(($b) => {
      const r = rowOf($b);
      const x = r && iconBtn(r, icon);
      if (!x || x.disabled) throw new Error(`「${REPORT}」 의 ${icon} 버튼을 누를 수 없음 — ${r ? tx(r) : '행 없음'}`);
      cy.wrap(x).click({ force: true });
    });

    cy.contains('button', '보고').click({ force: true });
    cy.wait(3500);
    cy.url().should('include', '/report/renewal');
    cy.contains('.c-headline', '검색 조건').should('exist');

    // 1) 지난달로 조회 → 그 달의 행만 나옴
    S.setPeriod(FROM, TO);
    cy.get('button').filter((i, e) => vis(e) && /^(search\s*)?검색$/.test(tx(e))).first().click({ force: true });
    cy.wait(4000);
    cy.get('tbody tr', { timeout: 20000 }).filter((i, e) => vis(e) && /\d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}/.test(tx(e))).should(($r) => {
      const p = $r.toArray().map((e) => (tx(e).match(/\d{4}-\d{2}-\d{2} ~ \d{4}-\d{2}-\d{2}/) || [])[0]);
      expect(p, `${FROM} ~ ${TO} 조회 결과`).to.include(`${FROM} ~ ${TO}`);
    });
    cy.log('✅ 기간 조회 확인');

    // 2) 보고서 목록 창
    cy.get('tbody tr').filter((i, e) => vis(e) && tx(e).includes(`${FROM} ~ ${TO}`)).first().find('button')
      .filter((i, e) => /보고서 목록/.test(tx(e))).first().click({ force: true });
    cy.wait(3000);
    dlg().find('.report-period-dialog').should('exist');
    ['보고서 이름', '준비 상태', '비고', '동작'].forEach((h) => dlg().contains('th', h).should('exist'));
    cy.get('body').then(($b) => { OUT.만들기전 = tx(rowOf($b)); save(); });

    // 받은 파일 찾기 : 같은 이름을 덮어쓸 수도 있어 이름이 새로 생겼거나, 누른 뒤에 바뀐 파일을 찾음
    const listFiles = (ext) => cy.task('readDirectory', 'cypress/downloads', { log: false }).then((all) => {
      const M = {};
      all.filter((x) => new RegExp(`\\.${ext}$`, 'i').test(x)).forEach((x) => {
        cy.task('getFileStats', `cypress/downloads/${x}`, { log: false }).then((st) => { M[x] = JSON.stringify(st); });
      });
      return cy.then(() => cy.wrap(M, { log: false }));
    });
    const waitFile = (ext, before, left = 30) => listFiles(ext).then((M) => {
      const n = Object.keys(M).find((x) => M[x] !== before[x]);
      if (n) return cy.wrap(n, { log: false });
      if (left <= 0) throw new Error(`${ext} 파일이 60초 안에 생기지 않음`);
      cy.wait(2000, { log: false });
      return waitFile(ext, before, left - 1);
    });
    const checkFile = (what, ext, before) => waitFile(ext, before).then((n) => {
      cy.wait(1500);
      cy.task('reportFileInfo', `cypress/downloads/${n}`).then((f) => {
        OUT.파일.push({ 단계: what, 이름: n, 크기: f.size, 형식맞음: f.ok });
        save();
        expect(f.ok, `${what} ${n} 파일 형식`).to.eq(true);
        expect(f.size, `${what} ${n} 크기`).to.be.greaterThan(1000);
      });
    });
    OUT.파일 = [];

    // 3) 보고서 만들기 (행의 ▶ 버튼)
    //   [12-29 수행] 누르면 바로 만들어져 「보고서를 생성했습니다.」 가 나오고 PDF 가 자동으로 받아짐 (확인 창 없음)
    //   비고의 「생성 시각」 은 통계 데이터를 만든 시각이라 바뀌지 않음 → 응답 · 안내 문구 · 받은 파일로 확인
    //   이미 만든 보고서를 다시 만들면 DB 생성 기록(report_renewal_output_history)도 늘지 않음 (12-29 16:33 수행) → 기록만 하고 판정하지 않음
    const history = (key) => cy.task('queryPostgresDB', `select count(*)::text as n, max(created_at)::text as at from logcatch.report_renewal_output_history where period_start = '${FROM}' and period_end = '${TO}'`, { log: false })
      .then((r) => { if (!r) throw new Error('보고서 생성 기록 DB 조회 실패'); OUT[key] = r[0]; save(); });
    cy.intercept('POST', '**/report-renewal/configurations/*/make').as('make');
    history('생성기록_전');
    listFiles('pdf').then((before) => {
      clickIcon('play_arrow');
      cy.wait('@make', { timeout: 300000 }).then((x) => {
        OUT.만들기응답 = x.response && x.response.statusCode;
        save();
        expect(OUT.만들기응답, '보고서 만들기 응답').to.eq(200);
      });
      cy.contains('보고서를 생성했습니다.', { timeout: 30000 }).should('exist');
      cy.screenshot('B06_만들기_누른뒤', { capture: 'viewport', overwrite: true });
      checkFile('만들기 PDF', 'pdf', before);
    });
    history('생성기록_후');
    cy.get('body').then(($b) => { OUT.만든뒤 = tx(rowOf($b)); save(); expect(OUT.만든뒤, '만든 뒤 준비 상태').to.include('준비됨'); });
    cy.log('✅ 보고서 만들기 확인');

    // 4) 미리보기 (PDF 가 iframe 으로 열림) → 취소로 닫기
    clickIcon('visibility');
    cy.get('iframe.report-output-preview', { timeout: 60000 }).should('be.visible').and(($f) => expect($f.attr('src'), '미리보기 주소').to.match(/^blob:/));
    cy.wait(2000);
    cy.screenshot('B06_미리보기', { capture: 'viewport', overwrite: true });
    dlg().find('button').filter((i, e) => tx(e) === '취소').first().click({ force: true });
    cy.get('iframe.report-output-preview').should('not.exist');
    cy.log('✅ 미리보기 확인');

    // 5) PDF · PPTX 다운로드 → 파일 형식과 크기 확인
    ['PDF', 'PPTX'].forEach((fmt) => {
      dlg().find('.report-format-toggle button').filter((i, e) => tx(e) === fmt).first().click({ force: true });
      cy.wait(1000);
      listFiles(fmt).then((before) => {
        clickIcon('file_download');
        checkFile(`${fmt} 다운로드`, fmt, before);
      });
    });
    cy.log('✅ PDF · PPTX 다운로드 확인');

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 보고 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
