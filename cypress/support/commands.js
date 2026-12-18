// ***********************************************
// This example commands.js shows you how to
// create various custom commands and overwrite
// existing commands.
//
// For more comprehensive examples of custom
// commands please read more here:
// https://on.cypress.io/custom-commands
// ***********************************************
//
//
// -- This is a parent command --
// Cypress.Commands.add('login', (email, password) => { ... })
//
//
// -- This is a child command --
// Cypress.Commands.add('drag', { prevSubject: 'element'}, (subject, options) => { ... })
//
//
// -- This is a dual command --
// Cypress.Commands.add('dismiss', { prevSubject: 'optional'}, (subject, options) => { ... })
//
//
// -- This will overwrite an existing command --
// Cypress.Commands.overwrite('visit', (originalFn, url, options) => { ... })

// ==========================================================
// 무적의 로그캐치 공통 로그인 커맨드 (도메인 전환 방어 + 강제 로그아웃 포함)
// ==========================================================
Cypress.Commands.add('login', (userId, password) => {
    cy.log(`🔑 [${userId}] 계정으로 로그인 진행`);

    cy.visit('/logcatch/login');
    cy.wait(3000);

    // 2. 새로고침 방어 및 세션 처리 통합 로직
    cy.get('body').then(($body) => {
        // [케이스 A] 입력창이 아예 안 보임 (흰 화면 혹은 렌더링 실패)
        if ($body.find('input[aria-label="사용자 계정"]').length === 0) {
            
            // [케이스 B] 이전 세션이 살아있는 경우 (로그아웃 버튼 존재)
            if ($body.text().includes('로그아웃') || $body.text().includes('님')) {
                cy.log('⚠️ 이전 세션 감지, 로그아웃 처리');
                cy.contains('span', '님').should('be.visible').click({ force: true });
                cy.contains('.v-list__tile__title', '로그아웃').should('be.visible').click({ force: true });
                cy.wait(2000);
            } 
            // [케이스 C] 그냥 렌더링 실패인 경우
            else {
                cy.log('🔴 화면 렌더링 실패 감지! 새로고침 후 대기.');
                cy.reload();
                cy.wait(5000); // 새로고침 후 안정화 대기
            }
        } else {
            cy.log('🟢 로그인 화면이 정상적으로 로드되었습니다.');
        }
    });

    cy.clearCookies();
    cy.clearLocalStorage();

    // 4. 입력 및 로그인 시도
    cy.get('input[aria-label="사용자 계정"]').should('exist').clear({ force: true }).type(userId, { force: true });
    cy.get('input[aria-label="패스워드"]').should('exist').clear({ force: true }).type(password, { force: true });
    cy.contains('button', '로그인').click({ force: true }); // 엔터보다 클릭이 확실할 때가 많습니다.

    // 5. 중복 로그인 및 경고창 방어 로직 (수정된 부분)
    cy.wait(2000);
    cy.get('body').then(($body) => {
        // 상황 1: 일반 모달(이미 접속 중)
        if ($body.find('.v-card__title:contains("이미 접속 중인 계정입니다."):visible').length > 0) {
            cy.log('⚠️ 모달 알림창 발견! 확인 클릭');
            cy.contains('.v-card', '확인').find('button').click({ force: true });
            cy.wait(1000);
        }
        
        // 상황 2: 에러 경고창 (동일 계정 다른 곳 접속) - 이미지 속 상황
        if ($body.find('.v-alert.error:contains("동일 계정으로 다른 곳에서 접속되었습니다."):visible').length > 0) {
            cy.log('⚠️ 동일 계정 접속 경고 감지! 다시 아이디/비번 입력 시도');
            
            // 경고창 닫기 (X 버튼 클릭)
            cy.get('.v-alert.error').find('.v-alert__dismissible').click({ force: true });
            cy.wait(500);

            // 다시 입력 (이미 입력되어 있다면 지우고 재입력)
            cy.get('input[aria-label="사용자 계정"]').clear({ force: true }).type(userId, { force: true });
            cy.get('input[aria-label="패스워드"]').clear({ force: true }).type(password, { force: true });
            cy.contains('button', '로그인').click({ force: true });
            cy.wait(2000);
        }
    });

    // 6. 로그인 성공 검증
    cy.url({ timeout: 10000 }).should('not.include', '/login');
    cy.wait(3000);
    cy.log(`✅ [${userId}] 로그인 완벽 성공!`);
});

// ==========================================================
// 2. 관리자페이지 설정 - 관리자 - 계정관리 - 페이지네이션 노출 개수 변경 커맨드 (새로 추가할 코드)
// ==========================================================
Cypress.Commands.add('changePageRow', (targetCount = '10') => {
    cy.log(`📄 페이지네이션 노출 개수를 [${targetCount}]개로 변경 시도`);
    cy.wait(500); 

    cy.get('body').then(($body) => {
        const currentVal = $body.find('.v-select__selection').last().text().trim();

        if (currentVal !== targetCount.toString()) {
            cy.log(`🔄 현재 ${currentVal}개 노출. ${targetCount}개로 변경합니다.`);
            
            cy.wrap($body).find('.v-select__selection').last().click({ force: true });
            cy.wait(500); 

            cy.get('.v-menu__content')
              .filter(':visible')
              .last()
              .contains('.v-list__tile__title', targetCount.toString()) 
              .closest('a, div.v-list__tile')
              .click({ force: true });

            cy.wait(1500); 
            cy.log(`✅ ${targetCount}개 노출로 변경 완료!`);
        } else {
            cy.log(`✅ 이미 ${targetCount}개 노출 상태입니다. 패스합니다.`);
        }
    });
});

// ==========================================================
// 3. WAS 접속 실패시 재시도 3회 
// ==========================================================
Cypress.Commands.add('visitWithRetry', (url, options = {}, retries = 3) => {
  const attempt = (remaining) => {
    let failed = false;

    const onFail = (err) => {
      if (
        (err.message.includes('ESOCKETTIMEDOUT') || err.message.includes('failed')) &&
        remaining > 0
      ) {
        failed = true;
        Cypress.off('fail', onFail);
        cy.log(`⚠️ 접속 실패. 3초 후 재시도... (남은 횟수: ${remaining - 1})`);
        cy.wait(3000).then(() => attempt(remaining - 1));
        return false; // 에러 삼키기
      }
    };

    Cypress.on('fail', onFail);

    cy.visit(url, { ...options, timeout: 60000, failOnStatusCode: false }).then(() => {
      if (!failed) {
        Cypress.off('fail', onFail);
        cy.log('✅ 페이지 접속 성공');
      }
    });
  };

  attempt(retries);
});


// ==========================================================
// 검증결과가 없으면 패스 
// ==========================================================

Cypress.Commands.add('verifyRowIfExists', (keyword, verifyFn) => {
  cy.get('body').then(($body) => {
    const $row = $body.find('tbody tr:visible').filter((i, tr) =>
      Cypress.$(tr).text().includes(keyword)
    );
    if ($row.length === 0) {
      cy.log(`⚪ [${keyword}] 검색 결과 없음 → 검증 생략`);
      return;
    }
    cy.log(`✅ [${keyword}] 검색 결과 발견 → 검증 수행`);
    cy.wrap($row.first()).within(verifyFn);
  });
});
// ==========================================================
// [12-15 · 2.9.12.0] 설치 직후 첫 접속 시 「관리자 암호 설정」 화면 (admin 고정 · 신규 패스워드 / 확인 · 저장)
//   → 이 화면이 보이면 자동화 계정 암호로 설정한 뒤 로그인 화면을 다시 엶. 화면이 없으면 아무것도 안 함
//   암호 규칙 : 9~16자 · 첫 글자 문자 · 소문자 · 숫자 · 특수문자 모두 포함
//   병렬 실행에서 다른 스펙이 먼저 설정했으면 저장이 실패해도 그냥 다시 로그인 화면으로 감
//   기록 : cypress/probe/UI_관리자암호설정.json (암호는 남기지 않음)
// ==========================================================
Cypress.Commands.add('adminPwSetup', (pw) => {
  const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
  cy.get('body', { timeout: 20000, log: false }).then(($b) => {
    if (!/관리자\s*암호\s*설정/.test($b.text())) { cy.log('✅ 관리자 암호 설정 화면 없음 → 기존 로그인 진행'); return; }
    cy.log('🔑 [2.9.12.0] 「관리자 암호 설정」 화면 → 자동화 계정 암호로 설정');
    const R = { 시각: new Date().toISOString(), 화면: tx($b.find('.v-card, form').filter((i, e) => vis(e) && /관리자\s*암호\s*설정/.test(tx(e)))[0]).slice(0, 300) };
    let ins = $b.find('input[aria-label="신규 패스워드"], input[aria-label="신규 패스워드 확인"]').filter((i, e) => vis(e));
    if (ins.length < 2) ins = $b.find('input[type="password"]').filter((i, e) => vis(e));
    R.입력칸 = ins.length;
    if (ins.length < 2) {
      R.결과 = '신규 패스워드 입력칸을 못 찾음';
      cy.writeFile('cypress/probe/UI_관리자암호설정.json', R, { log: false });
      throw new Error('[2.9.12.0] 관리자 암호 설정 화면에서 신규 패스워드 입력칸 2개를 찾지 못함');
    }
    cy.wrap(ins.eq(0)).clear({ force: true }).type(pw, { force: true, log: false });
    cy.wrap(ins.eq(1)).clear({ force: true }).type(pw, { force: true, log: false });
    cy.contains('button', /^\s*저장\s*$/).click({ force: true });
    cy.wait(3000);
    cy.get('body', { log: false }).then(($c) => {
      R.저장후_안내 = tx($c.find('.v-snack__content, .v-alert, .v-dialog--active').filter((i, e) => vis(e))[0]).slice(0, 200);
      R.저장후_암호설정화면남음 = /관리자\s*암호\s*설정/.test($c.text());
      R.결과 = '저장 시도';
      // [12-15] 저장하면 바로 로그인 화면이 나옴 → 새로 고치지 않고 그 화면에서 이어서 로그인
      //   로그인 입력칸이 안 보이거나 암호 설정 화면이 남아 있을 때만 새로 고침
      const loginReady = $c.find('input[aria-label="패스워드"]').filter((i, e) => vis(e)).length > 0 && !R.저장후_암호설정화면남음;
      R.이어서로그인 = loginReady ? '저장 후 바로 보인 로그인 화면' : '새로 고침 후 로그인 화면';
      cy.writeFile('cypress/probe/UI_관리자암호설정.json', R, { log: false });
      // [12-15] GitHub 러너(PowerShell 5.1)는 한글 파일명을 못 찾으므로 영문 이름 · 영문 키로도 남김
      cy.writeFile('cypress/probe/UI_admin_pw_setup.json', { time: R.시각, setupScreen: true, saved: true, stillOnSetup: !!R.저장후_암호설정화면남음, continuedOnSameScreen: loginReady, notice: R.저장후_안내 || '' }, { log: false });
      if (!loginReady) { cy.reload(); cy.wait(3000); }
    });
    cy.get('input[aria-label="패스워드"]', { timeout: 15000 }).should('be.visible');
    // [12-15] 저장 후 같은 자리에 빈 로그인 화면이 나옴 (윤호 수동 확인 : 아이디 · 비밀번호 다시 입력)
    //   → 혹시 남은 값이 있어도 스펙의 로그인 코드가 그대로 입력할 수 있게 두 칸을 비워 둠 (빈 칸이면 영향 없음)
    cy.get('input[aria-label="사용자 계정"]').filter(':visible').first().clear({ force: true });
    cy.get('input[aria-label="패스워드"]').filter(':visible').first().clear({ force: true });
  });
});

// ==========================================================
// [2026-12-18] 달력 연도 맞추기 — 월 선택 모드(제목 클릭 뒤)에서 표시 연도가 year 가 될 때까지 이전/다음 해로 이동
//   스크립트들이 「2026년 2월 1일」 처럼 월만 골라 시작일을 정함 → 해가 바뀌면 올해(2027) 2월이 선택돼 시작일 > 종료일
//   사용 : 제목(.v-date-picker-header__value button) 클릭 바로 다음에 cy.pickerYear(2026)
// ==========================================================
//   확인용 : --env PICKER_YEAR_TEST=1 이면 먼저 지난해로 갔다가 돌아옴 (12월에도 연도 이동 동작을 확인)
Cypress.Commands.add('pickerYear', (year, left = 5, tested = false) => {
  if (Cypress.env('PICKER_YEAR_TEST') && !tested) { cy.pickerYear(year - 1, 5, true); cy.pickerYear(year, 5, true); return; }
  cy.get('.menuable__content__active .v-date-picker-header', { log: false }).filter(':visible').first().then(($h) => {
    const shown = Number(($h.find('.v-date-picker-header__value').text().match(/\d{4}/) || [])[0]);
    if (shown === year) return;
    if (!shown || left <= 0) throw new Error(`달력 연도 이동 실패 — 표시 ${shown || '(읽지 못함)'} / 목표 ${year}`);
    cy.log(`📅 달력 연도 ${shown} → ${year}`);
    const icon = shown > year ? 'chevron_left' : 'chevron_right';
    cy.wrap($h.find('i.material-icons').filter((i, e) => e.textContent.trim() === icon).first().closest('button')).click({ force: true });
    cy.wait(500);
    cy.pickerYear(year, left - 1, true);
  });
});
