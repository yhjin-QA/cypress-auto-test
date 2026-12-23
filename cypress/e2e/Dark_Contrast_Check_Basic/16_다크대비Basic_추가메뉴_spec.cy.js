// =====================================================================
// 다크 모드 대비 검사 (Basic) — 다크 검사 기록이 없던 메뉴 2개 (.21)
//   1. 검출 > 개인정보 의심 확정 처리 : 화면에 보이는 위쪽 탭 전체 (안쪽 탭이 있으면 안쪽 탭까지)
//   2. 설정 > 사전 소명 설정
//   화면 · 탭 이동만 함 (저장 · 재처리 · 들여오기 · 삭제 버튼은 누르지 않음)
//   라이트 모드이면 다크 모드로 바꾼 뒤 검사
//   결과 : cypress/reports/contrast/contrast-YYYYMMDD.ndjson
//   비밀번호 : cypress.env.json (LC_PW)
// =====================================================================
import '../../support/contrast';

const A = require('../../support/anomaly');

const t = (e) => (e ? (e.innerText || e.textContent || '') : '').replace(/\s+/g, ' ').trim();
const shown = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);

// 화면 주소 + 탭 이름으로 대비 · 밝은 바탕 검사
const scan = (name) => cy.location('pathname').then((p) => {
  const label = `${p} > ${name}`;
  cy.checkContrast(label, null, { auto: true });
  cy.checkDarkLeaks(label);
});

// 「업무시스템을 선택해주세요」 같은 안내창이 화면을 가리면 닫음 (안내창이 아닌 창은 건드리지 않음)
const closeNotice = () => cy.get('body').then(($b) => {
  const $d = $b.find('.v-dialog--active').filter((i, e) => shown(e)).last();
  if (!$d.length || !/업무시스템/.test(t($d[0])) || !/선택/.test(t($d[0]))) return;
  const ok = $d.find('button').filter((i, e) => shown(e) && t(e) === '확인')[0];
  if (!ok) return;
  cy.log(`ℹ️ 안내창 닫음 : ${t($d[0]).slice(0, 60)}`);
  cy.wrap(ok).click({ force: true });
  cy.wait(1000);
});

const subMenu = (label) => {
  cy.get('.v-list__tile__title').filter((i, e) => shown(e) && t(e) === label).should('have.length.at.least', 1).first().click({ force: true });
  cy.wait(4000);
  closeNotice();
};

// 안쪽 탭(.v-tabs__item)이 둘 이상이면 차례로 열어 검사, 아니면 현재 화면만 검사
const scanWithInnerTabs = (name) => cy.get('body').then(($b) => {
  const inner = [...new Set($b.find('.v-tabs__item').filter((i, e) => shown(e)).toArray().map(t).filter(Boolean))];
  if (inner.length < 2) { scan(name); return; }
  cy.log(`📝 「${name}」 안쪽 탭 : ${inner.join(' · ')}`);
  inner.forEach((label) => {
    const item = () => cy.get('.v-tabs__item').filter((i, e) => shown(e) && t(e) === label).first();
    item().click({ force: true });
    item().should('have.class', 'v-tabs__item--active');
    cy.wait(2000);
    closeNotice();
    scan(`${name} > ${label}`);
  });
});

describe('다크 모드 대비 — 추가 메뉴', () => {
  A.ignoreErrors();

  beforeEach(() => {
    A.loginAdmin();
    cy.ensureDarkTheme();
  });

  it('검출 > 개인정보 의심 확정 처리', function () {
    const MENU = '개인정보 의심 확정 처리';
    cy.contains('button', '검출').filter(':visible').first().click({ force: true });
    cy.get('.v-list__tile__title').filter((i, e) => shown(e) && t(e) === '필터').should('have.length.at.least', 1); // 하위 메뉴가 펼쳐질 때까지
    // [2026-12-23 첫 수행] .21 화면의 검출 하위 메뉴에 이 메뉴가 보이지 않음 → 안 보이면 건너뜀(pending), 메뉴를 켜면 검사
    cy.get('body').then(($b) => {
      const all = $b.find('.v-list__tile__title').filter((i, e) => (e.textContent || '').replace(/\s+/g, ' ').trim() === MENU).toArray();
      const n = all.filter(shown).length;
      cy.writeFile('cypress/probe/B16D_의심확정_메뉴.json', { 시각: new Date().toISOString(), DOM에_있음: all.length, 화면에_보임: n }, { log: false });
      if (!n) cy.log(`⏭ 「${MENU}」 메뉴가 화면에 없음 (DOM ${all.length}개) — 검사 건너뜀`).then(() => this.skip());
    });
    subMenu(MENU);
    cy.get('button.tab-btn', { timeout: 15000 }).filter((i, e) => shown(e)).should('have.length.at.least', 1).then(($t) => {
      const tabs = [...new Set($t.toArray().map(t).filter(Boolean))];
      cy.log(`📝 위쪽 탭 ${tabs.length}개 : ${tabs.join(' · ')}`);
      expect(tabs, '위쪽 탭').to.include('개인정보 의심 식별 처리');
      tabs.forEach((label) => {
        const top = () => cy.get('button.tab-btn').filter((i, e) => shown(e) && t(e) === label).first();
        top().click({ force: true });
        cy.wait(3000);
        closeNotice();
        top().should('not.have.class', 'inactive');
        scanWithInnerTabs(label);
      });
    });
  });

  it('설정 > 사전 소명 설정', () => {
    cy.get('.g-IConfig', { timeout: 15000 }).filter(':visible').first().click({ force: true });
    cy.wait(2000);
    cy.contains('button.side-menu', '설정').should('be.visible').click({ force: true });
    cy.wait(1000);
    subMenu('사전 소명 설정');
    cy.location('pathname').should('include', '/settings/beforeExplanationManagement');
    cy.contains('.c-headline', '소명 사유 설정').should('be.visible');
    scan('사전 소명 설정');
  });
});
