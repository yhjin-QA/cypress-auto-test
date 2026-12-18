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
      'operate.task.packageManagement'
    ];

    // 위 목록 중 하나라도 포함되면 에러를 무시함
    if (ignoredErrors.some(e => err.message.includes(e))) {
      return false;
    }
  });

  
  // =====================================================================
  // [12-18 · 2.9.15.0 선행] 보고서 리뉴얼 화면 구조 기록 (확인용 — 평소 실행에서는 건너뜀)
  //   실행 : --env TARGET_HOST=10.10.54.71,PROBE07=1  → cypress/probe/U07P_<순서>_<화면>.json
  //   판정 없이 화면마다 탭 · 버튼(태그 · 클래스 · 비활성) · 입력칸 · 표 머리 · 행 · 창 · 서버 요청(응답 코드)을 남김
  //   저장 · 생성 · 실행 · 삭제 버튼은 누르지 않음 (창은 열고 취소 · 닫기만)
  // =====================================================================
  (Cypress.env('PROBE07') ? it : it.skip)('[probe] 보고서 리뉴얼 화면 구조 기록', { retries: 0 }, () => {
    const A = require('../../support/anomaly');
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const NAV = /^(점검|이력|현황|자산|보고|보관|분석|검출|운영|소명|info|language|wb_sunny|ADMIN 님|leak_add 자산|assignment 보고|verified_user 분석|policy 검출)$/;
    const NET = [];
    cy.intercept({ url: /report|businesssystem/ }, (req) => {
      req.on('response', (res) => NET.push({ m: req.method, u: req.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 160), st: res.statusCode, body: JSON.stringify(res.body || '').slice(0, 300) }));
    });
    let n = 0;
    const dump = (name) => cy.document({ log: false }).then((doc) => {
      n += 1;
      const q = (s) => [...doc.querySelectorAll(s)].filter(vis);
      const cls = (e) => (e.className && e.className.baseVal === undefined ? String(e.className) : '').split(/\s+/).filter((c) => c && !/^(theme--|v-btn--(flat|small|outline|depressed|round))/.test(c)).slice(0, 6).join('.');
      const dlg = q('.v-dialog--active').pop();
      const root = dlg || doc.body;
      const inRoot = (s) => [...root.querySelectorAll(s)].filter(vis);
      const R = {
        시각: new Date().toISOString(), url: doc.location.href, 창: dlg ? tx(dlg).slice(0, 600) : null,
        경로표시: q('.v-breadcrumbs li, .v-breadcrumbs a').map((e) => ({ t: tx(e), href: e.getAttribute && e.getAttribute('href') })).filter((x) => x.t),
        제목: [...new Set(inRoot('.c-headline, .v-toolbar__title, .v-card__title, h1, h2, h3, h4').map(tx).filter(Boolean))].slice(0, 30),
        탭후보: inRoot('.tab-btn, .v-tabs__item, [role="tab"]').map((e) => ({ t: tx(e), tag: e.tagName, cls: cls(e), on: /active|--active|v-tabs__item--active/.test(String(e.className)) && !/inactive/.test(String(e.className)) })),
        버튼: inRoot('button, .v-btn, a.v-btn').map((e) => ({ t: tx(e), tag: e.tagName, cls: cls(e), off: !!(e.disabled || e.classList.contains('v-btn--disabled')) })).filter((b) => !NAV.test(b.t)).slice(0, 80),
        입력: inRoot('input, textarea, select').map((e) => ({ type: e.type, aria: e.getAttribute('aria-label'), ph: e.getAttribute('placeholder'), val: String(e.value || '').slice(0, 40), ro: e.readOnly, chk: e.getAttribute('aria-checked') })).slice(0, 60),
        라벨: [...new Set(inRoot('label, .v-label, .v-subheader, legend, .section-title').map(tx).filter(Boolean))].slice(0, 60),
        표: inRoot('table').map((tb) => ({ cls: cls(tb), th: [...tb.querySelectorAll('thead th')].map((th) => tx(th).replace(/arrow_(upward|downward)/g, '').trim()), 행수: tb.querySelectorAll('tbody tr').length, 행: [...tb.querySelectorAll('tbody tr')].slice(0, 4).map((tr) => [...tr.querySelectorAll('td')].map((td) => tx(td).slice(0, 60))) })),
        쪽표시: inRoot('.list-pager-info, .v-datatable__actions__pagination').map(tx),
        안내: [...new Set(inRoot('p, .v-alert, .v-messages__message, .hint, .caption').map(tx).filter((s) => s && s.length > 8))].slice(0, 20),
        서버요청: NET.splice(0),
      };
      const file = `cypress/probe/U07P_${String(n).padStart(2, '0')}_${name}.json`;
      cy.log(`📝 ${file} — 탭 ${R.탭후보.length} · 버튼 ${R.버튼.length} · 표 ${R.표.length}${R.창 ? ' · 창 열림' : ''}`);
      cy.writeFile(file, R, { log: false });
    });
    // 글자 · 태그로 누르기 (경로 표시 링크 제외, 없으면 기록만)
    const press = (re, name, sel = 'button, .v-btn, .tab-btn, .v-tabs__item, [role="tab"]') => cy.get('body', { log: false }).then(($b) => {
      const el = $b.find(sel).filter((i, e) => vis(e) && !e.closest('.v-breadcrumbs') && re.test(tx(e)))[0];
      if (!el) { cy.log(`⚠️ 「${re}」 못 찾음 — ${name} 생략`); return; }
      cy.wrap(el, { log: false }).click({ force: true });
      cy.wait(2500);
      dump(name);
    });
    const closeDlg = () => cy.get('body', { log: false }).then(($b) => {
      const d = $b.find('.v-dialog--active').filter((i, e) => vis(e)).last();
      if (!d.length) return;
      const x = d.find('i.v-icon--link').filter((i, e) => tx(e) === 'close')[0] || d.find('.close-btn-pos')[0] || d.find('button, .v-btn').filter((i, e) => vis(e) && /^(취소|닫기|close)$/.test(tx(e)))[0];
      if (x) cy.wrap(x).click({ force: true }); else cy.get('body').type('{esc}');
      cy.wait(1000);
      cy.get('body', { log: false }).then(($c) => { if ($c.find('.v-dialog--active:visible').length) { cy.get('body').type('{esc}', { force: true }); cy.wait(1000); } });
    });

    A.loginAdmin();
    cy.contains('button', '보고').click({ force: true });
    cy.wait(1500);
    dump('보고_하위메뉴');
    cy.get('.v-list__tile__title').filter((i, e) => vis(e) && tx(e) === '보고서').first().click({ force: true });
    cy.wait(3500);
    dump('첫화면');
    // 위쪽 탭 이름을 화면에서 읽어 차례로 누름
    cy.get('body').then(($b) => {
      const tabs = $b.find('.tab-btn').filter((i, e) => vis(e)).toArray().map(tx);
      cy.log(`📝 위쪽 탭: ${tabs.join(' · ')}`);
      tabs.forEach((label) => {
        const re = new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
        press(re, `탭_${label}`, '.tab-btn');
        // 탭 안의 안쪽 탭(있으면)도 차례로
        cy.get('body').then(($c) => {
          const inner = $c.find('.v-tabs__item, [role="tab"]').filter((i, e) => vis(e)).toArray().map(tx).filter(Boolean);
          if (inner.length) cy.log(`📝 「${label}」 안쪽 탭: ${inner.join(' · ')}`);
          inner.forEach((il) => {
            press(new RegExp(`^${il.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), `탭_${label}_${il.replace(/^\S+\s/, '')}`, '.v-tabs__item, [role="tab"]');
            // 창 · 입력 화면은 열어서 구조만 보고 닫음
            cy.get('body').then(($d) => {
              const add = $d.find('.grid-add-button, button, .v-btn').filter((i, e) => vis(e) && !e.closest('.v-breadcrumbs') && (e.classList.contains('grid-add-button') || /^(add|추가)$/.test(tx(e))))[0];
              if (add) { cy.wrap(add).click({ force: true }); cy.wait(2000); dump(`${il.replace(/^\S+\s/, '')}_추가창`); closeDlg(); press(/^취소$/, `${il.replace(/^\S+\s/, '')}_추가취소`); }
              const sample = $d.find('button, .v-btn').filter((i, e) => vis(e) && /샘플 보고서 보기/.test(tx(e)))[0];
              if (sample) { cy.wrap(sample).click({ force: true }); cy.wait(3000); dump(`${il.replace(/^\S+\s/, '')}_샘플보고서`); closeDlg(); }
            });
          });
        });
      });
    });
  });

  it('DEV_Release 로그캐치 UI기본체크', () => {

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
    // STEP 7: 보고
    // [12-18 · 2.9.15.0 선행] 보고 메뉴 리뉴얼 — 사이드 「보고」를 누르면 하위 메뉴 「보고」(기존) · 「보고서」(신규)가 펼쳐짐
    //   (.71 · .21 은 2.9.14.0 에서 메뉴관리로 「보고서」를 미리 켜 둠, 2.9.15.0 에서 기존 「보고」는 사라질 예정)
    //   → 하위 메뉴가 없으면 예전처럼 바로 기존 화면 · 있으면 「보고」가 있을 때만 기존 화면, 「보고서」가 있으면 새 화면 확인
    //   새 화면은 조회 · 창 열기/취소만 (저장 · 생성 · 실행 버튼은 누르지 않음) · 화면 구조 기록 cypress/probe/U07R_*.json
    // ==========================================
    const A07 = require('../../support/anomaly');
    const tx07 = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const vis07 = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    // 글자로 버튼 · 탭 찾기 (앞에 아이콘 글자가 붙어도 끝이 label 이면 됨)
    // [12-18] 화면 위 경로 표시(보고 > 보고서 > 보고서)의 링크는 제외 — 탭 「보고서」 대신 경로 링크를 눌러 404 로 이동한 실패
    const btn07 = (label) => cy.get('button, .v-btn, .v-tabs__item').filter((i, e) => vis07(e) && !e.closest('.v-breadcrumbs') && (label instanceof RegExp ? label : new RegExp(`(^|\\s)${label}$`)).test(tx07(e))).first();
    // [12-18] 탭 이름이 화면마다 다름 (.71 : 보고서 · 보고서 관리 · 통계 데이터 / 다른 화면 캡처 : 정기 보고서 · 보고서 설정) → 둘 다 허용
    const T_LIST = /^(정기 보고서|보고서)$/;
    const T_SET = /^(보고서 설정|보고서 관리)$/;
    const subTiles07 = () => Cypress.$('.v-list__tile__title').filter((i, e) => vis07(e)).toArray().map(tx07);
    const thHas07 = (names) => cy.get('th').filter(':visible').then(($th) => {
      const hs = $th.toArray().map((e) => tx07(e).replace(/arrow_(upward|downward)/g, '').trim());
      names.forEach((n) => expect(hs, `표 머리 「${n}」`).to.include(n));
    });
    const textHas07 = (names) => cy.get('body').should(($b) => names.forEach((n) => expect(tx07($b[0]), `화면 글자 「${n}」`).to.include(n)));
    // [12-18 관찰] 2.9.14.0(메뉴 미리 켬)에서 본 증상 — 실패시키지 않고 재현 여부만 기록 (2.9.15.0 에서도 같으면 Mantis 등록)
    const OBS07 = {};
    const obs07 = (k, v) => { OBS07[k] = v; cy.log(`📝 [관찰] ${k}: ${v}`); cy.writeFile('cypress/probe/U07R_관찰.json', OBS07, { log: false }); };
    const dates07 = (n) => cy.get('.v-input__icon--prepend-inner i.material-icons').filter((i, e) => vis07(e) && tx07(e) === 'event').should('have.length.at.least', n);

    // 기존 「보고 > 접속기록 종합 보고서」 화면 확인
    const oldReport07 = () => {
      cy.get('.tab-btn').contains('접속기록 종합 보고서').closest('button').should('not.have.class', 'inactive');
      cy.contains('.c-headline', '보고서 목록').should('exist');
      cy.get('.v-icon').filter(':visible').contains('keyboard_arrow_down').should('be.visible');
      thHas07(['보고서 이름', '생성일', '생성자', '조건', '설명', '삭제']);
      cy.log('✅  보고 탭 진입 및 데이터 출력 확인 완료!');
    };

    // 새 「보고 > 보고서」 화면 확인 — [12-18] cypress/probe/U07P_* (.71 구조 기록) 기준
    //   위쪽 탭 .tab-btn (선택 : active) · 보고서 관리 안쪽 탭 .v-tabs__item (선택 : v-tabs__item--active, 주소 ?tab=policy · datasets)
    const topTab07 = (re) => cy.get('.tab-btn').filter((i, e) => vis07(e) && re.test(tx07(e))).first();
    const innerTab07 = (label) => cy.get('.v-tabs__item').filter((i, e) => vis07(e) && new RegExp(`(^|\\s)${label}$`).test(tx07(e))).first();
    const goTop07 = (re) => { topTab07(re).click({ force: true }); cy.wait(2500); topTab07(re).should('have.class', 'active'); };
    const goInner07 = (label) => { innerTab07(label).click({ force: true }); cy.wait(2000); innerTab07(label).should('have.class', 'v-tabs__item--active'); };
    const aria07 = (names) => names.forEach((n) => cy.get(`input[aria-label="${n}"], textarea[aria-label="${n}"]`).filter((i, e) => vis07(e.closest('.v-input') || e)).should('have.length.at.least', 1));
    const dlg07 = () => cy.get('.v-dialog--active', { timeout: 10000 }).filter(':visible').last();
    const closeDlg07 = () => {
      // [12-18] 닫기 동작은 버튼(.close-btn-pos)이 아니라 그 안의 아이콘 <i class="v-icon--link">close</i> 에 걸려 있음 (윤호 화면 확인 : X · Esc 둘 다 닫힘)
      //   샘플 보고서는 PDF 뷰어가 키 입력을 가져가 Esc 가 안 먹으므로 아이콘을 누르고, 그래도 남으면 Esc
      dlg07().then(($d) => {
        const ic = $d.find('i.v-icon--link').filter((i, e) => tx07(e) === 'close')[0] || $d.find('.close-btn-pos')[0];
        cy.wrap(ic).click({ force: true });
      });
      cy.wait(1000);
      cy.get('body').then(($b) => { if ($b.find('.v-dialog--active:visible').length) { cy.get('body').type('{esc}', { force: true }); cy.wait(1000); } });
      cy.get('body').should(($b) => expect($b.find('.v-dialog--active:visible').length, '열린 창 없음').to.eq(0));
    };
    const newReport07 = () => {
      // 상태 조회 요청 응답 기록 (12-18 .71 : 403 Permission Denied → 「상태를 확인하지 못함」)
      cy.intercept('GET', '**/report-renewal/configurations/view*').as('rrView');
      cy.intercept('GET', '**/report-renewal/dataset-executions*').as('rrExec');
      cy.reload();
      cy.wait('@rrView', { timeout: 20000 }).then((x) => obs07('정기보고서_상태조회_응답', `${x.response && x.response.statusCode} ${JSON.stringify((x.response && x.response.body) || '').slice(0, 120)}`));
      cy.wait(1500);
      cy.url().should('include', '/report/renewal');
      // [관찰] 경로 표시 링크에 /logcatch 가 빠짐 → 누르면 HTTP 404
      cy.get('.v-breadcrumbs a').then(($a) => {
        const bad = $a.toArray().map((e) => e.getAttribute('href') || '').filter((h) => /^\/(?!logcatch)/.test(h));
        obs07('경로표시_링크_logcatch빠짐', bad.length ? `재현됨(결함) ${bad.join(', ')}` : '재현 없음(정상)');
      });

      // ---- 보고서 (정기 보고서 목록) ----
      cy.get('.tab-btn').filter((i, e) => vis07(e)).then(($t) => {
        const names = $t.toArray().map(tx07);
        cy.log(`📝 위쪽 탭: ${names.join(' · ')}`);
        expect(names, '위쪽 탭 3개').to.have.length(3);
      });
      goTop07(T_LIST);
      cy.contains('.c-headline', '검색 조건').should('exist');
      dates07(2);
      btn07('검색').should('be.visible');
      thHas07(['보고 기간', '데이터 기간', '보고서 수', '준비 상태', '보고서 목록', '동작']);
      cy.get('body').then(($b) => {
        const n = $b.find('tbody td').filter((i, e) => vis07(e) && /상태를 확인하지 못함/.test(tx07(e))).length;
        obs07('정기보고서_상태를확인하지못함', n ? `재현됨(결함) ${n}칸` : '재현 없음(정상)');
        const g = $b.find('p, div, span').filter((i, e) => vis07(e) && e.children.length === 0 && /기간별 보고서를 확인하고/.test(tx07(e)))[0];
        obs07('정기보고서_안내문구_색', g ? getComputedStyle(g).color : '(문구 없음)');
      });
      A07.dumpScreen('U07R_1_정기보고서');
      cy.log('✅ 보고서 > 보고서(정기) 확인');

      // ---- 보고서 관리 > 보고서 템플릿 ----
      goTop07(T_SET);
      ['보고서 템플릿', '보고서 정책', '데이터셋 정의'].forEach((l) => innerTab07(l).should('be.visible'));
      goInner07('보고서 템플릿');
      aria07(['이름 또는 ID 검색', '종류']);
      thHas07(['보고서 이름', '종류', '적용 서식', '동작']);
      cy.get('tbody tr').filter((i, e) => vis07(e) && e.querySelectorAll('td').length >= 4).should('have.length.at.least', 1)
        .then(($r) => cy.log(`📝 보고서 템플릿 ${$r.length}개 (첫 쪽, .71 신규 설치 기본 13개)`));
      cy.get('.grid-add-button').filter(':visible').first().click({ force: true });
      cy.wait(1500);
      dlg07().should('contain', '보고서 추가').within(() => {
        cy.get('input[aria-label="이름"]').should('exist');
        cy.get('button, .v-btn').filter((i, e) => tx07(e) === '편집기 열기').first().should('have.class', 'v-btn--disabled'); // 이름이 비면 비활성
        cy.get('button, .v-btn').filter((i, e) => tx07(e) === '취소').first().click({ force: true });
      });
      cy.wait(1000);
      cy.get('body').should(($b) => expect($b.find('.v-dialog--active:visible').length, '열린 창 없음').to.eq(0));
      A07.dumpScreen('U07R_2_보고서템플릿');
      cy.log('✅ 보고서 관리 > 보고서 템플릿 확인 (추가 창 · 이름 없으면 편집기 열기 비활성 · 취소)');

      // ---- 보고서 관리 > 보고서 정책 (저장 안 함) ----
      goInner07('보고서 정책');
      cy.url().should('include', 'tab=policy');
      aria07(['테마', '차트', '글꼴', '글자 크기', '보고 주기', '기본 관리자']);
      textHas07(['공통 서식', '생성', '정기 생성 보고서']);
      thHas07(['정기 생성 보고서', '보고서 이름', '데이터 조건', '적용 서식']);
      cy.get('input[type="checkbox"]').filter((i, e) => vis07(e.closest('.v-input') || e)).should('have.length.at.least', 1);
      ['샘플 보고서 보기', '조건 복제', '취소', '저장'].forEach((l) => btn07(l).should('exist'));
      A07.dumpScreen('U07R_3_보고서정책');
      // 샘플 보고서 창 (기본 템플릿 미리보기 · PDF 다운로드 활성 · 영문 오류 여부 기록) → 닫기
      cy.intercept('POST', '**/report-renewal/configurations/sample-preview').as('rrSample');
      btn07('샘플 보고서 보기').click({ force: true });
      cy.wait('@rrSample', { timeout: 30000 }).then((x) => obs07('샘플보고서_미리보기_응답', String(x.response && x.response.statusCode)));
      cy.wait(1500);
      dlg07().should('contain', '샘플 보고서').then(($d) => {
        const s = tx07($d[0]);
        obs07('샘플보고서_영문오류', /Invalid sample definition/i.test(s) ? '재현됨(결함) 「Invalid sample definition or bindings」' : '재현 없음(정상)');
        const pdf = $d.find('button, .v-btn').filter((i, e) => /PDF 다운로드/.test(tx07(e)))[0];
        obs07('샘플보고서_PDF다운로드', pdf ? (pdf.classList.contains('v-btn--disabled') ? '비활성' : '활성') : '(버튼 없음)');
      });
      A07.dumpScreen('U07R_3b_샘플보고서');
      closeDlg07();
      cy.log('✅ 보고서 관리 > 보고서 정책 확인 (샘플 보고서 열기 · 닫기)');

      // ---- 보고서 관리 > 데이터셋 정의 ----
      goInner07('데이터셋 정의');
      cy.url().should('include', 'tab=datasets');
      A07.dumpScreen('U07R_4_데이터셋정의');
      // [12-18] 2.9.14.0 .71 기록(U07R_4*) 기준 : 열 6개, 기본 데이터셋 DS0001~ (첫 쪽 25개), 추가는 창이 아니라 같은 화면의 입력 영역
      thHas07(['데이터셋 ID', '이름', '설명', '유형', '사용처', '동작']);
      cy.get('th').filter(':visible').then(($th) => obs07('데이터셋정의_열', $th.toArray().map(tx07).filter(Boolean).join(' | ')));
      cy.get('tbody tr').filter((i, e) => vis07(e) && /^DS\d+/.test(tx07(e.querySelector('td'))))
        .should('have.length.at.least', 1)
        .then(($r) => obs07('데이터셋정의_첫쪽', `${$r.length}개 · 첫 행 ${tx07($r[0]).slice(0, 80)}`));
      cy.get('body').then(($b) => {
        const add = $b.find('.grid-add-button:visible')[0] || $b.find('button:visible, .v-btn:visible').filter((i, e) => /^(add )?추가$/.test(tx07(e)))[0];
        if (!add) { obs07('데이터셋정의_추가버튼', '(못 찾음)'); return; }
        cy.wrap(add).click({ force: true });
        cy.wait(1500);
        A07.dumpScreen('U07R_4b_데이터셋추가');
        aria07(['이름', '설명', '생성 SQL']);
        ['SQL 시험 실행', '취소', '저장'].forEach((l) => btn07(l).should('exist')); // 저장 · 시험 실행은 누르지 않음
        cy.get('body').then(($c) => {
          const d = $c.find('.v-dialog--active:visible').last()[0];
          obs07('데이터셋정의_추가화면', tx07(d || $c.find('main')[0] || $c[0]).slice(0, 200));
          const scope = d ? Cypress.$(d) : $c;
          const no = scope.find('button:visible, .v-btn:visible').filter((i, e) => /^(취소|닫기)$/.test(tx07(e)))[0] || scope.find('.close-btn-pos')[0];
          if (no) cy.wrap(no).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
          cy.wait(1500);
        });
      });
      cy.get('body').should(($b) => expect($b.find('.v-dialog--active:visible').length, '열린 창 없음').to.eq(0));
      innerTab07('데이터셋 정의').should('have.class', 'v-tabs__item--active');
      thHas07(['데이터셋 ID', '사용처']); // 취소 후 목록으로 돌아옴
      cy.log('✅ 보고서 관리 > 데이터셋 정의 확인 (추가 화면 열기 · 취소)');

      // ---- 통계 데이터 (생성 · 재시도 · 다시 계산은 누르지 않음) ----
      goTop07(/^통계 데이터$/);
      cy.url().should('include', '/report/renewal/statistics');
      dates07(2);
      aria07(['데이터셋 이름 또는 ID', '상태', '보고서']);
      thHas07(['생성 기간', '데이터셋 이름 또는 ID', '데이터 조건', '상태', '생성 일시', '동작']);
      ['미생성 데이터 생성', '선택 실패 재시도', '선택한 완료 결과 다시 계산'].forEach((l) => btn07(l).should('exist'));
      cy.get('@rrExec.all').then((xs) => { const x = xs[xs.length - 1]; obs07('통계데이터_실행결과조회_응답', x ? `${x.response && x.response.statusCode} ${JSON.stringify((x.response && x.response.body) || '').slice(0, 120)}` : '(요청 없음)'); });
      A07.dumpScreen('U07R_5_통계데이터');
      cy.log('✅ 보고서 > 통계 데이터 확인');
    };

    cy.contains('button', '보고').click({ force: true });
    cy.wait(2000);
    cy.log('--- 화면 검증 시작 ---');
    cy.then(() => {
      const tiles = subTiles07();
      const hasNew = tiles.includes('보고서');
      const hasOld = tiles.includes('보고');
      cy.log(`📝 보고 하위 메뉴: ${tiles.filter((x) => /^보고/.test(x)).join(', ') || '(없음 — 바로 이동)'}`);
      if (!hasNew && !hasOld) { oldReport07(); return; }
      if (hasOld) {
        cy.get('.v-list__tile__title').filter((i, e) => vis07(e) && tx07(e) === '보고').first().click({ force: true });
        cy.wait(2500);
        oldReport07();
      } else cy.log('ℹ️ 기존 「보고」 하위 메뉴 없음 (2.9.15.0~) — 기존 화면 확인 생략');
      if (hasNew) {
        cy.contains('button', '보고').click({ force: true });
        cy.wait(1500);
        cy.get('.v-list__tile__title').filter((i, e) => vis07(e) && tx07(e) === '보고서').first().click({ force: true });
        cy.wait(3000);
        newReport07();
      }
    });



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
