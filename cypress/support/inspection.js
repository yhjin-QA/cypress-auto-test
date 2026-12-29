// ==========================================================================
// 점검 > 점검 대시보드 화면(탭) 5개 공통 helper  (2026-12-29 추가 · 조회 전용)
//   - 확인된 것 : 탭 이름 5개는 12-28 .21(2.9.16.0) 메뉴 감지 결과(cypress/results/menu-result-10.10.54.21.json)에서 가져옴
//                 .71 은 같은 날 「종합 로그 점검」 1개만 감지됨 → 5개 모두 필요한지는 호출하는 쪽에서 정함
//   - 추측인 것 : 화면 본문 영역(MAIN) · 선택된 탭 표시(ACTIVE) 선택자 → 판정에 쓰지 않고 기록만 함
//   - 누르는 것은 메뉴와 탭뿐 (저장 · 추가 · 삭제 · 실행 · 다운로드 버튼은 누르지 않음)
//   결과 : cypress/probe/<기록이름>.json, 화면별 스크린샷
// ==========================================================================
const TABS = [
  { name: '서버 운영 점검', re: /^서버운영점검$/ },
  { name: '종합 로그 점검', re: /^종합로그점검$/ },
  { name: '업무시스템별 로그 현황', re: /^업무시스템별?로그현황$/ },
  { name: '내부 관리 계획 점검', re: /^내부관리계획점검$/ },
  { name: '이상행위 점검', re: /^이상행위점검$/ },
];
// [2026-12-29 결정] 2.9.17.0 은 아래 SHOWN 2개만 보이고 HIDDEN 3개는 숨김
//   숨긴 화면은 2.9 안정화 버전 배포 뒤 개선 버전에서 다시 나올 계획 → 그때 HIDDEN 의 이름을 SHOWN 으로 옮기면 됨
const SHOWN = ['종합 로그 점검', '이상행위 점검'];
const HIDDEN = ['서버 운영 점검', '업무시스템별 로그 현황', '내부 관리 계획 점검'];
const TAB_SEL = 'button.tab-btn, .v-tabs__div, [role="tab"]'; // 메뉴변경감지와 같은 선택자
const MAIN = 'main.v-content, .v-content, main';
const ACTIVE = 'button.tab-btn.active, .v-tabs__item--active, [role="tab"][aria-selected="true"]';

const vis = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
const tx = (e) => ((e && (e.innerText || e.textContent)) || '').replace(/\s+/g, ' ').trim();
const flat = (s) => s.replace(/\s+/g, '');
const uniq = (a) => [...new Set(a.filter(Boolean))];

const findTab = ($b, tab) => $b.find(TAB_SEL).filter((i, e) => vis(e) && tab.re.test(flat(tx(e))))[0];
const mainOf = ($b) => $b.find(MAIN).filter((i, e) => vis(e))[0] || $b[0];

const dump = ($b) => {
  const m = mainOf($b);
  const q = (sel) => [...m.querySelectorAll(sel)].filter(vis);
  const classes = {};
  q('*').forEach((e) => [...e.classList].forEach((c) => { classes[c] = (classes[c] || 0) + 1; }));
  return {
    본문영역: `${m.tagName}.${m.className}`.slice(0, 120),
    경로: tx([...$b.find('.v-breadcrumbs')].filter(vis)[0]),
    탭: uniq([...$b.find(TAB_SEL)].filter(vis).map(tx)),
    선택된탭: uniq([...$b.find(ACTIVE)].filter(vis).map(tx)),
    탭HTML: [...$b.find(TAB_SEL)].filter(vis).slice(0, 8).map((e) => e.outerHTML.slice(0, 250)),
    제목: uniq(q('.c-headline, h1, h2, h3, h4, h5, .v-toolbar__title, .section-header, .v-card__title, .board-title, .kpi-card-caption').map((e) => tx(e).slice(0, 80))).slice(0, 60),
    버튼: uniq(q('button, .v-btn').map((e) => (tx(e) || e.getAttribute('aria-label') || e.title || '').slice(0, 50))).slice(0, 60),
    입력칸: q('input, textarea').map((e) => ({ aria: e.getAttribute('aria-label'), ph: e.placeholder, type: e.type, role: e.getAttribute('role'), 값: (e.value || '').slice(0, 40) })).slice(0, 40),
    라벨: uniq(q('.v-label, label').map(tx)).slice(0, 40),
    표머리: uniq(q('th').map((e) => tx(e).replace(/arrow_upward|arrow_downward/g, '').trim())).slice(0, 60),
    표행수: q('tbody tr').length,
    표첫행: q('tbody tr').slice(0, 3).map((e) => tx(e).slice(0, 300)),
    그림: { svg: q('svg').length, canvas: q('canvas').length },
    글자: (m.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 250),
    클래스: Object.entries(classes).sort((a, b) => b[1] - a[1]).slice(0, 120).map(([c, n]) => `${c}(${n})`),
  };
};

// 도는 표시가 사라질 때까지 최대 left 초 (남아 있어도 멈추지 않고 진행)
const waitLoaded = (left) => cy.get('body', { log: false }).then(($b) => {
  const busy = $b.find('.v-progress-circular, .v-progress-linear--active, .loading').filter((i, e) => vis(e)).length > 0;
  if (!busy || left <= 0) return;
  cy.wait(1000, { log: false });
  waitLoaded(left - 1);
});

const openInspection = () => {
  cy.get('body').type('{esc}');
  cy.contains('button:not(.tab-btn)', '점검').click({ force: true });
  cy.contains('.side-sub-menu-title', '점검 대시보드').should('be.visible').click({ force: true });
  cy.wait(4000);
  waitLoaded(20);
};

// 로그인된 상태에서 호출. judge=true 이면 SHOWN 은 모두 보이고 HIDDEN 은 보이지 않아야 통과 (false 는 보이는 탭을 기록만)
const checkInspectionTabs = ({ record, judge }) => {
  const obs = { 시각: new Date().toISOString(), 대상: '', API: [], 화면: {} };
  const save = () => cy.writeFile(`cypress/probe/${record}.json`, obs, { log: false });
  let now = '첫 화면';
  cy.intercept({ url: /\/logcatch\/api\// }, (req) => {
    const at = now;
    req.continue((res) => {
      obs.API.push({ 화면: at, 상태: res.statusCode, 방법: req.method, 주소: req.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 200) });
    });
  });

  openInspection();
  cy.location('href').then((u) => { obs.대상 = u; });
  // 탭이 하나라도 그려질 때까지 기다림
  cy.get('body', { timeout: 20000 }).should(($b) => {
    expect(TABS.filter((t) => findTab($b, t)).length, '점검 대시보드의 점검 화면 탭 수').to.be.greaterThan(0);
  });
  cy.get('body').then(($b) => {
    obs.화면['0_첫화면'] = dump($b);
    const found = TABS.filter((t) => findTab($b, t));
    const missing = TABS.filter((t) => !findTab($b, t)).map((t) => t.name);
    obs.있는탭 = found.map((t) => t.name);
    obs.없는탭 = missing;
    cy.log(`점검 화면 탭 ${found.length}개 : ${obs.있는탭.join(' / ')}`);
    if (missing.length) cy.log(`⚠️ 없는 탭 : ${missing.join(' / ')}`);
    save();
    cy.screenshot(`${record}_0_첫화면`, { capture: 'viewport', overwrite: true });

    let before = '';
    found.forEach((tab, i) => {
      cy.log(`🚀 점검 대시보드 > ${tab.name}`);
      cy.get('body').then(($b1) => {
        before = tx(mainOf($b1));
        now = tab.name;
        cy.wrap(findTab($b1, tab)).click({ force: true });
      });
      cy.wait(3000);
      waitLoaded(20);
      cy.get('body', { timeout: 15000 }).should(($b2) => {
        const el = findTab($b2, tab);
        expect(!!el, `「${tab.name}」 탭이 화면에 있음`).to.eq(true);
        const m = mainOf($b2);
        // 탭 · 경로 글자를 뺀 본문에 글자나 그림이 있어야 함 (빈 화면이면 실패)
        let rest = tx(m);
        $b2.find(`${TAB_SEL}, .v-breadcrumbs`).filter((k, e) => vis(e)).each((k, e) => { rest = rest.replace(tx(e), ''); });
        const pics = [...m.querySelectorAll('svg, canvas')].filter(vis).length;
        expect(rest.trim().length > 10 || pics > 0, `「${tab.name}」 화면 내용이 비어 있지 않음`).to.eq(true);
        // 첫 탭은 이미 열려 있을 수 있어 두 번째 탭부터 화면이 바뀌었는지 확인
        if (i > 0) expect(tx(m) !== before, `「${tab.name}」 을 누른 뒤 화면 내용이 바뀜`).to.eq(true);
      });
      cy.location('pathname').then((p) => {
        cy.get('body').then(($b3) => { obs.화면[`${i + 1}_${tab.name}`] = { 주소: p, ...dump($b3) }; });
      });
      cy.then(() => save());
      cy.screenshot(`${record}_${i + 1}_${tab.name.replace(/\s/g, '')}`, { capture: 'viewport', overwrite: true });
    });
  });

  // 탭 구성 판정은 보이는 화면을 모두 기록한 뒤 마지막에
  cy.then(() => {
    save();
    const bad = obs.API.filter((a) => a.상태 >= 500);
    if (bad.length) cy.log(`⚠️ API 오류 ${bad.length}건 (관찰) : ${uniq(bad.map((a) => `[${a.화면}] ${a.상태} ${a.주소.split('?')[0]}`)).join(' / ')}`);
    if (judge) {
      expect(SHOWN.filter((n) => !obs.있는탭.includes(n)), '보여야 하는데 없는 점검 화면').to.deep.eq([]);
      expect(HIDDEN.filter((n) => obs.있는탭.includes(n)), '숨김이어야 하는데 보이는 점검 화면 (2.9.17.0)').to.deep.eq([]);
    }
    cy.log('✅ 점검 대시보드 점검 화면 확인 완료');
  });
};

// 「종합 로그 점검」 탭 열기 — 점검 대시보드로 이동한 직후에 호출
//   2.9.16.0 부터 기존 점검 대시보드가 이 탭(/inspectionDashboard/overview)으로 옮겨짐 (12-29 .21 기록)
//   탭이 없는 이전 버전은 그대로 진행
const openOverviewTab = () => {
  const tab = TABS.find((t) => t.name === '종합 로그 점검');
  const searchBox = ($b) => $b.find('.c-headline').filter((i, e) => vis(e) && /검색 조건/.test(tx(e))).length > 0;
  cy.get('body', { timeout: 20000 }).should(($b) => {
    expect(!!findTab($b, tab) || searchBox($b), '「종합 로그 점검」 탭 또는 검색 조건이 보임').to.eq(true);
  });
  cy.get('body').then(($b) => {
    const el = findTab($b, tab);
    if (!el) { cy.log('ℹ️ 점검 화면 탭 없음 (2.9.16.0 이전 구성) — 그대로 진행'); return; }
    cy.wrap(el).click({ force: true });
    cy.location('pathname', { timeout: 15000 }).should('include', '/inspection/inspectionDashboard/overview');
  });
  cy.get('.c-headline', { timeout: 20000 }).filter(':visible').contains('검색 조건').should('be.visible');
  cy.wait(2000);
  waitLoaded(20);
};

// 「종합 로그 점검」 카드 이름 : 2.9.16.0 에서 바뀜 → 이전 이름도 허용 (2.9.17.0 에서 어느 이름인지 미확인)
const LABEL = {
  개인정보접속건수: /^\s*(개인정보 사용량|개인정보 접속 건수)\s*$/,
  접속건수: /^\s*(발생 이력 수|접속 건수)\s*$/,
  경보건수: /^\s*(이상행위 발생 건수|경보 건수)\s*$/,
  접속계정수: /^\s*(정보 사용자|접속 계정 수)\s*$/,
  부서별: /^\s*부서별 개인정보 (사용|접속 건수) TOP 10\s*$/,
  IP별: /^\s*IP주소별 개인정보 (사용|접속 건수) TOP 10\s*$/,
  업무시스템별: /^\s*업무시스템별 개인정보 (사용|접속 건수) 현황\s*$/,
  // 모니터링 대시보드 (12-29 .21 에서 「개인정보 사용량」 → 「개인정보 접속 건수」)
  최근7일: /^\s*최근 7일 개인정보 (사용|접속 건수)\s*$/,
  사용자TOP: /사용자별 개인정보 (사용량|접속 건수) TOP 10/,
  부서TOP: /부서별 개인정보 (사용량|접속 건수) TOP 10/,
  업무TOP: /업무시스템별 개인정보 (사용량|접속 건수) TOP 10/,
  이상행위: /^\s*(이상행위 유형별 현황|정책별 이상행위 TOP ?10)\s*$/,
};

// ---------------- 「이상행위 점검」 화면 (/inspectionDashboard/anomaly) ----------------
//   분석 > 사용자 이상행위 대시보드와 같은 부품(.anomaly-widget-card · .pcpf__btn)을 씀 (12-29 .21 기록)
const BTN = 'button, .v-btn';
const btnsOf = ($b, re) => $b.find(BTN).filter((i, e) => vis(e) && re.test(tx(e)));
const btn = (re) => cy.get(BTN).filter((i, e) => vis(e) && re.test(tx(e))).first();
const cards = () => cy.get('.anomaly-widget-card').filter(':visible');
const periodBtn = () => cy.get('.pcpf__btn').filter(':visible').first();
const pickPeriod = (label) => {
  periodBtn().click({ force: true });
  cy.wait(1000);
  cy.get('.v-menu__content:visible, .menuable__content__active:visible').contains(new RegExp(`^\\s*${label}\\s*$`)).click({ force: true });
  cy.wait(3000);
  periodBtn().should('contain', label);
};

const openAnomalyTab = () => {
  openInspection();
  const tab = TABS.find((t) => t.name === '이상행위 점검');
  cy.get('body', { timeout: 20000 }).should(($b) => expect(!!findTab($b, tab), '「이상행위 점검」 탭이 보임').to.eq(true));
  cy.get('body').then(($b) => cy.wrap(findTab($b, tab)).click({ force: true }));
  cy.location('pathname', { timeout: 15000 }).should('include', '/inspection/inspectionDashboard/anomaly');
  cy.get('.pcpf__btn', { timeout: 30000 }).filter(':visible').should('have.length.at.least', 1);
  cy.wait(3000);
  waitLoaded(20);
};

// 화면 구성 확인 (「이상행위 점검」 이 열린 상태)
//   카드 수는 데이터 · 숨김 설정에 따라 달라지므로 1개 이상인지와, 보이는 카드가 비어 있지 않은지만 판정
const checkAnomalyLayout = () => {
  cy.get('.v-breadcrumbs').filter(':visible').should('contain.text', '이상행위 점검');
  periodBtn().should('contain', '기간');
  cy.contains('.anomaly-dashboard__section-title', '전체 현황').should('be.visible');
  cards().should('have.length.at.least', 1).should(($c) => {
    $c.each((i, e) => {
      const title = tx(e.querySelector('.anomaly-widget-card__title')) || `카드 ${i + 1}`;
      const body = e.querySelector('.anomaly-widget-card__body') || e;
      expect(tx(body).length > 0 || body.querySelectorAll('svg, canvas').length > 0, `「${title}」 카드 내용이 비어 있지 않음`).to.eq(true);
    });
  }).then(($c) => cy.log(`이상행위 점검 카드 ${$c.length}개 : ${$c.toArray().map((e) => tx(e.querySelector('.anomaly-widget-card__title'))).join(' / ')}`));
};

// 기능 확인 : 기간 변경 → 위젯 확대 · 닫기 → 레이아웃 편집 · 취소 (저장 안 함)
const checkAnomalyActions = () => {
  const reqs = [];
  cy.intercept({ method: 'GET', url: /\/api\/v1\/anomaly\/chart-data\/\d+\/_transient/ }, (req) => {
    const u = new URL(req.url);
    reqs.push({ from: u.searchParams.get('from'), to: u.searchParams.get('to') });
  });
  // 기간이 기억될 수 있어 「오늘」에서 시작
  periodBtn().then(($p) => { if (!/오늘/.test(tx($p[0]))) pickPeriod('오늘'); });
  cy.then(() => { reqs.length = 0; });
  pickPeriod('최근 30일');
  cy.wrap(reqs, { timeout: 20000, log: false }).should((r) => {
    expect(r.length, '기간 변경 후 위젯 데이터 재조회').to.be.greaterThan(0);
    const last = r[r.length - 1];
    expect((new Date(last.to) - new Date(last.from)) / 864e5, `「최근 30일」 조회 기간 (${last.from} ~ ${last.to})`).to.eq(29);
  });
  waitLoaded(20);
  checkAnomalyLayout();
  pickPeriod('오늘');

  let title = '';
  cards().filter((i, e) => !!e.querySelector('.anomaly-widget-card__enlarge')).first().then(($c) => {
    title = tx($c[0].querySelector('.anomaly-widget-card__title')).replace(/(visibility(_off)?|zoom_out_map|file_download)/g, '').trim();
    cy.wrap($c.find('.anomaly-widget-card__enlarge').first()).click({ force: true });
  });
  cy.wait(2000);
  cy.get('.v-dialog--active').filter(':visible').last().should(($d) => expect(tx($d[0]), '확대 창 제목').to.include(title))
    .then(($d) => {
      const $x = $d.find('button, .v-btn, i').filter((i, e) => tx(e) === 'close');
      expect($x.length, '확대 창 닫기(close) 버튼').to.be.greaterThan(0);
      cy.wrap($x.first()).click({ force: true });
    });
  cy.wait(1000);
  cy.get('.v-dialog--active:visible').should('not.exist');

  // 「레이아웃 편집」 은 평소 투명이라 크기로 판단 (08_Depth 대시보드와 같은 방식)
  btn(/레이아웃 편집/).click({ force: true });
  cy.wait(1500);
  cy.get('body').should(($b) => ['기본 배치로', '취소', '저장'].forEach((x) => expect(btnsOf($b, new RegExp(`${x}$`)).length, `편집 모드 「${x}」 버튼`).to.be.greaterThan(0)));
  btn(/취소$/).click({ force: true });
  cy.wait(1000);
  cy.get('body').then(($b) => {
    const $ok = $b.find('.v-dialog--active:visible .v-btn:visible').filter((i, e) => /^(확인|예)$/.test(tx(e)));
    if ($ok.length) cy.wrap($ok.last()).click({ force: true });
  });
  cy.get('body').should(($b) => expect(btnsOf($b, /기본 배치로$/).length, '취소 후 편집 모드 종료').to.eq(0));
  cy.log('✅ 이상행위 점검 기능 확인 완료');
};

module.exports = { TABS, SHOWN, HIDDEN, LABEL, openInspection, checkInspectionTabs, openOverviewTab, openAnomalyTab, checkAnomalyLayout, checkAnomalyActions, pickPeriod };
