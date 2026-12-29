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
// STEP 12: 점검(대시보드) 서브메뉴
// ==========================================
cy.log('🚀 점검 탭 클릭');
// [2.9.9.0] 관리자 로그인 첫 화면 = 점검 > 이상행위 대시보드 (!1453)
// [2.9.11.0 !1675] 점검 > 「모니터링 대시보드」로 분리 · 주소 /inspection/monitoringDashboard (이전 anomalyMonitoringDashboard)
cy.url({ timeout: 15000 }).should('match', /\/inspection\/(anomalyMonitoring|monitoring)Dashboard/);
cy.contains('button:not(.tab-btn)', '점검').click({ force: true });
// [2.9.9.0] '점검'을 누르면 하위 메뉴(점검 대시보드 / 이상행위 대시보드)가 열림
cy.contains('.side-sub-menu-title', '점검 대시보드').should('be.visible').click({ force: true });
cy.url({ timeout: 15000 }).should('include', '/inspection/inspectionDashboard');
cy.wait(2000);
// [2026-12-29 · 2.9.16.0] 기존 점검 대시보드 = 「종합 로그 점검」 탭 → 탭을 눌러 엶
const I = require('../../support/inspection');
I.openOverviewTab();
cy.log('--- 화면 검증 시작 ---');

// 검색 조건 헤더 + 검색 버튼 (숨겨진 중복 요소 방지 → :visible)
cy.get('.c-headline').filter(':visible').contains('검색 조건').should('be.visible');
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');

// 기간 입력칸: 달력 아이콘(event)이 있는 v-input만 수집
// ※ 2.9.5.0부터 aria-label="기간" 이 빈 값으로 바뀌어 아이콘 기준으로 찾음
// 기간 입력칸: 달력 아이콘(event)이 있는 v-input만 수집
const dateInputs = () =>
  cy.get('.v-input__icon--prepend-inner i.material-icons')
    .filter(':visible')
    .filter((i, el) => el.innerText.trim() === 'event')
    .closest('.v-input');

// 기간 범위 1칸 확인 (예: 점검 대시보드 - '2026-10-21 - 2026-10-28')
const checkDateRange = () => {
  dateInputs().should('have.length', 1);
  dateInputs().find('i.material-icons').should('be.visible').and('contain', 'event');

  // placeholder 끝에 공백이 있음('날짜 선택 ') → 공백 무시하고 비교
  dateInputs().find('input[readonly]')
    .should('have.attr', 'placeholder')
    .and('match', /^날짜 선택\s*$/);

  // 기본값 형식: YYYY-MM-DD - YYYY-MM-DD
  dateInputs().find('input[readonly]').invoke('val')
    .should('match', /^\d{4}-\d{2}-\d{2} - \d{4}-\d{2}-\d{2}$/);
};

checkDateRange();

// [신규] 업무시스템 콤보박스
// [2026-12-29 · 2.9.16.0] 새 선택 부품으로 바뀌어 role=combobox 가 없음 → 선택칸이 보이는지만 확인
cy.get('input[aria-label="업무시스템"]').closest('.v-input').filter(':visible').should('have.length.at.least', 1);

// 자동갱신안함 문구 및 슬라이더 확인
// [변경] 2.9.7 - '.item-margin' 클래스로 찾지 못함 → 글자 기준으로 확인
cy.contains('자동 갱신 안함').filter(':visible').should('be.visible');
cy.get('input[role="slider"]')
  .should('exist')
  .and('have.attr', 'aria-valuenow', '0')
  .and('have.attr', 'aria-valuemax', '30');

// 시각적으로 보이는 슬라이더 트랙 확인이 필요하면 별도로
cy.get('.v-slider').filter(':visible').should('be.visible');

// 카드 제목 확인
const cardTitles = [
  '개인정보 유형별 현황',
  I.LABEL.부서별,
  I.LABEL.IP별,
  I.LABEL.업무시스템별,
  '개인정보 사용자 TOP 10',
  I.LABEL.이상행위,
];
cardTitles.forEach((title) => {
  cy.contains('.v-card__title', title).should('be.visible');
});

// [신규] "이상행위 발생 건수" 요약 위젯 확인 (카드 제목이 아닌 별도 텍스트 위젯)
cy.contains('.kpi-card-caption', I.LABEL.경보건수).should('be.visible');
cy.contains('.kpi-card-caption', I.LABEL.경보건수)
  .parents('.dynamic_chart')
  .find('h3')
  .invoke('text')
  .then((text) => {
    expect(text.trim()).to.match(/^[\d,]+\s*건$/);
  });

// ------------------------------------------
// 위젯 본문 상태 검증 (환경별 데이터 차이 대응)
// ※ (.51) 업데이트 설치는 통계 데이터가 있어 신규 설치(.71)와 다름
// - 통계 테이블 미생성 : 경고 아이콘 + '아직 통계 테이블이 생성되지 않았습니다.'
// - 생성됨 : ApexCharts 차트 (데이터 없으면 '조회 결과가 존재하지 않습니다')
// - 요약 카드 : 건수 표시 (h3)
// - 그 밖 : 값 1개만 글자로 표시 (예: IP주소별 TOP 10 에 IP 1개만 있을 때 '10.10.5.25')
// ------------------------------------------
cy.get('.dynamic_chart').filter(':visible').each(($w) => {
  const $box = $w.closest('.v-card, .widget_content');
  const name = $box.find('.v-card__title').first().text().trim()
    || $w.find('.kpi-card-caption').first().text().trim()
    || '(제목 없는 위젯)';
   // 위젯 칸이 비어 있으면 카드 전체 글자(제목 제외)로 판단
  // ※ (.51) IP주소별 TOP 10 은 IP 1개일 때 '10.10.5.25'를 위젯 칸 밖(카드 안)에 큰 글자로 표시
  const title = $box.find('.v-card__title').first().text().trim();
  const text = (($w[0].innerText || '').trim()
    || (($box[0] && $box[0].innerText) || '').replace(title, '')).trim();

  if (text.includes('아직 통계 테이블이 생성되지 않았습니다')) {
    cy.log(`⚠️ [${name}] 통계 테이블 미생성`);
    expect($w.find('.fa-exclamation-triangle').length, `[${name}] 경고 아이콘`).to.be.at.least(1);
   } else if ($w.find('svg').length > 0) {
    cy.log(`📊 [${name}] 차트(ApexCharts)${text.includes('조회 결과가 존재하지 않습니다') ? ' (조회 결과 없음)' : ''}`);
  } else if ($w.find('canvas').length > 0) {
    // ※ (.51) IP주소별 TOP 10 등은 ECharts(canvas)로 그려짐 - 글자도 캔버스 그림이라 크기만 확인
    const c = $w.find('canvas')[0];
    expect(c.width * c.height, `[${name}] 캔버스 크기`).to.be.greaterThan(0);
    cy.log(`📊 [${name}] 차트(ECharts canvas ${c.width}x${c.height})`);
  } else if ($w.find('h3').length > 0) {
    cy.log(`🔔 [${name}] 요약 ${$w.find('h3').text().trim()}`);
  } else if (text.length > 0) {
    cy.log(`🔤 [${name}] 글자 표시 : ${text.slice(0, 30)}`);
  } else {
    throw new Error(`[${name}] 위젯 본문이 비어 있음 (미생성 안내 / 차트 / 요약 / 글자 모두 아님)`);
  }
});

// "이상행위 유형별 현황" - 차트가 그려졌는지만 확인 (데이터 유무와 무관)
cy.contains('.v-card__title', I.LABEL.이상행위)
  .parents('.widget_content')
  .find('#apex-chart svg').should('exist');

cy.log('✅ 점검 대시보드 출력 및 차트 타이틀 확인 완료 ');



    
    // ==========================================
    // [2.9.9.0 신규] 점검 > 이상행위 대시보드 (!1453) — 화면 구조 기준 cypress/probe/P299B_관찰.json
    // ==========================================
    {
      const _t = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
      const _crumb = (text) => cy.get('.v-breadcrumbs').filter(':visible').should('contain.text', text);
      // 대시보드 데이터 API 오류는 실패로 보지 않고 기록만 (period-trend/details 500 — .71 관찰, 확인 중)
      const apiErr = [];
      cy.intercept({ url: /\/logcatch\/api\/v1\/(statistics|anomaly)\// }, (req) => {
        req.continue((res) => { if (res.statusCode >= 500) apiErr.push(`${res.statusCode} ${req.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0]}`); });
      });
      cy.log('🚀 점검 > 이상행위 대시보드');
      cy.contains('button:not(.tab-btn)', '점검').click({ force: true });
      cy.contains('.side-sub-menu-title', '점검 대시보드').should('be.visible');
      cy.contains('.side-sub-menu-title', /^\s*(이상행위 대시보드|모니터링 대시보드)\s*$/).should('be.visible').click({ force: true });
      cy.wait(5000);
      cy.url().should('match', /\/inspection\/(anomalyMonitoring|monitoring)Dashboard/);
      cy.get('.v-breadcrumbs').filter(':visible').invoke('text').should('match', /이상행위 대시보드|모니터링 대시보드/);
      // 켜진 이상행위 정책이 없으면 「접속기록 모니터링 대시보드」 — 어느 쪽이든 「모니터링 대시보드」
      // [2.9.11.0 !1675] 사이드 메뉴 이름도 「모니터링 대시보드」 → 닫힌 메뉴(숨김) 항목을 집지 않도록 펼침 메뉴 밖 보이는 글자만
      cy.get('body').should(($b) => {
        const hit = $b.find('*').filter((i, e) => !e.closest('.v-menu__content') && !e.children.length && /모니터링 대시보드/.test(e.textContent) && !!(e.offsetWidth || e.offsetHeight)).length;
        expect(hit, '화면에 「모니터링 대시보드」 제목').to.be.greaterThan(0);
      });
      // [12-15] 켜진 이상행위 정책이 있으면 「이상행위」 보기(심각/경계/주의)로 열림 → 「접속기록」 보기로 바꾼 뒤 TOP 10 확인 (Basic 13과 같은 방식)
      cy.wait(2000);
      cy.get('body').then(($b) => {
        const sw = $b.find('button').filter((i, e) => !!(e.offsetWidth || e.offsetHeight) && (e.textContent || '').trim() === '접속기록')[0];
        if (sw && !I.LABEL.사용자TOP.test($b.text())) { cy.log('「이상행위」 보기 → 「접속기록」 보기로 전환'); cy.wrap(sw).click({ force: true }); cy.wait(3000); }
      });
      [I.LABEL.사용자TOP, I.LABEL.부서TOP, I.LABEL.업무TOP]
        .forEach((p) => cy.contains(p).scrollIntoView().should('be.visible'));
      cy.then(() => {
        if (apiErr.length) cy.log(`⚠️ 대시보드 API 오류 ${apiErr.length}건 (관찰) : ${[...new Set(apiErr)].join(' / ')}`);
        else cy.log('✅ 대시보드 API 오류 없음');
      });
      cy.log('✅ 이상행위 대시보드 확인 완료');
    }

    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 모든 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2026-12-29 추가] 점검 대시보드 점검 화면 (2.9.17.0 기준)
  //   보임 : 종합 로그 점검 / 이상행위 점검
  //   숨김 : 서버 운영 점검 / 업무시스템별 로그 현황 / 내부 관리 계획 점검 (2.9.16.0 에서는 보이므로 실패함)
  //   탭 구성이 맞는지, 누르면 화면이 바뀌고 비어 있지 않은지 확인 (화면별 세부 판정은 구조 확인 뒤 추가)
  // ==========================================
  it('점검 대시보드 점검 화면 (종합 로그 점검, 이상행위 점검)', () => {
    const A = require('../../support/anomaly');
    const { checkInspectionTabs } = require('../../support/inspection');
    A.loginAdmin();
    checkInspectionTabs({ record: 'U13_점검탭', judge: true });
  });

  // 숨김 판정과 따로 두어, 숨김 전(2.9.16.0)에도 이상행위 점검 화면은 확인됨
  it('이상행위 점검 화면 구성', () => {
    const A = require('../../support/anomaly');
    const I = require('../../support/inspection');
    A.loginAdmin();
    I.openAnomalyTab();
    I.checkAnomalyLayout();
  });
});  

//코드마지막


 })()
;
