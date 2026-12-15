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
      'operate.task.packageManagement',
      'e is not defined',
      'Script error'
    ];

    // 위 목록 중 하나라도 포함되면 에러를 무시함
    if (ignoredErrors.some(e => err.message.includes(e))) {
      return false;
    }
  });

  
  // [12-08] 다국어 단독 단계(--env LANG_ONLY=1)에서는 기본 확인을 건너뜀 (병렬 단계에서 이미 수행)
  (Cypress.env('LANG_ONLY') ? it.skip : it)('DEV_Release 로그캐치 UI기본체크', () => {

    // ==========================================
    // STEP 1: 로그인
    // ==========================================
    // 1. 사이트 방문
    cy.visit('https://10.10.54.71:18443/logcatch/login');
    cy.wait(4000); // 로딩 대기
    cy.adminPwSetup('Manager1!'); // [12-15 · 2.9.12.0] 설치 직후 첫 접속 「관리자 암호 설정」 화면이면 먼저 설정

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
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 모든 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] !1594-7 · Mantis 39116 : 로그인 전 · 후 상단 헤더 언어 선택, 「내 정보」 언어 항목 제거
  //   로그인 화면 지구본에서 English → 로그인 화면 글자 영어 → 영어 화면 그대로 로그인 → 로그인 뒤에도 영어 · 새로 고침 뒤에도 영어
  //   → 헤더 지구본에서 한국어 → 새로 고침 뒤에도 한국어 → 「내 정보」 창에 언어 항목 없음
  //   관리자 계정 언어 설정이 바뀌는 확인이라 끝(after)에서 실패해도 꼭 한국어로 되돌림
  //   대상 : .71 (--env TARGET_HOST=10.10.54.71) · 기록 cypress/probe/G01_언어.json
  // ==========================================
  // [12-08] GitHub 은 5개 컨테이너 병렬(cy2 --parallel) · 같은 admin 계정 → 언어를 바꾸는 동안 다른 스펙이 일본어 화면을 받아 실패(15번 flaky 원인)
  //   → 병렬 실행(--env PARALLEL=1)에서는 건너뛰고, 병렬이 끝난 뒤 단독 단계(--env LANG_ONLY=1)에서 다국어만 한 번 실행 (윤호 결정)
  //   로컬에서 스펙 하나만 돌리면 기본 확인 + 다국어 모두 실행
  (Cypress.env('PARALLEL') ? describe.skip : describe)('[2.9.10.0] 다국어 — 헤더 언어 선택 (!1594-7)', () => {
    // ---- 다국어 공통 (헤더 지구본 언어 선택) ----
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const hasKo = (s) => /[가-힣]/.test(s || '');
    const LANG = {
      en: /^(English|영어|英語|Tiếng Anh)$/i,
      ko: /^(Korean|한국어|韓国語|Tiếng Hàn)$/i,
      ja: /^(Japanese|日本語|일본어|Tiếng Nhật)$/i,
      vi: /^(Vietnamese|Tiếng Việt|베트남어|ベトナム語)$/i
    };
    // 지구본(language) 아이콘 : 화면 오른쪽 위 (로그인 화면은 위 140px 안)
    const langHolder = ($b, win) => {
      const el = $b.find('i, .v-icon, .material-icons').filter((i, e) => {
        if (!vis(e) || tx(e) !== 'language' || e.closest('.v-dialog, .v-menu__content')) return false;
        const r = e.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= 140 && r.left >= win.innerWidth * 0.5;
      })[0];
      return el ? (el.closest('button, a, [role="button"], .v-btn') || el) : null;
    };
    const sideText = () => cy.get('body').then(($b) => cy.wrap($b.find('button.side-menu').filter((i, e) => vis(e)).toArray().map(tx).join(' | '), { log: false }));
    // 언어 고르기 : 지구본 → 목록에서 re 에 맞는 항목 (목록 · 고른 항목을 R[key] 에 기록)
    const pickLang = (R, note, key, re) => {
      cy.window().then((win) => cy.get('body').then(($b) => {
        const h = langHolder($b, win);
        R[key] = { 지구본: !!h, 단추제목: h ? (h.getAttribute('title') || h.getAttribute('aria-label') || '') : '' };
        note();
        expect(!!h, `[${key}] 화면 오른쪽 위 언어(지구본) 단추`).to.eq(true);
        cy.wrap(h).click({ force: true });
        cy.wait(1200);
        cy.get('body').then(($b2) => {
          // 목록 항목 : 화면 오른쪽 위에 보이는 펼침 목록의 항목 (현재 언어 앞 「check」 아이콘 글자는 뺌)
          //   (1차 : 펼침 목록이 처음부터 DOM 에 있어 「새로 생긴 목록」 조건에 걸려 항목 0개로 읽힘)
          const clean = (e) => tx(e).replace(/^check\s*/, '').trim();
          const items = $b2.find('.v-menu__content').filter((i, e) => vis(e))
            .find('.v-list__tile, [role="menuitem"], [role="option"]').filter((i, e) => vis(e) && clean(e)).toArray();
          R[key].목록 = [...new Set(items.map(clean))];
          const it = items.filter((e) => re.test(clean(e))).pop();
          R[key].고른것 = it ? clean(it) : '(없음)';
          note();
          expect(!!it, `[${key}] 언어 목록에 항목 있음 (목록: ${R[key].목록.join(', ')})`).to.eq(true);
          cy.wrap(it).click({ force: true });
        });
      }));
      cy.wait(3500);
    };
    // 한국어로 되돌리기 (이미 한국어면 넘어감) — 실패 · 중단 뒤 복구용
    // [12-08] 이 폴더는 .71 전용 — GitHub 실행에서 baseUrl 이 기본값(.21)으로 잡혀 .21 관리자 계정 언어를 건드릴 뻔함 → .71 고정
    //   비밀번호(cypress.env.json LC_PW)가 없으면 로그인 · 언어 변경 · 복구 모두 건너뜀 (실패 대신 pending)
    const LC71 = 'https://10.10.54.71:18443';
    const HAS_PW = () => !!Cypress.env('LC_PW');
    before(function () {
      Cypress.config('baseUrl', LC71);
      if (!HAS_PW()) { cy.log('⏭ cypress.env.json 의 LC_PW 없음 → 다국어 확인 건너뜀'); this.skip(); }
    });
    const restoreKo = (R, note) => {
      if (!HAS_PW()) return;
      Cypress.config('baseUrl', LC71);
      A.ignoreErrors();
      A.loginAdmin();
      sideText().then((s) => {
        R.복구_전 = s; note();
        if (hasKo(s)) return;
        pickLang(R, note, '복구_한국어', LANG.ko);
        cy.reload(); cy.wait(5000);
        sideText().then((s2) => { R.복구_후 = s2; note(); expect(hasKo(s2), '복구 : 한국어로 되돌림').to.eq(true); });
      });
    };

    const R = { 시각: new Date().toISOString() };
    const note = () => cy.writeFile('cypress/probe/G01_언어.json', R, { log: false });
    const loginSnap = (key) => cy.get('body').then(($b) => {
      R[key] = {
        입력칸: $b.find('input').filter((i, e) => vis(e)).toArray().map((e) => e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.type),
        단추: $b.find('button, .v-btn').filter((i, e) => vis(e) && tx(e)).toArray().map(tx).slice(0, 15)
      };
      note();
    });

    after(() => { restoreKo(R, note); });

    it('[2.9.10.0] 로그인 전 · 후 헤더 언어 선택 (!1594-7)', { retries: 0 }, () => {
      A.ignoreErrors();
      R.대상 = Cypress.config('baseUrl'); note();
      cy.clearCookies(); cy.clearLocalStorage();
      cy.visit('/logcatch/login');
      cy.wait(4000);
      cy.get('body').then(($b) => { if (!$b.find('input[type="password"]').length) { cy.reload(); cy.wait(4000); } });
      loginSnap('로그인화면_처음');
      pickLang(R, note, '로그인전_영어', LANG.en);
      loginSnap('로그인화면_영어');

      // 영어 화면 그대로 로그인 (칸 이름이 바뀌므로 비밀번호 칸 · 그 앞 칸으로 찾음)
      cy.get('input[type="password"]').filter(':visible').first().then(($pw) => {
        const $id = Cypress.$('input').filter((i, e) => vis(e) && e.type !== 'password' && e.type !== 'checkbox' && e.type !== 'hidden').first();
        cy.wrap($id).clear({ force: true }).type(Cypress.env('LC_USER') || 'admin', { force: true });
        cy.wrap($pw).clear({ force: true }).type(Cypress.env('LC_PW'), { force: true, log: false });
        cy.wrap($pw).type('{enter}', { force: true });
      });
      cy.wait(3000);
      // 「이미 접속 중」 안내 (언어와 관계없이 창의 마지막 단추)
      cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
        // [2.9.11.0 !1688] 「이미 접속 중」 창에 [취소] 가 생김 → 마지막 단추가 아니라 확인 단추를 누름
        if (d.length) {
          R.로그인안내 = tx(d[0]).slice(0, 120); note();
          const bs = d.find('.v-btn').filter((i, e) => vis(e)).toArray();
          const ok = bs.find((e) => /^(확인|OK|Ok|Confirm|確認|Xác nhận|Đồng ý)$/i.test(tx(e))) || bs[0];
          cy.wrap(ok).click({ force: true }); cy.wait(1500);
        }
      });
      cy.url({ timeout: 20000 }).should('not.include', '/login');
      cy.wait(4000);
      sideText().then((s) => { R.로그인후_사이드메뉴 = s; note(); });
      cy.reload(); cy.wait(6000);
      sideText().then((s) => { R.새로고침후_사이드메뉴 = s; note(); });

      // 헤더에서 한국어
      pickLang(R, note, '헤더_한국어', LANG.ko);
      sideText().then((s) => { R.헤더변경후_사이드메뉴 = s; note(); });
      cy.reload(); cy.wait(6000);
      sideText().then((s) => { R.한국어_새로고침후_사이드메뉴 = s; note(); });

      // 내 정보 : 사용자 아이콘(g-IManager) 또는 「○○ 님」 → 첫 항목
      cy.window().then((win) => cy.get('body').then(($b) => {
        const top = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= 80 && r.left >= win.innerWidth * 0.55; };
        const el = $b.find('[class*="g-IManager"]').filter((i, e) => vis(e) && top(e))[0]
          || $b.find('span, div, a, button').filter((i, e) => vis(e) && top(e) && e.children.length === 0 && /님$/.test(tx(e)))[0];
        R.사용자메뉴단추 = !!el; note();
        expect(!!el, '헤더 사용자 메뉴').to.eq(true);
        cy.wrap(el.closest('button, a, [role="button"], .v-btn') || el).click({ force: true });
      }));
      cy.wait(1200);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').then(($o) => {
        R.사용자메뉴 = $o.toArray().map(tx); note();
        const my = $o.toArray().find((e) => tx(e) === '내 정보');
        expect(!!my, '사용자 메뉴 「내 정보」').to.eq(true);
        cy.wrap(my).click({ force: true });
      });
      cy.wait(2500);
      cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
        const root = d.length ? d : $b;
        R.내정보_항목 = root.find('.v-label, label').filter((i, e) => vis(e)).toArray().map(tx)
          .concat(root.find('input').filter((i, e) => vis(e)).toArray().map((e) => e.getAttribute('aria-label') || '').filter(Boolean));
        R.내정보_글 = tx(root[0]).slice(0, 600);
        note();
        const c = root.find('button, .v-btn').filter((i, e) => vis(e) && /^(취소|닫기)$/.test(tx(e)))[0];
        if (c) cy.wrap(c).click({ force: true }); else cy.get('body').type('{esc}');
      });
      cy.wait(1000);

      // ---------- 판정 ----------
      cy.then(() => {
        note();
        expect(R.로그인전_영어.목록.length, '[!1594-7] 로그인 화면 언어 목록 4개').to.be.at.least(4);
        expect(R.로그인화면_처음.단추.join(' '), '로그인 화면 처음 : 한국어').to.match(/로그인/);
        expect(hasKo(R.로그인화면_영어.단추.join(' ') + R.로그인화면_영어.입력칸.join(' ')), '[!1594-7] 로그인 전 English 선택 → 로그인 화면 글자 영어 (한글 없음)').to.eq(false);
        expect(hasKo(R.로그인후_사이드메뉴), '[!1594-7] 로그인 전 선택한 영어가 로그인 뒤에도 유지').to.eq(false);
        expect(hasKo(R.새로고침후_사이드메뉴), '[!1594-7] 새로 고침 뒤에도 영어').to.eq(false);
        expect(hasKo(R.헤더변경후_사이드메뉴), '[!1594-7] 헤더에서 한국어 선택 → 바로 한국어').to.eq(true);
        expect(hasKo(R.한국어_새로고침후_사이드메뉴), '[!1594-7] 새로 고침 뒤에도 한국어').to.eq(true);
        expect(R.내정보_항목.filter((s) => /^(언어|Language)$/.test(s)), '[!1594-7] 「내 정보」 창에 언어 항목 없음').to.deep.eq([]);
      });
    });
  });
});  

//코드마지막


 })()
;
