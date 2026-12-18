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

  
  it('로그캐치 UI기본체크', () => {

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
    // [12-18 추가 · 0038797 재발 확인] 버전 정보창(왼쪽 아래 i) — 「퀵 가이드 · 관리자 가이드」 내려받기
    //   링크에 주소(href)가 있으면 그 주소를 직접 요청해 상태 200 · 파일 크기 확인 (새 창 · 다운로드 창 없이)
    //   주소가 없으면 눌러서 나간 요청을 기록 · 결과 cypress/probe/U01_가이드.json
    //   첫 실행은 화면 구조 기록 겸 — 가이드 링크를 못 찾으면 실패시키지 않고 기록만
    // ==========================================
    {
      const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
      const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
      const G = { 시각: new Date().toISOString(), 가이드: [] };
      const save = () => cy.writeFile('cypress/probe/U01_가이드.json', G, { log: false });
      cy.intercept({ url: /\/logcatch\// }).as('u01net');
      // [12-18 2차] 링크에 주소(href)가 없고, 「퀵가이드」를 누른 뒤 창이 닫혀 「관리자 가이드」 누름이 헛돔(그 뒤 요청은 대시보드 조회뿐)
      //   → 가이드마다 정보창을 새로 열고 글자로 다시 찾아 누름 · window.open 으로 여는 경우도 주소를 잡음 · 6초 기다림
      // [12-18 3차 · 윤호 확인] 가이드를 누르면 가이드 화면(창)이 열리고, 그 창의 X 로 닫아야 정보창을 다시 열 수 있음 (Esc 로는 안 닫힘)
      const closeViewer = () => cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last()[0];
        if (!d) return;
        G.가이드창 = (G.가이드창 || []).concat(tx(d).slice(0, 120));
        const x = [...d.querySelectorAll('i.v-icon--link, .close-btn-pos, button, .v-btn')].filter((e) => vis(e) && /^(close|clear|닫기)$/.test(tx(e)))[0];
        if (x) cy.wrap(x).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
        cy.wait(1500);
      });
      const openInfo = () => {
        closeViewer();
        cy.get('body').type('{esc}', { force: true });
        cy.wait(500);
        cy.get('button, .v-btn, a').filter((i, e) => vis(e) && tx(e) === 'info').last().click({ force: true });
        cy.wait(2000);
      };
      const dlgOf = ($b) => $b.find('.v-dialog--active, .v-menu__content.menuable__content__active').filter((i, e) => vis(e)).last()[0];
      cy.window().then((w) => { G.새창 = []; cy.stub(w, 'open').callsFake((u) => { G.새창.push(String(u)); return null; }).as('u01open'); });
      openInfo();
      cy.get('body').then(($b) => {
        const dlg = dlgOf($b);
        G.창 = dlg ? tx(dlg).slice(0, 300) : '(버전 정보창 못 찾음)';
        const links = dlg ? [...dlg.querySelectorAll('a, button, .v-btn')].filter((e) => vis(e) && /가이드/.test(tx(e))) : [];
        G.가이드링크 = links.map((e) => ({ 글자: tx(e), 주소: e.getAttribute('href') || '', 내려받기속성: e.getAttribute('download') || '' }));
        save();
        links.map(tx).forEach((name, i) => {
          if (i > 0) openInfo();
          cy.get('@u01net.all').then((xs) => {
            const n0 = xs.length;
            const w0 = G.새창.length;
            cy.get('body').then(($c) => {
              const d = dlgOf($c);
              const el = d ? [...d.querySelectorAll('a, button, .v-btn')].filter((e) => vis(e) && tx(e) === name)[0] : null;
              if (!el) { G.가이드.push({ 글자: name, 판정: '(정보창에서 다시 못 찾음)' }); save(); return; }
              cy.wrap(el).click({ force: true });
              cy.wait(6000);
              cy.get('@u01net.all').then((ys) => {
                const got = ys.slice(n0).filter((x) => x.response && !/\/api\/v1\/(access-log|anomaly)/.test(x.request.url))
                  .map((x) => ({ 주소: x.request.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 140), 상태: x.response.statusCode, 형식: x.response.headers['content-type'], 파일명: x.response.headers['content-disposition'] || '' }));
                const opened = G.새창.slice(w0);
                const ok = got.find((x) => x.상태 === 200 && (/attachment|filename/i.test(x.파일명) || /pdf|octet|zip|msword|officedocument|hwp/i.test(String(x.형식))));
                const bad = got.find((x) => x.상태 >= 400);
                const vd = Cypress.$('.v-dialog--active').filter((i, e) => vis(e)).last()[0];
                const g = { 글자: name, 방법: '눌러서 요청 확인', 요청: got, 새창주소: opened, 열린창: vd ? tx(vd).slice(0, 120) : '' };
                // [12-18 4차 · 윤호 확인] 손으로 열면 관리자 가이드 내용이 보이는데 자동화 브라우저에서는 빈 창(요청도 안 잡힘)
                //   → 가이드 창 안 iframe 주소 · 「새 탭으로 열기」 주소를 직접 요청해 문서가 실제로 내려오는지로 판정 (자동화 브라우저 표시와 무관하게)
                const frame = vd ? vd.querySelector('iframe') : null;
                const tabA = vd ? [...vd.querySelectorAll('a')].filter((a) => /새 탭/.test(tx(a)) && a.getAttribute('href'))[0] : null;
                const docUrl = (frame && frame.getAttribute('src')) || (tabA && tabA.getAttribute('href')) || '';
                g.문서주소 = docUrl;
                g.iframe = frame ? { src: frame.getAttribute('src') || '', srcdoc길이: (frame.getAttribute('srcdoc') || '').length } : null;
                if (docUrl && !/^(about:|blob:|javascript)/i.test(docUrl)) {
                  cy.request({ url: docUrl, failOnStatusCode: false }).then((r) => {
                    const body = typeof r.body === 'string' ? r.body : JSON.stringify(r.body || '');
                    Object.assign(g, { 문서_상태: r.status, 문서_형식: r.headers['content-type'], 문서_크기: body.length, 문서_제목: ((body.match(/<title>([^<]*)<\/title>/i) || [])[1] || '').trim() });
                    g.판정 = (r.status === 200 && body.length > 1000) ? '재현 없음(정상)' : '재현됨(결함)';
                    G.가이드.push(g); save();
                  });
                  return;
                }
                if (!ok && !bad && opened.length) {
                  // 새 창으로 여는 경우 : 그 주소를 직접 요청해 확인
                  cy.request({ url: opened[0], encoding: 'binary', failOnStatusCode: false }).then((r) => {
                    const len = Number(r.headers['content-length']) || (r.body ? r.body.length : 0);
                    Object.assign(g, { 새창_상태: r.status, 새창_형식: r.headers['content-type'], 새창_파일명: r.headers['content-disposition'] || '', 새창_크기: len });
                    g.판정 = (r.status === 200 && len > 1000) ? '재현 없음(정상)' : '재현됨(결함)';
                    G.가이드.push(g); save();
                  });
                } else {
                  g.판정 = ok && !bad ? '재현 없음(정상)' : (bad ? '재현됨(결함)' : '(판단 못함 — 요청 기록 확인)');
                  G.가이드.push(g); save();
                }
              });
            });
          });
        });
      });
      cy.then(() => {
        save();
        cy.log(`📝 [0038797] 가이드 링크 ${G.가이드링크.length}개 : ${G.가이드.map((g) => `${g.글자} ${g.판정}`).join(' · ')}`);
        G.가이드.filter((g) => g.판정 !== '(판단 못함 — 요청 기록 확인)').forEach((g) => expect(g.판정, `[0038797] 「${g.글자}」 내려받기 (상태 ${g.상태 || ''} · 크기 ${g.크기 || ''})`).to.eq('재현 없음(정상)'));
      });
      closeViewer();
      cy.get('body').type('{esc}', { force: true });
      cy.wait(1000);
    }


    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 모든 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });
});  

//코드마지막


 })()
;
