// ==========================================================
// [12-15 · 2.9.12.0] .71 신규 설치 직후 「관리자 암호 설정」 화면을 병렬 실행 전에 한 번만 처리
//   GitHub 워크플로(DEV_RELEASE_GitLab)의 admin-pw-setup 단계가 이 스펙만 혼자 먼저 실행 → 그다음 cypress-run(5개 병렬)
//   병렬 실행(PARALLEL=1)에 섞여 돌 때는 건너뜀 (화면 처리는 각 스펙의 cy.adminPwSetup 이 보조로 맡음)
//   암호 설정 화면이 없으면(업데이트 설치 · 이미 설정됨) 로그인만 확인하고 끝
//   기록 : cypress/probe/UI_관리자암호설정.json (설정했을 때만) · cypress/probe/UI00_로그인확인.json
// ==========================================================
describe('로그캐치 사이트 테스트', () => {
  (Cypress.env('PARALLEL') ? it.skip : it)('[2.9.12.0] 신규 설치 관리자 암호 설정 → admin 로그인 확인', () => {
    const HOST = Cypress.env('HOST') || '10.10.54.71';
    cy.visit(`https://${HOST}:18443/logcatch/login`);
    cy.wait(4000);

    // 흰 화면이면 새로 고침 (암호 설정 화면에도 「사용자 계정」 칸이 있음)
    cy.get('body').then(($b) => {
      if ($b.find('input[aria-label="사용자 계정"]').length === 0) { cy.reload(); cy.wait(3000); }
    });

    let setupShown = false;
    cy.get('body').then(($b) => { setupShown = /관리자\s*암호\s*설정/.test($b.text()); });
    cy.adminPwSetup('Manager1!');

    // 바로 보이는 로그인 화면에서 로그인
    cy.get('input[aria-label="사용자 계정"]').should('exist').clear({ force: true }).type('admin', { force: true });
    cy.get('input[aria-label="패스워드"]').should('exist').clear({ force: true }).type('Manager1!', { force: true, log: false });
    cy.get('input[aria-label="패스워드"]').type('{enter}', { force: true });
    cy.wait(2000);
    cy.get('body').then(($b) => {
      if ($b.find('.v-card__title:contains("이미 접속 중인 계정입니다."):visible').length > 0) {
        cy.contains('.v-card__title', '이미 접속 중인 계정입니다.').closest('.v-card').contains('확인').click({ force: true });
        cy.wait(1000);
      }
    });
    cy.url({ timeout: 20000 }).should('not.include', '/login');
    cy.then(() => {
      cy.writeFile('cypress/probe/UI00_로그인확인.json', { 시각: new Date().toISOString(), 서버: HOST, 암호설정화면: setupShown, 로그인: '성공' }, { log: false });
      cy.writeFile('cypress/probe/UI00_login_check.json', { time: new Date().toISOString(), host: HOST, setupScreen: setupShown, login: 'ok' }, { log: false });
      cy.log(setupShown ? '✅ 관리자 암호 설정 후 admin 로그인 성공' : '✅ 암호 설정 화면 없음 — admin 로그인 성공');
    });
  });
});
