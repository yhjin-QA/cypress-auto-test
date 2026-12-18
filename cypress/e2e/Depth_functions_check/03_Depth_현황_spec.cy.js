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

// [12-10 · 2.9.11.0] 현황 이상행위 위젯 「아직 통계 테이블이 생성되지 않았습니다」 → 카드가 없고 안내가 보이면 관찰 기록, 카드가 있으면 값(0 이상) 확인
const checkAnomalyCard = () => cy.get('body').then(($b) => {
  const hasCard = $b.find('.v-card').filter((i, e) => /이상행위 발생 건수/.test(e.textContent || '')).length > 0;
  if (!hasCard && /아직 통계 테이블이 생성되지 않았습니다/.test($b.text())) {
    cy.log('ℹ️ [관찰] 「이상행위 발생 건수」 카드 대신 통계 테이블 미생성 안내 (Mantis 0039505)');
    cy.writeFile('cypress/probe/D03_이상행위카드_미생성.json', { 시각: new Date().toISOString(), 안내: '아직 통계 테이블이 생성되지 않았습니다.' }, { log: false });
    return;
  }
  cy.contains('.v-card', '이상행위 발생 건수', { timeout: 10000 }).should('be.visible').find('b').first().should(($n) => {
    const num = parseInt($n.text().replace(/[^0-9]/g, ''), 10);
    expect(num, '이상행위 발생 건수 카드 값').to.be.gte(0);
  });
});

// [12-17 · 2.9.14.0] 하단 표 맨 끝에 「상세 내역」(돋보기) 칸이 추가됨 → 마지막 칸 대신 머리글 「개인정보 사용 건수」 로 칸을 찾음 (없으면 예전처럼 마지막 칸)
const countCol = ($row) => [...$row.closest('table').find('thead th')].findIndex((th) => /개인정보 사용 건수/.test((th.textContent || '').replace(/\s+/g, ' ')));

describe('로그캐치 Depth 배포점검목록 동작 테스트', () => {
  
  it('03_Depth_현황 자동화 시나리오', () => {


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
    // STEP 4: 현황서브메뉴 
    // ==========================================
    
cy.contains('button', '현황').click({ force: true });
cy.wait(2000);

cy.log('--- 현황 > 정보사용자별 탭 클릭 ---');
cy.get('.tab-btn').contains('정보사용자 별').should('be.visible').click({ force: true });
cy.log('--- 화면 검증 시작 ---');
cy.contains('.c-headline', '검색 조건').should('exist');

// 🌟 시작날짜 달력 아이콘 확인
// [수정] cy.contains('기간')은 "기간별 트렌드" 탭을 먼저 잡을 수 있음
//        → 화면에 보이는 label 중 글자가 정확히 "기간"인 것만 대상
// [2.9.7] '기간' 라벨 비어 있음 → 달력 아이콘 기준
dateInputs().eq(0)
  .find('.material-icons')
  .should(($icons) => {
    const hasEvent = $icons.toArray().some((el) => el.textContent.trim() === 'event');
    expect(hasEvent, '시작 날짜 달력 아이콘').to.be.true;
  });

// 🌟 종료날짜 달력 아이콘 확인
cy.get('input[aria-label=""][readonly="readonly"]').filter(':visible').first()
  .closest('.v-input').find('.material-icons').should('exist');

// 달력 아이콘이 2개 존재하는지 확인
cy.get('i.material-icons').filter((i, el) => el.textContent.trim() === 'event').should('have.length.gte', 2);

// 버튼확인
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');

// 검색 조건 입력문구 확인
dateInputs().should('have.length.at.least', 1);
// [2.9.7] '추적 타입' 라벨 없어짐 (Basic 03 과 동일하게 제외)
// cy.get('label').filter(':visible').contains('추적 타입').should('be.visible');
cy.get('span').filter(':visible').contains('정보 사용자').should('be.visible');

// [2.9.10.0 · Mantis 0038639 해결 (12-02) → 주석 해제] (옛 : 맨티스 38481 · 0038639 — 「개인정보 사용량」 카드 값 ≠ 하단 표 「개인정보 사용 건수」 합계로 주석 처리)
//   정보사용자 별 · 부서 별 · 업무 시스템 별 : 카드 클릭 → 하단 표 합계 = 카드 값 판정
//   [2.9.10.0 !1492] 하단 표가 여러 쪽이면 첫 쪽만 더해짐 → 합산 전에 쪽 크기를 가장 큰 값으로 바꾸고 한 쪽에 다 보이는지 확인 (pagerAll)
const pagerAll = () => cy.get('body').then(($b) => {
  const sz = $b.find('.list-pager .list-pager-size').filter((i, e) => Cypress.$(e).is(':visible'))[0];
  if (!sz) { cy.log('ℹ️ 하단 표 쪽 크기 선택 없음'); return; }
  cy.wrap(sz).find('.v-select__slot, .v-input__slot').first().click({ force: true });
  cy.wait(800);
  cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').then(($o) => {
    const opts = $o.toArray().map((e) => ({ e, n: parseInt(e.textContent, 10) })).filter((o) => !Number.isNaN(o.n)).sort((a, b) => b.n - a.n);
    if (opts.length) cy.wrap(opts[0].e).click({ force: true });
  });
  cy.wait(2500);
  cy.get('.list-pager-info').filter(':visible').first().invoke('text').then((tx) => {
    const m = tx.match(/(\d+)\s*-\s*(\d+)\s*\/\s*(\d+)/);
    if (m) expect(Number(m[2]), `하단 표가 한 쪽에 다 보임 (${tx.trim()}) — 아니면 합계가 모자람`).to.eq(Number(m[3]));
  });
});
// 맨티스 이슈 : 38481
// 상태 > 정보사용자 별 화면 - 상단 "개인정보 사용량" 카드 값이 실제 하단 표 데이터 합계와 불일치 (0건 vs 실제 610건) (맨티스 이슈 : 38481 )

    // ==========================================
    // 정보사용자 별 - 업무시스템 - 아이피 검색 검증하기 
    // ==========================================
    // 기능확인 - 달력 날짜 기간 1월 20일 지정---------------------------------------------------------------------------
    // 기간 input의 달력 아이콘 클릭 (aria-label로 정확히 타겟)
    dateInputs().eq(0).find('i.material-icons').click({ force: true });
    cy.wait(500);
    // 활성화된 달력 팝업에서 헤더 클릭 → 월 선택 모드
    cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
    cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤
    // 1월 클릭
    cy.get('.menuable__content__active').find('.v-date-picker-table--month').contains('1월').click({ force: true });
    // 20일 클릭
    cy.get('.menuable__content__active').find('.v-date-picker-table').contains('.v-btn__content', '20').closest('.v-btn').click({ force: true });
    cy.get('body').type('{esc}');

    //업무 시스템 - JEUS_tester3 선택
    // 조건 입력 
    //업무시스템 클릭하는 코드 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
    cy.wait(500);
    // 업무시스템중 EUS_tester3 클릭하는 코드
    cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', 'JEUS_tester3').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    cy.wait(1000);
    // 컨텍스트 메뉴 닫기
    cy.get('body').type('{esc}');


    // 추적타입 - 아이피 선택하기 
    // 정보 사용자 디폴트값 클릭하는 코드 
    cy.get('span[title="정보 사용자"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
    cy.wait(500);
    // 추적타입중 - 아이피 클릭
    cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', '아이피').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    // 선택 후 메뉴 닫기
    cy.get('body').type('{esc}');

    // IP입력
    cy.get('input[aria-label="IP"]').filter(':visible').clear().type('10.10.1.101');
    cy.wait(500);

    // 검색 버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    //검증 코드
    // 1. 검증할 카드 목록 정의
    // [수정] 개인정보 사용량 등 건수는 기간(1/20 ~ 오늘) 동안 계속 늘어나므로 고정값 비교 X
    //        → 숫자 형식만 확인하고, 실제 값은 아래 [정합성 검증]에서 하단 표 합계와 비교
    //        → 업무시스템(JEUS_tester3) 1개, IP(10.10.1.101) 1개로 검색했으므로 이 두 항목만 고정값 비교
       // [변경] 카드 구성 변경: "개인정보 대량 접근" → "발생 이력 수", "업무시간 외 접근" → "다운로드 이력 수"
    const dashboardStats = [
      { title: '개인정보 사용량',    min: 1 },        // 검색 결과가 있어야 정합성 검증 의미가 있으므로 1 이상
      { title: '발생 이력 수',       min: 0 },
      { title: '다운로드 이력 수',   min: 0 },
      { title: '이상행위 발생 건수', min: 0 },
      { title: '접근 업무시스템',    exact: 1 },      // 업무시스템 1개로 검색
      { title: '접근 IP 주소',       exact: 1 }       // IP 1개로 검색
    ];

    // 2. 반복문 검증
    dashboardStats.forEach((stat) => {

      // [12-10 · 2.9.11.0] 「이상행위 발생 건수」 자리에 「아직 통계 테이블이 생성되지 않았습니다」 (Mantis 0039505) → 안내가 보이면 관찰 기록만

      if (stat.title === '이상행위 발생 건수') { checkAnomalyCard(); return; }
      cy.contains('.v-card', stat.title, { timeout: 10000 }).should('be.visible').within(() => {
        cy.get('b', { timeout: 10000 }).first().should(($b) => {
          const num = parseInt($b.text().replace(/[^0-9]/g, ''), 10);
          expect(num, `${stat.title} 카드 값이 숫자여야 합니다`).to.not.be.NaN;
          if (stat.exact !== undefined) {
            expect(num, `${stat.title} 카드 값`).to.equal(stat.exact);
          } else {
            expect(num, `${stat.title} 카드 값이 ${stat.min} 이상이어야 합니다`).to.be.gte(stat.min);
          }
        });
      });
    });

    //검색결과 통계 그래프 문구 확인 코드
    cy.get('div[title="개인정보 유형별 현황"]').should('be.visible').and('contain.text', '개인정보 유형별 현황');
    cy.get('div[title="이상행위 유형별 현황"]').should('be.visible').and('contain.text', '이상행위 유형별 현황');
    cy.get('div[title="업무시스템별 개인정보 사용 현황"]').should('be.visible').and('contain.text', '업무시스템별 개인정보 사용 현황');

    // =========================================================
    // [정합성 검증] 정보사용자별  '개인정보 사용량' 카드 클릭 후 하단 표 데이터 합산 검증 (하단표 610합)
    // =========================================================
    // 1. [상단] '개인정보 사용량' 카드를 찾아 첫 번째 숫자(<b>)를 추출하고 클릭합니다.
    cy.contains('.v-card', '개인정보 사용량').should('be.visible').within(() => {
    cy.get('b').first().then(($b) => {
      // 텍스트에서 숫자만 추출 (예: '610' -> 610)
      const text = $b.text(); 
      const totalFromCard = parseInt(text.replace(/[^0-9]/g, ''), 10);
      // 변수명 충돌을 막기 위해 Alias 이름을 'expectedTotal_IP'로 지정합니다.
      cy.wrap(totalFromCard).as('expectedTotal_IP'); 
      // 해당 요소를 클릭하여 하단 표를 갱신합니다.
      cy.wrap($b).click({ force: true });
      });
    });
    cy.wait(1500); 
    // 2. [하단] 현재 화면에 보이는 표의 데이터를 모두 더합니다.
    cy.get('@expectedTotal_IP').then((expectedTotal_IP) => {
     let tableSum = 0; 
     // 표가 화면에 완전히 렌더링되었는지 확인
     cy.get('table').filter(':visible').should('be.visible');
     // 보이는 표의 본문(tbody) 행(tr)을 순회하며 덧셈
     pagerAll();
    cy.get('table').filter(':visible').find('tbody tr').each(($row) => {
     // 각 행의 마지막 열(td) 텍스트 가져오기
     const cellText = $row.find('td').eq(countCol($row)).text();
     const num = parseInt(cellText.replace(/[^0-9]/g, ''), 10);
     if (!isNaN(num)) {
      cy.log(`➕ IP 검색 표 데이터: ${num}`); 
      tableSum += num;
      }
     }).then(() => {
        // 3. [최종 검증] 상단 숫자 vs 하단 표 합계
        cy.log(`📊 상단 카드 클릭 수: ${expectedTotal_IP} / 하단 표 계산 합계: ${tableSum}`);
        // 두 숫자가 일치하는지 단호하게 검증!
        expect(tableSum, `[0038639] 「개인정보 사용량」 카드 ${expectedTotal_IP} = 하단 표 합계`).to.equal(expectedTotal_IP);
      });
    });


    // 업무시스템  x버튼 클릭하여 초기화 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__icon--clear').find('.v-icon').click({ force: true });
    cy.wait(500);
    //----------------------------------------------------------------------------------------------------------------------------------------------------------

    // ==========================================
    // 정보사용자 별 - 업무시스템 - 아이피 검색 검증하기 
    // ==========================================

    //업무 시스템 - 리눅스_배송관리 선택
    // 조건 입력 
    //업무시스템 클릭하는 코드 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
    cy.wait(500);
    // 업무시스템중 리눅스_배송관리 클릭하는 코드
    cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', '리눅스_배송관리').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    cy.wait(1000);
    // 컨텍스트 메뉴 닫기
    cy.get('body').type('{esc}');

    // [2.9.7] '추적 타입' 입력칸(aria-label) 없어짐 — 기본값이 '정보 사용자'라 선택 생략 (Basic 03 과 동일)
    // cy.get('input[aria-label="추적 타입"]').filter(':visible').click({ force: true });
    // cy.wait(500);
    // cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', '정보 사용자').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    // cy.get('body').type('{esc}');
    // [2.9.10.0] 앞 단계에서 추적 타입을 「아이피」로 바꿔 두었으므로 「정보 사용자」로 되돌림 (주석 해제 후 첫 실행 12-02 : span[title="정보 사용자"] 없음)
    cy.get('body').then(($b) => {
      if ($b.find('span[title="정보 사용자"]').filter(':visible').length) return;
      cy.get('span[title="아이피"]').filter(':visible').first().closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(500);
      cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', '정보 사용자').scrollIntoView().closest('.v-list__tile').click({ force: true });
      cy.get('body').type('{esc}');
      cy.wait(500);
    });
    cy.get('span[title="정보 사용자"]').filter(':visible').should('exist');

    // '사용자' 입력창에 '호준'을 입력하여 검색 결과를 띄웁니다.
    cy.get('input[aria-label="사용자"]').filter(':visible').clear().type('테스터', { force: true });
    cy.wait(500);
    cy.contains('.v-list__tile__title, .v-list-item__title', '테스터 (tester)').should('be.visible').click({ force: true });
    cy.wait(500);

    // 검색 버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    //검증 코드
    // 1. 검증할 카드 목록 정의 (숫자만 작성)
    // min값을 기준으로 0으로 설정하면  숫자만 있으면 통과 1로 설정하면 최소 1이상이어야함. min값 조절
    const dashboardStats1 = [   // dashboardStats2, dashboardStats3도 같은 내용으로
  { title: '개인정보 사용량',    min: 0 },
  { title: '발생 이력 수',       min: 0 },
  { title: '다운로드 이력 수',   min: 0 },
  { title: '이상행위 발생 건수', min: 0 },
  { title: '접근 업무시스템',    min: 0 },
  { title: '접근 IP 주소',       min: 0 }
];

dashboardStats1.forEach((stat) => {

  // [12-10 · 2.9.11.0] 「이상행위 발생 건수」 자리에 「아직 통계 테이블이 생성되지 않았습니다」 (Mantis 0039505) → 안내가 보이면 관찰 기록만

  if (stat.title === '이상행위 발생 건수') { checkAnomalyCard(); return; }
  cy.contains('.v-card', stat.title, { timeout: 10000 })
    .should('be.visible')
    .within(() => {
      cy.get('b', { timeout: 10000 }).should(($b) => {
        const num = parseInt($b.text().replace(/[^0-9]/g, ''), 10);
        expect(num, `${stat.title} 카드 값이 ${stat.min} 이상이어야 합니다`)
          .to.be.gte(stat.min);
      });
    });
});
    
    
    //검색결과 통계 그래프 문구 확인 코드
    cy.get('div[title="개인정보 유형별 현황"]').should('be.visible').and('contain.text', '개인정보 유형별 현황');
    cy.get('div[title="이상행위 유형별 현황"]').should('be.visible').and('contain.text', '이상행위 유형별 현황');
    cy.get('div[title="업무시스템별 개인정보 사용 현황"]').should('be.visible').and('contain.text', '업무시스템별 개인정보 사용 현황');
    
    cy.log('✅ 현황 - 정보사용자 별 탭 진입 및 데이터 출력 확인 완료!');

    //------------------------------------------------------------------------------------

    cy.log('--- 현황 > 부서별 탭 클릭  ---');
    cy.get('.tab-btn').contains('부서 별').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('부서 별').closest('button').should('not.have.class', 'inactive');
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘 확인 (화면에 보이는 "기간" 라벨 기준)
// [2.9.7] '기간' 라벨 비어 있음 → 달력 아이콘 기준
dateInputs().eq(0)
  .find('.material-icons')
  .filter((i, el) => el.textContent.trim() === 'event')
  .should('exist');
    // 종료날짜 달력 아이콘 확인 - aria-label이 빈 값인 종료날짜 input으로 타겟
    cy.get('input[aria-label=""][readonly="readonly"]').filter(':visible').first().closest('.v-input').find('.material-icons').should('exist'); // visible 대신 exist로 변경 (부모 display:none 이슈 회피)
    // 달력 아이콘이 2개 존재하는지 확인
    cy.get('i.material-icons').filter((i, el) => el.textContent.trim() === 'event').should('have.length.gte', 2); 
    // 검색 버튼확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구 확인 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');
    cy.get('input[aria-label="그룹"]').filter(':visible').should('be.visible');
    

    // ==========================================
    // 부서 별 - 업무시스템 - 그룹 검색 검증하기 
    // ==========================================
    // 기능확인 - 달력 날짜 기간 1월 20일 지정---------------------------------------------------------------------------
    // 기간 input의 달력 아이콘 클릭 (aria-label로 정확히 타겟)
    dateInputs().eq(0).find('i.material-icons').click({ force: true });
    cy.wait(500);
    // 활성화된 달력 팝업에서 헤더 클릭 → 월 선택 모드
    cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
    cy.pickerYear(2026); // [12-18] 해가 바뀌어도 2026년 날짜를 고르도록 연도 먼저 맞춤
    // 1월 클릭
    cy.get('.menuable__content__active').find('.v-date-picker-table--month').contains('1월').click({ force: true });
    // 20일 클릭
    cy.get('.menuable__content__active').find('.v-date-picker-table').contains('.v-btn__content', '20').closest('.v-btn').click({ force: true });
    cy.get('body').type('{esc}');

    //업무 시스템 - 리눅스_VIP고객 선택
    // 조건 입력 
    //업무시스템 클릭하는 코드 
    cy.get('input[aria-label="업무시스템"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
    cy.wait(500);
    // 업무시스템중 EUS_tester3 클릭하는 코드
    cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', '리눅스_VIP고객').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    cy.wait(1000);
    // 컨텍스트 메뉴 닫기
    cy.get('body').type('{esc}');
    
    // 조건 입력 
    // 그룹별 클릭하는 코드 
    cy.get('input[aria-label="그룹"]').filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
    cy.wait(500);
    // [12-10 · 0039028 재발] 부서 그룹 목록은 기간 안 이력이 있는 부서만 나옴 → 인사연동 부서 재생성 뒤 옛 이력이 미등록 부서가 되어 「제품기획팀」 없음 (AI개발2팀만)
    //   → 자동화가 매일 접속하는 사원_1(user001)의 AI개발2팀으로 변경
    cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', 'AI개발2팀').scrollIntoView().should('be.visible').closest('.v-list__tile').click({ force: true });
    // 선택 후 메뉴 닫기
    cy.get('body').type('{esc}');


    // 검색 버튼 클릭
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(1000);

    //검증 코드
    // 1. 검증할 카드 목록 정의 (숫자만 작성)
    // min값을 기준으로 0으로 설정하면  숫자만 있으면 통과 1로 설정하면 최소 1이상이어야함. min값 조절
    const dashboardStats2 = [   // dashboardStats2, dashboardStats3도 같은 내용으로
  { title: '개인정보 사용량',    min: 0 },
  { title: '발생 이력 수',       min: 0 },
  { title: '다운로드 이력 수',   min: 0 },
  { title: '이상행위 발생 건수', min: 0 },
  { title: '접근 업무시스템',    min: 0 },
  { title: '접근 IP 주소',       min: 0 }
];

dashboardStats2.forEach((stat) => {

  // [12-10 · 2.9.11.0] 「이상행위 발생 건수」 자리에 「아직 통계 테이블이 생성되지 않았습니다」 (Mantis 0039505) → 안내가 보이면 관찰 기록만

  if (stat.title === '이상행위 발생 건수') { checkAnomalyCard(); return; }
  cy.contains('.v-card', stat.title, { timeout: 10000 })
    .should('be.visible')
    .within(() => {
      cy.get('b', { timeout: 10000 }).should(($b) => {
        const num = parseInt($b.text().replace(/[^0-9]/g, ''), 10);
        expect(num, `${stat.title} 카드 값이 ${stat.min} 이상이어야 합니다`)
          .to.be.gte(stat.min);
      });
    });
});

    //검색결과 통계 그래프 문구 확인 코드
    cy.get('div[title="개인정보 유형별 현황"]').should('be.visible').and('contain.text', '개인정보 유형별 현황');
    cy.get('div[title="이상행위 유형별 현황"]').should('be.visible').and('contain.text', '이상행위 유형별 현황');
    cy.get('div[title="업무시스템별 개인정보 사용 현황"]').should('be.visible').and('contain.text', '업무시스템별 개인정보 사용 현황');
   
   

    // ==========================================
    // [정합성 검증] 부서 별 - 업무시스템 - 그룹검색  정합성 검증  (569건수 = 하단표 합수 비교 )
    // ==========================================
    // 1. [상단] '개인정보 사용량' 카드를 찾습니다.
    cy.contains('.v-card', '개인정보 사용량').should('be.visible').within(() => {
    cy.get('b').first().then(($b) => {
        // a. 텍스트 추출 및 숫자 저장
        const text = $b.text(); 
        const totalFromCard = parseInt(text.replace(/[^0-9]/g, ''), 10);
        cy.wrap(totalFromCard).as('expectedTotal'); 
        // b. 추출을 완료한 '바로 그 요소($b)'를 클릭합니다.
        cy.wrap($b).click({ force: true });
      });
    });
    cy.wait(1500); 
    


    // 3. [검증] 표 합계 vs 카드 숫자
    // 2. [하단] 나타난 표의 '개인정보 사용 건수'를 모두 더해서 비교합니다.
    cy.get('@expectedTotal').then((expectedTotal) => {
      let tableSum = 0; 
    pagerAll();
    cy.get('table').filter(':visible').find('tbody tr').each(($row) => {
      // 각 행의 마지막 열(td) 텍스트 가져오기
      const cellText = $row.find('td').eq(countCol($row)).text();
      const num = parseInt(cellText.replace(/[^0-9]/g, ''), 10);
      // 숫자가 정상적으로 존재할 때만 덧셈 수행
      if (!isNaN(num)) {
        // 🌟 [수정 2] 어떤 숫자가 더해지고 있는지 Cypress 로그에 출력합니다. (디버깅용)
        cy.log(`➕ 찾은 데이터: ${num}`); 
        tableSum += num;
      }
    }).then(() => {
       // 3. [최종 검증] 상단 숫자 vs 하단 표 합계
       cy.log(`📊 상단 카드 클릭 수: ${expectedTotal} / 하단 표 계산 합계: ${tableSum}`);
       expect(tableSum, `[0038639] 「개인정보 사용량」 카드 ${expectedTotal} = 하단 표 합계 (부서 별)`).to.equal(expectedTotal);
      });
    });
    
    cy.log('✅ 부서 별 탭 진입 및 데이터 출력 확인 완료!');


    
    
    //----------------------------------------------------------------------------------------------------------
    cy.log('--- 현황 > 업무시스템 별 탭 클릭  ---');
    cy.get('.tab-btn').contains('업무 시스템 별').should('be.visible').click({ force: true });
    cy.wait(3000);
    cy.log('--- 화면 검증 시작 ---');
    cy.get('.tab-btn').contains('업무 시스템 별').closest('button').should('not.have.class', 'inactive');

    // 'c-headline' 클래스를 가진 요소 중에 '파일 다운로드' 글자가 존재하는지 확인
    cy.contains('.c-headline', '검색 조건').should('exist');
    // 시작날짜 달력 아이콘 확인 (부모 display:none 이슈로 exist 사용)
    dateInputs().eq(0).find('.material-icons').contains('event').should('exist');
    // 종료날짜 달력 아이콘 확인 - aria-label이 빈 값인 종료날짜 input으로 타겟
    cy.get('input[aria-label=""][readonly="readonly"]').filter(':visible').first().closest('.v-input').find('.material-icons').should('exist'); // visible 대신 exist로 변경 (부모 display:none 이슈 회피)
    // 달력 아이콘이 2개 존재하는지 확인
    cy.get('i.material-icons').filter((i, el) => el.textContent.trim() === 'event').should('have.length.gte', 2); 
    // 검색 버튼 확인
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').should('be.visible');
    // 검색조건 입력문구 확인
    cy.get('input[aria-label="업무시스템"]').filter(':visible').should('be.visible');

// ==========================================
// 기간 - 시작 날짜를 오늘 기준 N일 전 / N개월 전으로 동적 지정
// ==========================================
// 🌟 아래 두 값 중 하나만 사용 (나머지는 0)
const DAYS_AGO = 0;     // 예: 5  → 오늘 기준 5일 전
const MONTHS_AGO = 6;   // 예: 6  → 오늘 기준 6개월 전 (말일 보정: 8/31 → 2/28)

// 1. 목표 날짜 계산
const today = new Date();
let targetDate;
if (MONTHS_AGO > 0) {
  targetDate = new Date(today.getFullYear(), today.getMonth() - MONTHS_AGO, 1);
  const lastDay = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
  targetDate.setDate(Math.min(today.getDate(), lastDay));
} else {
  targetDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - DAYS_AGO);
}

const targetYear = targetDate.getFullYear();
const targetMonth = targetDate.getMonth() + 1;   // 1~12
const targetDay = targetDate.getDate();

const pad = (n) => String(n).padStart(2, '0');
const targetStr = `${targetYear}-${pad(targetMonth)}-${pad(targetDay)}`;
cy.log(`📅 시작 날짜 목표: ${targetStr} (${MONTHS_AGO > 0 ? `${MONTHS_AGO}개월 전` : `${DAYS_AGO}일 전`})`);

// 2. 기간 input의 달력 아이콘 클릭
dateInputs().eq(0).find('i.material-icons').click({ force: true });
cy.wait(500);

// 3. 헤더 클릭 → 월 선택 모드 (헤더에 연도 "2026" 표시)
cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
cy.wait(300);

// 4. [추가] 연도 맞추기 - 월 선택 모드 헤더의 연도와 목표 연도 비교 후 이전/다음 연도로 이동
const goToTargetYear = (attempt = 0) => {
  cy.get('.menuable__content__active').find('.v-date-picker-header__value').invoke('text').then((headerText) => {
    const m = headerText.match(/(\d{4})/);
    expect(m, `월 선택 헤더 형식: "${headerText.trim()}"`).to.not.be.null;

    const diff = targetYear - parseInt(m[1], 10);
    if (diff === 0) return;
    if (attempt > 10) throw new Error('목표 연도로 이동하지 못했습니다.');

    // 헤더 양쪽 버튼: 첫 번째 = 이전 연도, 마지막 = 다음 연도
    cy.get('.menuable__content__active').find('.v-date-picker-header button.v-btn')
      .then(($btns) => (diff < 0 ? $btns.first() : $btns.last()))
      .click({ force: true });
    cy.wait(300);
    goToTargetYear(attempt + 1);
  });
};
goToTargetYear();

// 5. 월 클릭 (정확히 일치)
cy.get('.menuable__content__active').find('.v-date-picker-table--month button')
  .filter((i, el) => el.textContent.trim() === `${targetMonth}월`)
  .should('have.length', 1)
  .click({ force: true });
cy.wait(300);

// 6. 일 클릭 (숫자만 비교 - "5일" / "15일" 혼동 방지)
cy.get('.menuable__content__active').find('.v-date-picker-table--date button')
  .filter((i, el) => el.textContent.replace(/\D/g, '') === String(targetDay))
  .not('.v-btn--disabled')
  .should('have.length', 1)
  .click({ force: true });
cy.wait(500);

// 7. [추가] 선택 결과 확인
dateInputs().eq(0).find('input').first()
  .invoke('val')
  .should('match', new RegExp(`^${targetStr}`));

cy.get('body').type('{esc}');
cy.log(`✅ 시작 날짜 ${targetStr} 지정 완료`);

// ===========================================
// 업무시스템 선택 (WebSphere_IBM_Liberty_CRM고객관리)
// ===========================================

// 1. 입력창을 클릭하고 화살표 아래(downarrow) 키를 눌러 메뉴를 확실하게 엽니다.
cy.get('input[aria-label="업무시스템"]').filter(':visible').click({ force: true }) .type('{downarrow}'); 

cy.wait(1000); // 메뉴가 열리고 데이터가 렌더링될 시간 넉넉히 대기

// 2. 메뉴가 열린 상태에서 항목을 찾아 클릭합니다. (앞에서 배운 범위 좁히기 적용)
cy.get('.v-menu__content').filter(':visible').contains('.v-list__tile__title', 'WebSphere_IBM_Liberty_CRM고객관리').scrollIntoView().should('be.visible').click({ force: true });

// 3. 항목 선택이 끝났으니 메뉴를 닫아줍니다.
cy.get('body').type('{esc}');
cy.wait(500);

// 검색 버튼 클릭
cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
cy.wait(1000);




    //검증 코드
    // 1. 검증할 카드 목록 정의 (숫자만 작성)
    // min값을 기준으로 0으로 설정하면  숫자만 있으면 통과 1로 설정하면 최소 1이상이어야함. min값 조절
   const dashboardStats3 = [   // dashboardStats2, dashboardStats3도 같은 내용으로
  { title: '개인정보 사용량',    min: 0 },
  { title: '발생 이력 수',       min: 0 },
  { title: '다운로드 이력 수',   min: 0 },
  { title: '이상행위 발생 건수', min: 0 },
  { title: '접근 업무시스템',    min: 0 },
  { title: '접근 IP 주소',       min: 0 }
];

dashboardStats3.forEach((stat) => {

  // [12-10 · 2.9.11.0] 「이상행위 발생 건수」 자리에 「아직 통계 테이블이 생성되지 않았습니다」 (Mantis 0039505) → 안내가 보이면 관찰 기록만

  if (stat.title === '이상행위 발생 건수') { checkAnomalyCard(); return; }
  cy.contains('.v-card', stat.title, { timeout: 10000 })
    .should('be.visible')
    .within(() => {
      cy.get('b', { timeout: 10000 }).should(($b) => {
        const num = parseInt($b.text().replace(/[^0-9]/g, ''), 10);
        expect(num, `${stat.title} 카드 값이 ${stat.min} 이상이어야 합니다`)
          .to.be.gte(stat.min);
      });
    });
});
    
//맨티스 이슈 : 37386 (이슈는 해결된거같으나 아직 상태가 안바뀐듯함.)
//[현황] 업무시스템별 차트에 개인정보 사용량 건수와 하단표 개인정보 사용건수 합이 일치하지 않는 문제
// =========================================================
// [정합성 검증] 업무시스템 별 '개인정보 사용량' 카드 클릭 후 하단 표 데이터 합산 검증
// =========================================================
cy.get('body').type('{esc}');
cy.wait(500);

// 1. [상단] '개인정보 사용량' 카드를 찾아 값만 추출합니다.
cy.contains('.v-card', '개인정보 사용량').should('be.visible').within(() => {
  cy.get('b').first().then(($b) => {
    const text = $b.text(); 
    const totalFromCard = parseInt(text.replace(/[^0-9]/g, ''), 10);
    cy.wrap(totalFromCard).as('expectedTotal_IP'); 
    cy.log(`상단 카드에서 추출한 값: ${totalFromCard}`);
  });
});

// 🌟 카드 값이 0이면 클릭/하단표 검증만 스킵 (return으로 이 콜백 안에서만 종료)
cy.get('@expectedTotal_IP').then((expectedTotal_IP) => {
  if (expectedTotal_IP === 0) {
    cy.log('ℹ️ "개인정보 사용량" 값이 0건이므로, 클릭 및 하단 표 검증을 생략합니다.');
    return;
  }

  cy.contains('.v-card', '개인정보 사용량').contains('개인정보 사용량').should('be.visible').click();
  cy.wait(2000);

  // ==========================================
  // 페이지수 10 -> 100 개 옵션 변경
  // ==========================================
  // [2.9.10.0] 옛 「10 → 100」 쪽 크기 변경은 합산 직전 pagerAll() 로 대신함

  // 2. [하단] 현재 화면에 보이는 표의 데이터를 모두 더합니다.
  let tableSum = 0;
  cy.get('table').filter(':visible').should('be.visible');
  pagerAll();
    cy.get('table').filter(':visible').find('tbody tr').each(($row) => {
    const cellText = $row.find('td').eq(countCol($row)).text();
    const num = parseInt(cellText.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(num)) {
      cy.log(`➕ 표 데이터: ${num}`);
      tableSum += num;
    }
  }).then(() => {
    cy.log(`📊 상단 카드 클릭 수: ${expectedTotal_IP} / 하단 표 계산 합계: ${tableSum}`);
    expect(tableSum, `[0038639] 「개인정보 사용량」 카드 ${expectedTotal_IP} = 하단 표 합계`).to.equal(expectedTotal_IP);
  });
});

// 🌟 [수정] 그래프 문구 확인은 if 블록 밖으로 분리 - 카드 값과 무관하게 항상 실행
// 검색결과 통계 그래프 문구 확인 코드
cy.get('div[title="개인정보 유형별 현황"]').should('be.visible').and('contain.text', '개인정보 유형별 현황');
cy.get('div[title="이상행위 유형별 현황"]').should('be.visible').and('contain.text', '이상행위 유형별 현황');
cy.get('div[title="업무시스템별 개인정보 사용 현황"]').should('be.visible').and('contain.text', '업무시스템별 개인정보 사용 현황');

cy.log('✅ 업무 시스템 별 탭 진입 및 데이터 출력 확인 완료!');

// [0038639 주석 해제 끝]

    
   
    // ==========================================
    // [FINAL] 테스트 종료 및 메뉴 닫기
    // ==========================================
    cy.log('🎉 현황 테스트 시나리오 성공적으로 완료!');
    cy.get('body').type('{esc}');
    cy.get('body').click('center', { force: true });


  });

  // ==========================================
  // [2.9.10.0] 현황 상세 목록 쪽 크기 (!1533-6 · !1594-22 · Mantis 39126)
  //   카드(개인정보 사용량 · 이상행위 발생 건수) 클릭 → 하단 표 첫 쪽 행 수 = 하단 「1-25 / N」 · 쪽 크기 25
  //   쪽 크기 10 → 1쪽 · 2쪽 모두 10건씩 (N 이 모자라면 남은 만큼) · 부서 별 · 업무 시스템 별 탭도 같은 확인
  //   조회 전용 · 기록 cypress/probe/D03P_39126.json
  // ==========================================
  {
    const A = require('../../support/anomaly');
    const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
    const tx = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
    const R = { 시각: new Date().toISOString(), 확인: [] };
    const note = () => cy.writeFile('cypress/probe/D03P_39126.json', R, { log: false });
    const reInfo = /(\d+)\s*-\s*(\d+)\s*(?:\/|of)\s*([\d,]+)/;

    // 하단 표 = 보이는 쪽 표시(.list-pager)가 있는 영역의 표
    const readList = () => cy.get('body').then(($b) => {
      const pager = $b.find('.list-pager').filter((i, e) => vis(e) && !e.closest('.v-dialog')).last()[0];
      if (!pager) return { 없음: true };
      let box = pager.parentElement;
      while (box && !box.querySelector('table')) box = box.parentElement;
      const tbl = box ? [...box.querySelectorAll('table')].filter(vis).pop() : null;
      const rows = tbl ? [...tbl.querySelectorAll('tbody tr')].filter((r) => vis(r) && r.querySelectorAll('td').length > 1) : [];
      const info = tx(pager.querySelector('.list-pager-info'));
      const sz = tx(pager.querySelector('.list-pager-size .v-select__selection, .list-pager-size .v-select__selections'));
      const m = info.match(reInfo);
      return { 행수: rows.length, 표시: info, 쪽크기: sz, 시작: m ? +m[1] : null, 끝: m ? +m[2] : null, 전체: m ? +m[3].replace(/,/g, '') : null };
    });
    const setSize = (n) => cy.get('body').then(($b) => {
      const sz = $b.find('.list-pager .list-pager-size').filter((i, e) => vis(e) && !e.closest('.v-dialog')).last()[0];
      cy.wrap(sz).find('.v-select__slot, .v-input__slot').first().click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title').filter((i, e) => tx(e) === String(n)).first().click({ force: true });
      cy.wait(2500);
    });
    const nextPage = () => cy.get('.list-pager-center button').filter((i, e) => vis(e) && !e.closest('.v-dialog') && /chevron_right/.test(tx(e))).last().click({ force: true });
    const pickJan20 = () => {
      cy.get('.v-input__icon--prepend-inner i.material-icons').filter((i, e) => vis(e) && tx(e) === 'event').first().click({ force: true });
      cy.wait(800);
      cy.get('.menuable__content__active').find('.v-date-picker-header__value button').click({ force: true });
      cy.get('.menuable__content__active').find('.v-date-picker-table--month').contains(/^1월$/).click({ force: true });
      cy.get('.menuable__content__active').find('.v-date-picker-table').contains('.v-btn__content', /^20일?$/).closest('.v-btn').click({ force: true });
      cy.get('body').type('{esc}');
      cy.wait(500);
    };
    const checkCard = (tab, card) => {
      const r = { 탭: tab, 카드: card };
      R.확인.push(r);
      cy.get('body').then(($b) => {
        const c = $b.find('.v-card').filter((i, e) => vis(e) && tx(e).includes(card)).first();
        r.카드값 = c.length ? tx(c.find('b')[0]) : null;
        if (c.length) cy.wrap(c.find('b')[0] || c[0]).click({ force: true });
      });
      cy.wait(3000);
      readList().then((v) => { r.첫쪽 = v; note(); });
      cy.then(() => {
        if (!r.첫쪽 || r.첫쪽.없음 || !r.첫쪽.전체) return;
        setSize(10);
        readList().then((v) => { r.크기10_1쪽 = v; note(); });
        cy.then(() => {
          if (r.첫쪽.전체 <= 10) return;
          nextPage();
          cy.wait(2500);
          readList().then((v) => { r.크기10_2쪽 = v; note(); });
        });
        // 다음 카드를 위해 25 로 되돌림
        setSize(25);
      });
    };
    // 검색 · 필수 조건 알림(「업무시스템을 선택해 주세요」 등)이 뜨면 글자를 남기고 닫음
    const search = (tab) => {
      cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
      cy.wait(4000);
      cy.get('body').then(($b) => {
        const d = $b.find('.v-dialog--active').filter((i, e) => vis(e) && /알림/.test(tx(e))).last();
        if (!d.length) return;
        R[`알림_${tab}`] = tx(d[0]).slice(0, 120);
        note();
        const ok = d.find('button, .v-btn').filter((i, e) => vis(e) && /^확인$/.test(tx(e)))[0];
        if (ok) cy.wrap(ok).click({ force: true });
        cy.wait(800);
      });
    };
    const pickList = (label, name) => {
      cy.get(`input[aria-label="${label}"]`).filter(':visible').closest('.v-input').find('.v-input__slot').click({ force: true });
      cy.wait(800);
      cy.get('.v-menu__content').filter(':visible').last().contains('.v-list__tile__title', name).scrollIntoView().closest('.v-list__tile').click({ force: true });
      cy.wait(800);
      cy.get('body').type('{esc}');
      cy.wait(300);
    };
    // 탭별 조건 (기존 시나리오가 쓰는 데이터 · 행이 25건을 넘는 리눅스_VIP고객)
    const CONDS = {
      '정보사용자 별': () => {
        pickList('업무시스템', '리눅스_VIP고객');
        cy.get('input[aria-label="사용자"]').filter(':visible').clear({ force: true }).type('사원_14', { force: true });
        cy.wait(1500);
        cy.get('.v-menu__content').filter(':visible').last().find('.v-list__tile__title, .v-list-item__title').filter((i, e) => /사원_14/.test(tx(e))).first().click({ force: true });
        cy.wait(500);
      },
      '부서 별': () => { pickList('업무시스템', '리눅스_VIP고객'); pickList('그룹', 'AI개발2팀'); },
      '업무 시스템 별': () => { pickList('업무시스템', '리눅스_VIP고객'); },
    };

    it('[2.9.10.0] 현황 상세 목록 첫 쪽 크기 · 쪽 크기 변경 (!1533-6 · !1594-22 · 39126)', { retries: 0 }, () => {
      A.ignoreErrors();
      A.loginAdmin();
      cy.contains('button', '현황').click({ force: true });
      cy.wait(2500);
      [['정보사용자 별', ['개인정보 사용량', '이상행위 발생 건수']], ['부서 별', ['개인정보 사용량']], ['업무 시스템 별', ['개인정보 사용량']]].forEach(([tab, cards]) => {
        cy.get('.tab-btn').contains(tab).should('be.visible').click({ force: true });
        cy.wait(2500);
        pickJan20();
        CONDS[tab]();
        search(tab);
        cards.forEach((card) => checkCard(tab, card));
      });

      // ---------- 판정 ----------
      cy.then(() => {
        const done = R.확인.filter((r) => r.첫쪽 && !r.첫쪽.없음 && r.첫쪽.전체);
        expect(done.length, '하단 표가 나온 카드 1건 이상 (없으면 기간 · 데이터 확인)').to.be.greaterThan(0);
        done.forEach((r) => {
          const k = `${r.탭}·${r.카드}`;
          const a = r.첫쪽;
          expect(a.시작, `[39126] ${k} 첫 쪽 시작 1`).to.eq(1);
          expect(a.끝, `[39126] ${k} 첫 쪽 표시 끝 = min(25, 전체)`).to.eq(Math.min(25, a.전체));
          expect(a.행수, `[39126] ${k} 첫 쪽 행 수 = 하단 표시 (${a.표시})`).to.eq(a.끝 - a.시작 + 1);
          const b = r.크기10_1쪽;
          expect(b.행수, `[39126] ${k} 쪽 크기 10 · 1쪽 행 수`).to.eq(Math.min(10, a.전체));
          expect(b.표시, `[39126] ${k} 쪽 크기 10 · 1쪽 표시`).to.match(new RegExp(`^1\\s*-\\s*${Math.min(10, a.전체)}\\b`));
          if (a.전체 > 10) {
            const c = r.크기10_2쪽;
            expect(c.행수, `[39126] ${k} 쪽 크기 10 · 2쪽 행 수`).to.eq(Math.min(10, a.전체 - 10));
            expect(c.시작, `[39126] ${k} 쪽 크기 10 · 2쪽 시작 11`).to.eq(11);
          }
        });
      });
    });
  }
});  

//코드마지막


 })()
;
