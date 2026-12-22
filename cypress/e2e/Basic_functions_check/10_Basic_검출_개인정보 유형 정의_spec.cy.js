// ==========================================================================
// [2.9.7 신규] 10_Basic_검출_개인정보 유형 정의
//   검출 > 개인정보 유형 정의 > 개인정보 식별 유형 정의 · 식별 키워드 정의 (조회 · 창 열고 닫기만 — 저장 · 삭제 안 누름)
//   1. 식별 유형 정의
//      - 목록 = 유형 API 건수 · 정보주체 설정 아이콘 수 = API 의 정보주체 수
//      - 유형 명 검색(「주소」) → 요청에 검색어 · 모든 행에 검색어
//      - 「정보주체만 조회」 → 요청 onlyDataSubjectYn=true · 결과가 모두 정보주체
//      - 「삭제된 유형 포함」 → 요청 deleteYn=true · 건수가 같거나 늘어남
//      - 추가(+) 창 열기 → 닫기 → 목록 그대로
//   2. 식별 키워드 정의
//      - 안내 문구(재기동 안내)
//      - 트리 : 묶음 이름 옆 숫자 = 그 아래 항목 수 (전역 · 업무 시스템 · 업무시스템별 폴더)
//      - 키워드 항목 선택 → 오른쪽 「식별 키워드 설정」 의 개인정보 유형이 그 키워드의 유형
//      - 유사 키워드 검색 (기록만)
//   반복 실행 설계 : 조회 · 창 열고 닫기만 → 데이터 바뀌지 않음
//   2.9.7 확인 사항 (probe18, 2026-11-12)
//     - 유형 API : GET /api/v1/privacy-type/types?deleteYn=&onlyDataSubjectYn=&typeNameKeywords= → etcData[{ codeAlias, dataSubjectYn, deleteYn, … }]
//     - 표 보이는 칸 : 유형 명 · 정보주체 설정(아이콘 fa-check-square) · 주체 우선순위 · 활성화 · 등록일시 · 수정일시 · (삭제 fa-trash · 복구 fa-redo)
//       (유형 코드 · 식별 우선순위 칸은 숨김) / 화면 이름은 API codeAlias 와 띄어쓰기가 다를 수 있음 (계좌번호 ↔ 계좌 번호)
//     - 키워드 트리 : vue-treeselect (전역 (1) / 업무 시스템 (8) → 업무시스템_Content-Type 폴더 (2) → 「<유형>_<임의 문자>」 키워드)
//     - 키워드 설정 칸 : 개인정보 유형 · 유형(일치) · 대상(전역 / 업무시스템 지정) · 키워드 값 · 키워드명 자동 등록 · 설명 · 확정 키워드 · 저장
//   2026-11-13 첫 실행
//     - 키워드 트리 위 검색칸에 「(unknown)」 이 보임 (✕ 와 함께) → 기록만 (Mantis 0039003)
//     - 키워드 선택 : 사람이 누르면 설정 칸이 그 키워드로 바뀜(수동 확인) · 자동화는 realClick({ scrollBehavior: false }) 로 선택 (화면 스크롤하는 realClick · mousedown 은 안 먹음) → 설정 칸 대조
//     - 사이트맵 메뉴가 가끔 안 보여 실패 → 화면 주소로 바로 열기 (안 뜨면 메뉴로)
//     - 「키워드 값」 칩이 입력칸 테두리 밖으로 벗어남 (다크 · 라이트 모두) → 위치만 기록 (Mantis 0039004)
//     - 유형 목록은 쪽 표시 대신 행 수로 비교 (쪽당 25행)
//   관찰 기록 : cypress/probe/B10P_관찰.json
//   비밀번호: cypress.env.json (LC_PW)
// ==========================================================================
const A = require('../../support/anomaly');
const KW = '주소';
const PER_PAGE = 25;

const t = (e) => (e ? (e.innerText || '') : '').replace(/\s+/g, ' ').trim();
const shown = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
// [12-22 · 2.9.15.0] 「식별 정규식 정의」 탭을 누른 뒤 자동화에서만 내용이 이전 탭(유형 표)으로 남는 경우가 있음
//   (손으로 누르면 왼쪽 트리 「식별자 패턴 그룹」이 바로 보임 — 윤호 확인) → 트리가 보일 때까지 기다리고, 안 보이면 제자리 새로고침 (최대 2번)
const regexTree = () => /식별자 패턴 그룹|Pattern Korea/.test(Cypress.$('body')[0].innerText || '');
let regexReloads = 0; // 새로고침한 횟수 — 0038693(새로고침 없이 반영) 판정에 영향이 있으므로 기록
const regexProbe = (tag) => cy.then(() => {
  const b = Cypress.$('body')[0];
  const tabs = Cypress.$('.v-btn').filter((i, e) => shown(e) && /정의$/.test(t(e))).toArray().map((e) => `${t(e)}${/active|primary|selected/.test(e.className) ? '(선택)' : ''}`);
  const o = { 시각: new Date().toISOString(), 주소: window.top ? '' : '', 탭: tabs, 머리: Cypress.$('th').filter((i, e) => shown(e)).toArray().map(t).slice(0, 8), 본문앞: (b.innerText || '').replace(/\s+/g, ' ').slice(0, 600) };
  cy.location('href', { log: false }).then((h) => { o.주소 = h; cy.writeFile(`cypress/probe/B10T_정규식탭_${tag}.json`, o, { log: false }); });
});
const clickTab = (label) => cy.get('.v-btn__content').filter((i, e) => shown(e) && t(e) === label).first().click({ force: true });
// 탭 누름 → 10초 기다림 → 안 보이면 ① 첫 탭 「개인정보 식별 유형 정의」 로 갔다가 다시 누름 ② 새로고침 후 첫 탭 → 다시 누름 (기록 : cypress/probe/B10T_정규식탭_*.json)
const openRegexTab = (n = 0) => {
  clickTab('식별 정규식 정의');
  const until = Date.now() + 10000;
  const poll = () => cy.wait(500, { log: false }).then(() => {
    if (regexTree()) return;
    if (Date.now() < until) return poll();
    regexProbe(`${n}`);
    if (n >= 2) throw new Error('「식별 정규식 정의」 탭을 다시 누르고 새로고침한 뒤에도 「식별자 패턴 그룹」 트리가 안 보임 (기록 B10T_정규식탭_*.json)');
    if (n === 1) { regexReloads += 1; cy.log('⚠️ 식별 정규식 정의 내용이 안 바뀜 → 새로고침'); cy.reload(); cy.wait(4000); }
    else cy.log('⚠️ 식별 정규식 정의 내용이 안 바뀜 → 첫 탭으로 갔다가 다시 누름');
    clickTab('개인정보 식별 유형 정의'); cy.wait(2500);
    openRegexTab(n + 1);
  });
  poll();
};
const nos = (s) => String(s || '').replace(/\s+/g, '');

const obs = {};
const note = (k, v) => {
  obs[k] = v;
  cy.log(`📝 ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  cy.writeFile('cypress/probe/B10P_관찰.json', obs, { log: false });
};

// [2026-11-13 09:34 실행] 사이트맵 → 「검출」 → 「개인정보 유형 정의」 메뉴가 안 보여 실패(메뉴 흔들림)
//   → 화면 주소로 바로 열고, 15초 안에 화면이 안 뜨면 그때만 사이트맵 메뉴로
const PAGE = {
  type: { path: '/logcatch/detect/privacyTypeDefinition/detectionType', ready: ($b) => $b.find('table.v-datatable').toArray().some(shown) && $b.find('.v-btn__content').toArray().some((e) => shown(e) && t(e) === '검색') },
  kw: { path: '/logcatch/detect/privacyTypeDefinition/detectionKeywords', ready: ($b) => $b.find('.privacy-keyword-tree-root').toArray().some(shown) }
};
const viaMenu = (tabLabel) => {
  cy.visit('/logcatch/com/siteMap');
  cy.wait(3500);
  cy.contains('button', '검출').click({ force: true });
  cy.wait(2000);
  cy.get('.v-list__tile__title', { timeout: 15000 }).filter(':visible').filter((i, e) => t(e) === '개인정보 유형 정의').first().click({ force: true });
  cy.wait(3500);
  if (tabLabel) {
    cy.get('.v-btn__content').filter(':visible').filter((i, e) => t(e) === tabLabel).first().click({ force: true });
    cy.wait(3000);
  }
};
const go = (tabLabel) => {
  const p = tabLabel === '식별 키워드 정의' ? PAGE.kw : PAGE.type;
  const waitReady = (left) => cy.get('body', { log: false }).then(($b) => {
    if (p.ready($b)) return true;
    if (left <= 0) return false;
    cy.wait(1000, { log: false });
    return waitReady(left - 1);
  });
  cy.visit(p.path);
  cy.wait(2500);
  waitReady(15).then((ok) => {
    if (ok) return;
    note('B10P_화면열기', `${p.path} 바로 열기 15초 안에 안 뜸 → 사이트맵 메뉴`);
    viaMenu(tabLabel);
  });
  cy.get('body', { timeout: 20000 }).should(($b) => expect(p.ready($b), `${tabLabel || '식별 유형 정의'} 화면`).to.eq(true));
  cy.wait(1000);
};

// ---------- 식별 유형 정의 ----------
const decode = (u) => { try { return decodeURIComponent(String(u).replace(/\+/g, ' ')); } catch (e) { return String(u); } };
const typesOf = (x) => (x.response && x.response.body && x.response.body.etcData) || [];
const readTypes = ($b) => {
  const root = $b.find('.v-content__wrap').last()[0] || $b[0];
  const tb = [...root.querySelectorAll('table.v-datatable')].filter(shown)[0];
  const trs = tb ? [...tb.querySelectorAll('tbody tr')].filter((tr) => tr.querySelectorAll('td').length > 1) : [];
  // [2026-11-13 첫 실행] 이 화면 본문 글자에서 「x-y of N」 을 찾으면 1-0 of 0 이 잡힘(23행이 보이는데) → 행 수로 비교, 쪽 표시는 기록만
  const pages = (t(root).match(/\d+\s*-\s*\d+\s*of\s*\d+/g) || []);
  return {
    pages,
    total: trs.length,
    names: trs.map((tr) => t(tr.querySelector('td'))),
    subject: trs.filter((tr) => tr.querySelector('i.fa-check-square')).length,
    rows: trs.length,
    restoreOn: trs.filter((tr) => { const r = tr.querySelector('i.fa-redo'); const b = r && r.closest('button'); return b && !b.disabled; }).map((tr) => t(tr.querySelector('td')))
  };
};
const types = (check) => cy.get('body', { timeout: 20000 }).should(($b) => { if (check) check(readTypes($b)); }).then(($b) => readTypes($b));
const clickSearch = () => {
  cy.get('.v-btn__content').filter((i, e) => shown(e) && t(e) === '검색' && !e.closest('.v-dialog')).first().click({ force: true });
  return cy.wait('@pt', { timeout: 20000 });
};
const toggle = (label) => {
  cy.get('label.v-label').filter((i, e) => shown(e) && t(e) === label).first().click({ force: true });
  cy.wait(500);
};
const switchOn = (label) => cy.get(`input[aria-label="${label}"]`).first().invoke('attr', 'aria-checked');

// ---------- 식별 키워드 트리 ----------
const clean = (s) => String(s || '').replace(/^(folder\s*)+/, '').trim();
const countOf = (s) => { const m = clean(s).match(/\((\d+)\)\s*$/); return m ? Number(m[1]) : null; };
const labelOf = (item) => clean(t(item.querySelector(':scope > .vue-treeselect__option .vue-treeselect__label')));
const kidsOf = (item, level) => [...item.querySelectorAll(`.vue-treeselect__list-item.vue-treeselect__indent-level-${level}`)];

describe('10_Basic_검출_개인정보 유형 정의', () => {
  A.ignoreErrors();

  beforeEach(() => {
    cy.intercept('GET', /\/api\/v1\/privacy-type\/types/).as('pt');
    A.loginAdmin();
  });

  it('식별 유형 정의 — 목록 = API · 유형 명 검색 · 정보주체만 · 삭제된 유형 포함 · 추가 창 (조회만)', { retries: 0 }, () => {
    go();
    cy.wait('@pt', { timeout: 20000 }).then((x) => cy.wrap(typesOf(x), { log: false }).as('base'));
    A.dumpScreen('B10P_1_유형_목록');

    // ---------- 1. 목록 = API ----------
    cy.get('@base').then((base) => types((s) => {
      expect(s.rows, '목록 행 수 = 유형 API 건수 (쪽당 25행)').to.eq(Math.min(PER_PAGE, base.length));
      expect(s.subject, '정보주체 설정 아이콘 수 = API 정보주체 수').to.eq(base.filter((y) => y.dataSubjectYn).length);
    }).then((s) => note('B10P_유형_목록', { 행: s.rows, 정보주체: s.subject, API: base.length, 쪽표시: s.pages })));

    // ---------- 1-1. [0038686 재발 확인] 목록 아래 쪽 표시 = 실제 건수 (예전 결함 : 행이 있어도 「1-0 of 0」) ----------
    //   [12-18 추가] 쪽 표시 칸(.list-pager-info · .v-datatable__actions__pagination)을 읽어 「a-b of N」·「a-b / N」 의 N = 유형 API 건수, b = min(25, N)
    //   (12-18 .21 확인 : 「1-23 / 23」 — 쪽 표시 칸이 없어져도 실패)
    cy.get('@base').then((base) => cy.get('body').then(($b) => {
      const root = $b.find('.v-content__wrap').last()[0] || $b[0];
      const pg = [...root.querySelectorAll('.list-pager-info, .v-datatable__actions__pagination')].filter(shown).map(t).filter(Boolean);
      note('B10P_0038686_쪽표시', pg.length ? pg : '(쪽 표시 칸 없음)');
      expect(pg.length, '[0038686] 목록 아래 쪽 표시 칸').to.be.greaterThan(0);
      const m = pg[0].match(/(\d+)\s*-\s*(\d+)\s*(?:of|\/)\s*(\d+)/);
      expect(m, `쪽 표시 형식 「${pg[0]}」`).to.not.eq(null);
      const [, a, b, n] = m.map(Number);
      note('B10P_0038686_재현', (base.length > 0 && n === 0) ? `재현됨(결함) 「${pg[0]}」 · 실제 ${base.length}건` : '재현 없음(정상)');
      expect(n, `[0038686] 쪽 표시 전체 건수 「${pg[0]}」 = 유형 API 건수`).to.eq(base.length);
      expect(b, `[0038686] 쪽 표시 끝 번호 「${pg[0]}」`).to.eq(Math.min(PER_PAGE, base.length));
      expect(a, '쪽 표시 시작 번호').to.eq(base.length ? 1 : 0);
    }));

    // ---------- 2. 유형 명 검색 ----------
    cy.get('input[aria-label="개인정보 유형 명"]').filter((i, e) => shown(e)).first().clear({ force: true }).type(KW, { force: true, delay: 0 });
    cy.wait(1000);
    clickSearch().then((x) => {
      const res = typesOf(x);
      note('B10P_유형_검색', { 요청: decode(x.request.url).replace(/^https?:\/\/[^/]+/, ''), 결과: res.length });
      expect(decode(x.request.url), '검색 요청에 유형 명').to.include(`typeNameKeywords=${KW}`);
      types((s) => {
        expect(s.rows, `「${KW}」 검색 결과 행 수 = API`).to.eq(Math.min(PER_PAGE, res.length));
        expect(s.rows, `「${KW}」 검색 결과`).to.be.greaterThan(0);
        s.names.forEach((n) => expect(nos(n), `유형 명 「${n}」`).to.include(KW));
      });
    });
    A.dumpScreen('B10P_2_유형_검색');
    // [2026-11-13 두 번째 실행] 지우기만 하면 다음 검색 요청에 「주소」 가 남음 → 지운 뒤 칸을 벗어나고(blur) 잠깐 기다림
    cy.get('input[aria-label="개인정보 유형 명"]').filter((i, e) => shown(e)).first().clear({ force: true }).blur({ force: true });
    cy.wait(1000);

    // ---------- 3. 정보주체만 조회 ----------
    toggle('정보주체만 조회');
    switchOn('정보주체만 조회').should('eq', 'true');
    cy.wait(800);
    clickSearch().then((x) => {
      const res = typesOf(x);
      note('B10P_유형_정보주체만', { 요청: decode(x.request.url).replace(/^https?:\/\/[^/]+/, ''), 결과: res.length });
      expect(decode(x.request.url), '요청 onlyDataSubjectYn').to.include('onlyDataSubjectYn=true');
      expect(decode(x.request.url), '유형 명을 지운 뒤 요청 typeNameKeywords 비어 있음').to.match(/typeNameKeywords=(&|$)/);
      res.forEach((y) => expect(y.dataSubjectYn, `「${y.codeAlias}」 정보주체`).to.eq(true));
      types((s) => {
        expect(s.rows, '정보주체만 결과 행 수 = API').to.eq(Math.min(PER_PAGE, res.length));
        expect(s.subject, '정보주체 아이콘 = 모든 행').to.eq(s.rows);
      });
    });
    toggle('정보주체만 조회');
    switchOn('정보주체만 조회').should('eq', 'false');

    // ---------- 4. 삭제된 유형 포함 ----------
    toggle('삭제된 유형 포함');
    switchOn('삭제된 유형 포함').should('eq', 'true');
    cy.wait(800);
    cy.get('@base').then((base) => clickSearch().then((x) => {
      const res = typesOf(x);
      const deleted = res.filter((y) => y.deleteYn).map((y) => y.codeAlias);
      expect(decode(x.request.url), '요청 deleteYn').to.include('deleteYn=true');
      expect(res.length, '삭제된 유형 포함 건수 ≥ 기본 건수').to.be.at.least(base.length);
      types((s) => expect(s.rows, '삭제 포함 결과 행 수 = API').to.eq(Math.min(PER_PAGE, res.length))).then((s) => {
        note('B10P_유형_삭제포함', { 결과: res.length, 삭제된유형: deleted, 복구버튼_활성: s.restoreOn });
      });
    }));
    A.dumpScreen('B10P_3_유형_삭제포함');
    toggle('삭제된 유형 포함');

    // ---------- 5. 추가(+) 창 → 닫기 ----------
    cy.get('@base').then((base) => {
      cy.get('.grid-add-button').filter((i, e) => shown(e)).first().click({ force: true });
      cy.wait(1500);
      A.dumpScreen('B10P_4_유형_추가창');
      // 추가 화면 모양은 첫 실행에서 확인 (창이면 닫고, 아니면 기록만)
      cy.get('body').then(($b) => {
        const $d = $b.find('.v-dialog--active').filter((i, e) => shown(e)).last();
        if (!$d.length) { note('B10P_유형_추가창', '(창 없음)'); return; }
        note('B10P_유형_추가창', t($d[0]).slice(0, 500));
        const $x = $d.find('button, .v-btn').filter((i, e) => shown(e) && /^(취소|닫기|close)$/.test(t(e)));
        if ($x.length) cy.wrap($x.last()).click({ force: true }); else cy.get('body').type('{esc}', { force: true });
        cy.wait(1200);
        cy.get('body').should(($b2) => expect($b2.find('.v-dialog--active').filter((i, e) => shown(e)).length, '추가 창 닫힘').to.eq(0));
      });
      go();
      cy.wait('@pt', { timeout: 20000 }).then((x) => expect(typesOf(x).length, '추가 창 취소 뒤 유형 수').to.eq(base.length));
    });
  });

  it('식별 키워드 정의 — 안내 · 트리 묶음 숫자 = 항목 수 · 키워드 선택 → 설정 칸 (조회만)', { retries: 0 }, () => {
    go('식별 키워드 정의');
    A.dumpScreen('B10P_5_키워드_처음');

    // 안내 문구
    cy.get('body').should(($b) => expect(t($b[0]), '재기동 안내').to.include('식별 키워드 수정 후 원활한 탐색을 위해 로그캐치 웹 매니저를 재기동해주시기 바랍니다.'));
    // [관찰] 트리 검색칸에 「(unknown)」 이 보이는지 (probe18 HTML 에 들어 있음 — 화면에 보이는지만 기록)
    cy.get('body').then(($b) => {
      const v = $b.find('.privacy-keyword-tree-root .vue-treeselect__single-value').filter((i, e) => shown(e)).toArray().map(t);
      note('B10P_관찰_트리검색칸', v.length ? `${v.join(', ')} (0039003)` : '(안 보임)');
      // [2.9.9.0 해결 반영] Mantis 0039003 (!1486) — 관찰 → 확인 조건
      expect(v.join(' '), '트리 검색칸에 「(unknown)」 없음 (0039003)').to.not.include('(unknown)');
    });

    // ---------- 트리 : 묶음 숫자 = 항목 수 ----------
    cy.get('.privacy-keyword-tree-root .vue-treeselect__list-item.vue-treeselect__indent-level-0', { timeout: 15000 }).should('have.length.at.least', 1).then(($g) => {
      const groups = $g.toArray().map((g) => ({ g, label: labelOf(g) }));
      note('B10P_키워드_묶음', groups.map((x) => x.label));
      expect(groups.map((x) => x.label.replace(/\s*\(\d+\)$/, '')), '트리 묶음').to.include.members(['전역', '업무 시스템']);
      groups.forEach(({ g, label }) => {
        const n = countOf(label);
        const kids = kidsOf(g, 1);
        expect(kids.length, `「${label}」 아래 항목 수`).to.eq(n);
        kids.forEach((k) => {
          const kl = labelOf(k);
          const kn = countOf(kl);
          const leaves = kidsOf(k, 2);
          if (kn !== null) expect(leaves.length, `「${kl}」 아래 키워드 수`).to.eq(kn);
        });
      });
      const empty = groups.flatMap(({ g }) => kidsOf(g, 1)).filter((k) => countOf(labelOf(k)) === null).map((k) => `${labelOf(k)} (키워드 ${kidsOf(k, 2).length})`);
      if (empty.length) note('B10P_키워드_숫자없는폴더', empty);
    });

    // ---------- 키워드 항목 선택 → 설정 칸 ----------
    //   [2026-11-13 수동 확인] 「도로명 주소_b4gk0u」 를 누르면 오른쪽 설정 칸이 그 키워드로 바뀜
    //     개인정보 유형 도로명 주소 · 대상 업무시스템 지정 · 업무 시스템 리눅스_VIP고객 · Content Type NEXACRO_SSV · 키워드 값 (1) 거주지 주소
    //     · 이름 도로명 주소_b4gk0u · 트리 위 검색칸에도 그 이름
    //   자동화에서 보통 realClick 은 화면을 스크롤하며 다른 곳을 누름 → 스크롤 없이 realClick (안 되면 vue-treeselect 가 받는 mousedown)
    //   폴더 이름 「<업무시스템>_<Content Type> (N)」 과 설정 칸의 업무 시스템 · Content Type 을 대조
    const leafSel = '.privacy-keyword-tree-root .vue-treeselect__list-item.vue-treeselect__indent-level-2';
    const nameInput = () => cy.get('input[aria-label="이름"]').filter((i, e) => shown(e)).first();
    const selText = (label) => cy.get(`input[aria-label="${label}"]`).first().parents('.v-select').first().then(($s) => t($s.find('.v-select__selections')[0]));
    cy.get(leafSel).filter((i, e) => shown(e)).first().then(($leaf) => {
      const kid = clean(t($leaf[0].querySelector('label.text-label')));
      const folderItem = $leaf[0].closest('.vue-treeselect__indent-level-1');
      const folder = clean(labelOf(folderItem)).replace(/\s*\(\d+\)$/, '');
      // [2026-11-13 09:34 실행] mousedown 은 안 먹고 realClick({ scrollBehavior: false }) 로 선택됨 → realClick 먼저, 안 되면 mousedown
      cy.get(leafSel).filter((i, e) => shown(e)).first().find('label.text-label').first().realClick({ scrollBehavior: false });
      cy.wait(2500);
      cy.get('body').then(($b) => {
        const v = $b.find('input[aria-label="이름"]').filter((i, e) => shown(e)).val();
        if (v === kid) { note('B10P_키워드_선택방법', 'realClick'); return; }
        cy.get(leafSel).filter((i, e) => shown(e)).first().find('.vue-treeselect__label-container').first().trigger('mousedown', { button: 0, which: 1, force: true });
        cy.wait(2500);
        note('B10P_키워드_선택방법', 'realClick 안 됨 → mousedown');
      });
      A.dumpScreen('B10P_6_키워드_선택');
      nameInput().should('have.value', kid);
      selText('개인정보 유형').then((type) => expect(nos(kid).startsWith(nos(type)), `키워드 「${kid}」 ↔ 개인정보 유형 「${type}」`).to.eq(true));
      cy.get('input[aria-label="업무시스템 지정"]').first().should('have.attr', 'aria-checked', 'true');
      selText('업무 시스템').then((sys) => {
        expect(sys, '업무 시스템').to.not.eq('');
        expect(folder.startsWith(`${sys}_`), `폴더 「${folder}」 ↔ 업무 시스템 「${sys}」`).to.eq(true);
        cy.get('input[aria-label="Content Type"]').first().parents('.v-select').first().find('.v-chip').then(($c) => {
          const cts = $c.toArray().map(t).map((x) => x.replace(/\s*(cancel|close)$/, '').trim()).filter(Boolean);
          expect(cts.length, 'Content Type 칩').to.be.greaterThan(0);
          expect(cts.some((ct) => folder === `${sys}_${ct}`), `폴더 「${folder}」 ↔ Content Type ${JSON.stringify(cts)}`).to.eq(true);
          // [관찰 2026-11-13 수동 확인] 「키워드 값」 칩이 입력칸 테두리 밖(왼쪽 위 · 아래)으로 벗어나 보임 (다크 · 라이트 모두) → 칩 · 입력칸 위치를 기록만 (Mantis 0039004)
          //   [2026-11-13 09:44 실행] 칩이 있으면 「항목을 입력하고 …」 안내가 빠져, 그 안내로 찾으면 아래 유사 키워드 칸이 잡힘(칩 0개로 기록됨)
          //   → 「키워드 값 :」 글자 옆 칸의 .v-input__slot 과 그 안 .chips-container 의 칩을 비교
          cy.get('body').then(($b) => {
            const lab = $b.find('.flex').filter((i, e) => shown(e) && /^키워드 값(\s*\(\d+\))?\s*:?$/.test(t(e)))[0];
            const slot = lab && lab.parentElement && lab.parentElement.querySelector('.v-input__slot');
            if (!slot) { note('B10P_관찰_키워드값_칩위치', { mantis: '0039004', 결과: '(키워드 값 칸 못 찾음)' }); return; }
            const box = slot.getBoundingClientRect();
            const cc = slot.querySelector('.chips-container');
            const chips = (cc ? [...cc.children] : []).filter(shown).map((c) => {
              const r = c.getBoundingClientRect();
              return { text: t(c), out: { left: Math.round(box.left - r.left), top: Math.round(box.top - r.top), bottom: Math.round(r.bottom - box.bottom), right: Math.round(r.right - box.right) } };
            });
            note('B10P_관찰_키워드값_칩위치', {
              mantis: '0039004',
              글자: t(lab),
              칸: { top: Math.round(box.top), bottom: Math.round(box.bottom), left: Math.round(box.left), right: Math.round(box.right), height: Math.round(box.height) },
              칩: chips,
              벗어남: chips.some((c) => c.out.left > 0 || c.out.top > 0 || c.out.bottom > 0 || c.out.right > 0)
            });
            // [2.9.9.0 해결 반영] Mantis 0039004 (!1450 칩 입력칸 높이 자동) — 관찰 → 확인 조건 (2px 오차 허용)
            chips.forEach((c) => expect(Math.max(c.out.left, c.out.top, c.out.bottom, c.out.right), `키워드 값 칩 「${c.text}」이 입력칸 안 (0039004)`).to.be.at.most(2));
          });
          cy.get('.privacy-keyword-tree-root .vue-treeselect__single-value').first().then(($v) => {
            note('B10P_키워드_선택', { 항목: kid, 폴더: folder, 업무시스템: sys, ContentType: cts, 트리검색칸: t($v[0]) });
            expect(t($v[0]), '트리 위 검색칸 = 고른 키워드').to.eq(kid);
          });
        });
      });
    });

    // ---------- 유사 키워드 검색 (기록만) ----------
    cy.get('.v-btn__content').filter((i, e) => shown(e) && t(e) === '검색').first().click({ force: true });
    cy.wait(2500);
    cy.get('body').then(($b) => {
      const pg = (t($b.find('.v-content__wrap').last()[0]).match(/(\d+)\s*-\s*(\d+)\s*of\s*(\d+)/g) || []);
      note('B10P_유사키워드_검색', pg);
    });
    A.dumpScreen('B10P_7_유사키워드');
  });

  // [12-18 2단계 · 0038683 재발 확인] 커스텀 유형 추가 → 주체 우선순위 저장값 · 수정 → 입력값 그대로 · 수정일시 갱신 → 삭제 (테스트 유형만 만들고 지움)
  //   유형 이름 zz_auto_0038683_<시분초> · 정보주체 설정 켬 · 수정은 목록의 「주체 우선순위」 숫자를 눌러 여는 「개인정보 유형 수정」 창 (윤호 확인)
  //   예전 결함 : 추가 시 1(기존 1순위와 중복) · 변경 시 입력값 무시하고 999 · 수정일시 안 바뀜
  //   2.9.10.0 확인 : 추가 시 999 를 뺀 기존 최대값+1 로 저장 (화면 기본값은 1 로 보임) — .21 은 기본 유형이 모두 1 이라 기대값이 애매해 첫 실행은 추가값을 기록만
  //   삭제는 휴지통 → 확인창이 「삭제」 를 묻는 창일 때만 「확인」 (아니면 기록하고 멈춤) · 삭제된 유형은 「삭제된 유형 포함」 에 남음
  it('[0038683 · 0038693] 커스텀 유형 주체 우선순위 — 추가값 · 수정값 · 수정일시 · 새로고침 없이 패턴 추가 창 반영 (만들고 지움)', { retries: 0 }, () => {
    const NAME = `zz_auto_0038683_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}`;
    const K = { 시각: new Date().toISOString(), 이름: NAME };
    const ksave = () => cy.writeFile('cypress/probe/B10P_0038683.json', K, { log: false });
    const dlg = () => Cypress.$('.v-dialog--active').filter((i, e) => shown(e)).last();
    const mine = (list) => list.find((y) => y.codeAlias === NAME && !y.deleteYn);
    // [12-18 1차 실행] reload 뒤 첫 @pt 가 목록이 아닌 응답(etcData 숫자)이라 list.find 오류 → etcData 가 배열인 응답까지 기다림
    const waitList = (k = 0) => cy.wait('@pt', { timeout: 20000 }).then((x) => {
      const b = x.response && x.response.body;
      if (b && Array.isArray(b.etcData)) return b.etcData;
      if (k >= 4) return [];
      return waitList(k + 1);
    });
    // [12-18 3차 실행] 이력 통합에 다녀오면 그쪽에서 부른 유형 조회가 @pt 에 쌓여 있어 reload 뒤 옛 응답을 읽음(새 유형 없음으로 판정)
    //   → reload 직전에 새 별칭을 걸어 reload 뒤 요청만 읽음
    let RL = 0;
    const reloadTypes = () => {
      RL += 1;
      const al = `ptR${RL}`;
      cy.intercept('GET', /\/api\/v1\/privacy-type\/types/).as(al);
      cy.reload();
      const w = (k = 0) => cy.wait(`@${al}`, { timeout: 20000 }).then((x) => {
        const b = x.response && x.response.body;
        if (b && Array.isArray(b.etcData)) return b.etcData;
        if (k >= 4) return [];
        return w(k + 1);
      });
      return w();
    };
    // 남은 테스트 유형(zz_auto_0038683_*) 지우기 — 1차 실행이 도중에 멈춰 zz_auto_0038683_133732 가 활성으로 남음
    const cleanup = (tag) => cy.get('body').then(($b) => {
      const rows = $b.find('table.v-datatable tbody tr').filter((i, e) => shown(e) && /^zz_auto_0038683_/.test(t(e.querySelector('td'))) && e.querySelector('i.fa-trash')).toArray();
      K[`${tag}_정리대상`] = rows.map((r) => t(r.querySelector('td'))); ksave();
      if (!rows.length) return;
      const r = rows[0];
      cy.wrap(r.querySelector('i.fa-trash').closest('button') || r.querySelector('i.fa-trash')).click({ force: true });
      cy.wait(1200);
      cy.then(() => {
        const d = dlg();
        K[`${tag}_삭제확인창`] = d.length ? t(d[0]).slice(0, 120) : '(확인창 없음)'; ksave();
        if (d.length && /삭제/.test(t(d[0]))) cy.wrap(d).find('button, .v-btn').filter((i, e) => /^(확인|삭제|예)$/.test(t(e))).first().click({ force: true });
      });
      cy.wait(2000);
      cy.then(() => cleanup(tag));
    });
    const rowOf = ($b) => $b.find('table.v-datatable tbody tr').filter((i, e) => shown(e) && t(e.querySelector('td')) === NAME)[0];
    // [12-18 · 0038693 재발 확인] 유형을 추가 · 삭제한 직후 새로고침(F5) 없이 「식별 정규식 정의」 탭 > Pattern Korea > 「+」 식별자 패턴 추가 창의
    //   「개인정보 유형」 드롭다운에 바로 반영되는지 (윤호 확인 : 이슈의 「정책 빌더」 = 이 드롭다운) · 창은 취소로 닫음(저장 안 함)
    const tabTo = (label) => { cy.get('.v-btn__content').filter((i, e) => shown(e) && t(e) === label).first().click({ force: true }); cy.wait(3000); };
    const typeOptions = (tag) => {
      openRegexTab();
      cy.then(() => { if (regexReloads) cy.log(`⚠️ [0038693] 패턴 추가 창 확인 전 새로고침 ${regexReloads}번 — 「새로고침 없이 반영」 판정은 이 실행에서 의미가 약함`); });
      cy.get('body').then(($b) => { const g = $b.find('*').filter((i, e) => shown(e) && e.children.length === 0 && t(e) === 'Pattern Korea')[0]; if (g) cy.wrap(g).click({ force: true }); });
      cy.wait(2500);
      cy.get('.grid-add-button').filter(':visible').last().click({ force: true });
      cy.wait(1200);
      // [12-22 · 2.9.15.0] 드롭다운을 못 열어 「0개」 로 읽고 결함으로 판정한 적 있음 (바로 앞 실행은 통과)
      //   → 창이 뜰 때까지 기다리고, 목록 항목이 보일 때까지 드롭다운을 최대 3번 다시 엶 · 3번 다 0개면 결함이 아니라 「읽기 실패」 로 멈춤
      cy.get('.v-dialog--active', { timeout: 15000 }).filter(':visible').should('have.length.at.least', 1);
      const seen = new Set();
      const menuItems = () => { const m = Cypress.$('.v-menu__content.menuable__content__active').filter((i, e) => shown(e)).last()[0]; return m ? m.querySelectorAll('.v-list__tile__title').length : 0; };
      const openTypeDrop = (k = 0) => cy.then(() => {
        const d = dlg();
        const ty = d.find('.v-input').filter((i, e) => t(e.querySelector('label')).replace(/\s+/g, '') === '개인정보유형').first();
        if (ty.length) cy.wrap(ty.find('.v-input__append-inner, .v-select__slot').first()).click({ force: true });
        cy.wait(1500);
        cy.then(() => {
          if (menuItems() > 0) return;
          if (k >= 2) throw new Error(`[${tag}] 식별자 패턴 추가 창 「개인정보 유형」 드롭다운을 3번 열어도 목록이 안 보임 (창 ${dlg().length} · 칸 ${ty.length}) — 결함 판정 전 읽기 실패`);
          cy.get('body').type('{esc}', { force: true }); cy.wait(500);
          if (!dlg().length) { cy.get('.grid-add-button').filter(':visible').last().click({ force: true }); cy.wait(1500); }
          openTypeDrop(k + 1);
        });
      });
      openTypeDrop();
      const scrollAll = (k) => cy.get('body').then(($c) => {
        const menu = $c.find('.v-menu__content.menuable__content__active').filter((i, e) => shown(e)).last()[0];
        if (!menu) return;
        const before = seen.size;
        [...menu.querySelectorAll('.v-list__tile__title')].map(t).filter(Boolean).forEach((x) => seen.add(x));
        if (k >= 8 || (k > 0 && seen.size === before)) return;
        menu.scrollTop = menu.scrollHeight; cy.wait(600); scrollAll(k + 1);
      });
      scrollAll(0);
      cy.then(() => { K[`${tag}_드롭다운`] = [...seen]; ksave(); });
      cy.get('body').type('{esc}', { force: true });
      cy.wait(500);
      cy.then(() => { const d = dlg(); if (d.length) cy.wrap(d).find('button, .v-btn').filter((i, e) => t(e) === '취소').first().click({ force: true }); });
      cy.wait(1000);
      tabTo('개인정보 식별 유형 정의');
      return cy.then(() => [...seen]);
    };
    // [12-18 · 0038693 B 화면 (윤호 확인 : 두 화면에서 같게 보여야 함)] 이력 > 접속기록 이력 > 통합 「개인정보 유형」 필터
    //   주소로 열면 새로고침과 같아서 왼쪽 메뉴로 이동(F5 없음) → 필터 목록 끝까지 읽고 → 왼쪽 메뉴로 개인정보 유형 정의 복귀
    const sideTo = (side, sub) => {
      cy.get('button').filter((i, e) => shown(e) && new RegExp(`(^|\\s)${side}$`).test(t(e))).first().click({ force: true });
      cy.wait(1500);
      cy.get('.v-list__tile__title').filter((i, e) => shown(e) && t(e) === sub).first().click({ force: true });
      cy.wait(4000);
    };
    const filterOptions = (tag) => {
      sideTo('이력', '접속기록 이력');
      cy.get('body').then(($b) => { const tb = $b.find('.tab-btn').filter((i, e) => shown(e) && t(e) === '통합')[0]; if (tb) cy.wrap(tb).click({ force: true }); });
      cy.wait(3000);
      const seen = new Set();
      cy.get('body').then(($b) => {
        const inp = $b.find('input[aria-label="개인정보 유형"]').filter((i, e) => shown(e.closest('.v-input') || e))[0];
        K[`${tag}_통합필터칸`] = !!inp; ksave();
        if (inp) cy.wrap(inp).click({ force: true });
      });
      cy.wait(1200);
      const scrollAll = (k) => cy.get('body').then(($c) => {
        const menu = $c.find('.v-menu__content.menuable__content__active').filter((i, e) => shown(e)).last()[0];
        if (!menu) return;
        const before = seen.size;
        [...menu.querySelectorAll('.v-list__tile__title')].map(t).filter(Boolean).forEach((x) => seen.add(x));
        if (k >= 8 || (k > 0 && seen.size === before)) return;
        menu.scrollTop = menu.scrollHeight; cy.wait(600); scrollAll(k + 1);
      });
      scrollAll(0);
      cy.then(() => { K[`${tag}_통합필터`] = [...seen]; ksave(); });
      cy.get('body').type('{esc}', { force: true });
      cy.wait(800);
      sideTo('검출', '개인정보 유형 정의');
      return cy.then(() => [...seen]);
    };
    go();
    waitList().then(() => cleanup('시작전'));
    reloadTypes().then((list) => {
      const pr = list.filter((y) => !y.deleteYn && y.dataSubjectYn).map((y) => y.dataPriority).filter((v) => v != null && v < 999);
      K.기존_주체우선순위_최대 = pr.length ? Math.max(...pr) : null; ksave();
    });
    // ---- 1. 추가 ----
    cy.intercept({ method: /^(POST|PUT)$/, url: /privacy-type/ }).as('ptw');
    cy.get('.grid-add-button').filter(':visible').first().click({ force: true });
    cy.wait(1200);
    cy.then(() => {
      const d = dlg();
      expect(t(d[0]), '추가 창').to.include('개인정보 유형 추가');
      cy.wrap(d).find('input[aria-label="유형 명"]').clear({ force: true }).type(NAME, { force: true, delay: 0 });
      cy.wrap(d).find('label').filter((i, e) => t(e) === '정보주체 설정').first().click({ force: true });
      cy.wait(500);
      cy.wrap(d).find('input[aria-label="주체 우선순위"]').invoke('val').then((v) => { K.추가창_주체우선순위_표시 = v; ksave(); });
      cy.wrap(d).find('button, .v-btn').filter((i, e) => t(e) === '확인').first().click({ force: true });
    });
    cy.wait('@ptw', { timeout: 20000 }).then((x) => { K.추가_응답 = `${x.response && x.response.statusCode} ${JSON.stringify((x.response && x.response.body) || '').slice(0, 120)}`; ksave(); });
    cy.wait(1500);
    typeOptions('추가직후').then((opts) => { K.판정_0038693_추가 = opts.includes(NAME) ? '재현 없음(정상) 새로고침 없이 보임' : `재현됨(결함) 드롭다운 ${opts.length}개에 「${NAME}」 없음`; ksave(); });
    filterOptions('추가직후').then((opts) => { K.판정_0038693_추가_통합 = opts.includes(NAME) ? '재현 없음(정상) 새로고침 없이 보임' : `재현됨(결함) 통합 필터 ${opts.length}개에 「${NAME}」 없음`; ksave(); });
    reloadTypes().then((list) => {
      const y = mine(list);
      K.추가후 = y || '(목록에 없음)'; ksave();
      expect(y, `[0038683] 추가한 유형 「${NAME}」 이 목록 API 에 있음`).to.not.eq(undefined);
      // [12-18 확인] .21 기존 최대(999 제외) 1 → 추가 2 저장 = 2.9.10.0 확인과 같은 「999 를 뺀 최대값+1」 → 이제 단언
      K.판정_추가값 = y.dataPriority === K.기존_주체우선순위_최대 + 1 ? `재현 없음(정상) ${y.dataPriority} (기존 최대 ${K.기존_주체우선순위_최대} + 1)` : `재현됨(결함) ${y.dataPriority} (기대 ${K.기존_주체우선순위_최대 + 1})`;
      ksave();
      cy.wrap(y, { log: false }).as('made');
    });
    // ---- 2. 수정 : 주체 우선순위 숫자 누름 → 9 ----
    cy.get('body').then(($b) => {
      const r = rowOf($b);
      expect(r, '[0038683] 목록에 추가한 행').to.not.eq(undefined);
      const td = [...r.querySelectorAll('td')][2];
      // [12-18 4차 실행] 칸 안 첫 요소(force 클릭)로는 수정 창이 안 열림 → 칸 구조를 기록하고, 칸 자체 → 안쪽 요소 순서로 창이 열릴 때까지 눌러 봄
      K.우선순위칸 = { 글자: t(td), html: td.innerHTML.slice(0, 300) }; ksave();
      const targets = [td, ...td.querySelectorAll('*')].filter((e) => shown(e));
      const tryClick = (i) => {
        if (i >= targets.length) { K.수정창열기 = '(어느 요소로도 안 열림)'; ksave(); return; }
        cy.wrap(targets[i]).click();
        cy.wait(1200);
        cy.then(() => { if (dlg().length) { K.수정창열기 = `${i}번째 ${targets[i].tagName.toLowerCase()}.${String(targets[i].className).split(' ')[0]}`; ksave(); } else tryClick(i + 1); });
      };
      tryClick(0);
    });
    cy.then(() => {
      const d = dlg();
      K.수정창 = t(d[0]).slice(0, 160); ksave();
      expect(t(d[0]), '수정 창').to.include('개인정보 유형 수정');
      cy.wrap(d).find('input[aria-label="주체 우선순위"]').clear({ force: true }).type('9', { force: true, delay: 0 });
      cy.wait(300);
      cy.wrap(d).find('button, .v-btn').filter((i, e) => t(e) === '확인').first().click({ force: true });
    });
    cy.wait('@ptw', { timeout: 20000 }).then((x) => { K.수정_응답 = `${x.response && x.response.statusCode} ${JSON.stringify((x.response && x.response.body) || '').slice(0, 120)}`; ksave(); });
    cy.wait(1500);
    reloadTypes().then((list) => {
      const y = mine(list);
      K.수정후 = y || '(목록에 없음)'; ksave();
      cy.get('@made').then((m) => {
        K.판정_수정값 = y && y.dataPriority === 9 ? '재현 없음(정상) 9' : `재현됨(결함) ${y && y.dataPriority}`;
        K.판정_수정일시 = y && y.modifyDate !== m.modifyDate ? `재현 없음(정상) ${m.modifyDate} → ${y.modifyDate}` : `재현됨(결함) 그대로 ${y && y.modifyDate}`;
        ksave();
      });
    });
    // ---- 3. 삭제 (정리) ----
    cleanup('끝');
    typeOptions('삭제직후').then((opts) => { K.판정_0038693_삭제 = opts.some((o) => /^zz_auto_0038683_/.test(o)) ? `재현됨(결함) 삭제한 유형이 드롭다운에 남음` : '재현 없음(정상) 새로고침 없이 사라짐'; ksave(); });
    filterOptions('삭제직후').then((opts) => { K.판정_0038693_삭제_통합 = opts.some((o) => /^zz_auto_0038683_/.test(o)) ? '재현됨(결함) 삭제한 유형이 통합 필터에 남음' : (opts.length ? '재현 없음(정상) 새로고침 없이 사라짐' : '(통합 필터 못 읽음)'); ksave(); });
    reloadTypes().then((list) => {
      K.삭제후_남은활성 = !!mine(list); ksave();
      // ---- 판정 ----
      cy.then(() => {
        expect(K.판정_추가값, '[0038683] 추가 시 주체 우선순위 = 기존 최대값(999 제외) + 1').to.match(/^재현 없음/);
        expect(K.판정_수정값, '[0038683] 주체 우선순위 9 로 수정 → 9 로 저장').to.match(/^재현 없음/);
        expect(K.판정_수정일시, '[0038683] 수정 후 수정일시 갱신').to.match(/^재현 없음/);
        expect(K.삭제후_남은활성, '(정리) 테스트 유형 삭제').to.eq(false);
        expect(K.판정_0038693_추가, '[0038693] 유형 추가 직후 새로고침 없이 식별자 패턴 추가 창 「개인정보 유형」 에 보임').to.match(/^재현 없음/);
        expect(K.판정_0038693_삭제, '[0038693] 유형 삭제 직후 새로고침 없이 드롭다운에서 사라짐').to.match(/^재현 없음/);
        expect(K.판정_0038693_추가_통합, '[0038693] 유형 추가 직후 새로고침 없이 이력 통합 「개인정보 유형」 필터에 보임').to.match(/^재현 없음/);
        expect(K.판정_0038693_삭제_통합, '[0038693] 유형 삭제 직후 새로고침 없이 이력 통합 필터에서 사라짐').to.match(/^재현 없음/);
      });
    });
  });

  // [12-18 2단계 · 0038670 재발 확인] 식별 정규식 정의 > 패턴 그룹 「Pattern Korea」 > 「+」 식별자 패턴 추가 창 (윤호 화면 캡처 기준)
  //   창 : 정규식 패턴 · 검사할 값(선택) + 정규식 검사 · 설명 · 개인정보 유형 · 체크섬 검사 · 저장/취소
  //   a. 「+」만 눌렀는데 「5글자 이상 입력해 주세요」 경고가 뜨지 않음
  //   b. 설명 4글자로 저장 → 경고 · 저장 요청은 막아 둠(나가면 재현됨으로 기록, 서버에는 안 감)
  //   c. 기존 패턴(Auto_계좌번호)과 같은 정규식으로 저장 → 「중복된 값입니다.」 (저장 요청을 서버로 보냄 — 혹시 저장되면 그 행을 지움)
  it('[0038670] 식별자 패턴 추가 — 열자마자 경고 없음 · 설명 5글자 미만 경고 · 중복 패턴 안내', { retries: 0 }, () => {
    const P = { 시각: new Date().toISOString() };
    const psave = () => cy.writeFile('cypress/probe/B10P_0038670.json', P, { log: false });
    const DESC_DUP = `zz_auto_0038670_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}`;
    const dlg = () => Cypress.$('.v-dialog--active').filter((i, e) => shown(e)).last();
    const field = ($d, label) => $d.find('.v-input').filter((i, e) => t(e.querySelector('label')).replace(/\s+/g, '') === label.replace(/\s+/g, '')).first();
    const msgs = () => Cypress.$('.v-snack__content, .v-alert, .v-messages__message, .error--text').filter((i, e) => shown(e) && !e.closest('button, .v-btn')).toArray().map(t).filter(Boolean);
    const openGroup = () => {
      openRegexTab();
      cy.wait(1000);
      cy.get('body').then(($b) => {
        const g = $b.find('*').filter((i, e) => shown(e) && e.children.length === 0 && t(e) === 'Pattern Korea')[0];
        expect(g, '패턴 그룹 「Pattern Korea」').to.not.eq(undefined);
        cy.wrap(g).click({ force: true });
      });
      cy.wait(2500);
      cy.get('th').filter(':visible').should(($th) => expect($th.toArray().map(t).join(' '), '패턴 목록 머리').to.include('식별 정규식 패턴 설명'));
    };
    const openAdd = () => { cy.get('.grid-add-button').filter(':visible').last().click({ force: true }); cy.wait(1200); };
    const closeDlg = () => cy.then(() => { const d = dlg(); if (!d.length) return; cy.wrap(d).find('button, .v-btn').filter((i, e) => t(e) === '취소').first().click({ force: true }); cy.wait(1200); });
    const fill = (pattern, desc) => cy.then(() => {
      const d = dlg();
      cy.wrap(field(d, '정규식 패턴').find('input, textarea').first()).clear({ force: true }).type(pattern, { force: true, delay: 0, parseSpecialCharSequences: false });
      cy.wrap(field(d, '설명').find('input, textarea').first()).clear({ force: true }).type(desc, { force: true, delay: 0 });
      // [12-18 1차 실행] 추가 창을 열면 개인정보 유형이 이미 「계좌 번호」 로 들어 있음(앞서 연 수정 창 값이 남는 듯 — 기록) → 이미 계좌 번호면 고르지 않음
      const ty = field(d, '개인정보 유형');
      P[`유형칸_${desc}`] = t(ty[0]); psave();
      if (!/계좌\s*번호/.test(t(ty[0]))) {
        cy.wrap(ty.find('.v-select__slot, .v-select__selections, input').first()).click({ force: true });
        cy.wait(1000);
        cy.get('body').then(($m) => {
          const o = $m.find('.v-menu__content, .v-select-list').filter((i, e) => shown(e)).find('*').filter((i, e) => shown(e) && e.children.length === 0 && /^계좌\s*번호$/.test(t(e)))[0];
          P[`유형선택_${desc}`] = o ? '계좌 번호 고름' : '(목록에서 못 찾음)'; psave();
          if (o) cy.wrap(o).click({ force: true });
        });
        cy.wait(500);
      }
    });
    const save = () => cy.then(() => { cy.wrap(dlg()).find('button, .v-btn').filter((i, e) => t(e) === '저장').first().click({ force: true }); });

    go();
    openGroup();
    cy.get('body').then(($b) => { P.쪽표시 = $b.find('.list-pager-info, .v-datatable__actions__pagination').filter((i, e) => shown(e)).toArray().map(t); P.행수 = $b.find('table tbody tr').filter((i, e) => shown(e) && e.querySelectorAll('td').length > 2).length; psave(); });

    // 기존 패턴 「Auto_계좌번호」 정규식 읽기 (연필 → 값 읽고 취소)
    cy.get('body').then(($b) => {
      const r = $b.find('table tbody tr').filter((i, e) => shown(e) && t(e.querySelector('td')) === 'Auto_계좌번호')[0];
      expect(r, '기존 패턴 「Auto_계좌번호」').to.not.eq(undefined);
      cy.wrap([...r.querySelectorAll('i, button')].filter((e) => /fa-pen|fa-pencil|edit|mdi-pencil/.test(e.className + t(e)))[0]).click({ force: true });
    });
    cy.wait(1200);
    cy.then(() => { P.기존정규식 = field(dlg(), '정규식 패턴').find('input, textarea').first().val(); P.수정창 = t(dlg()[0]).slice(0, 120); psave(); });
    closeDlg();

    // ---- a. 「+」만 눌렀을 때 ----
    cy.then(() => { P.열기전_알림 = msgs(); });
    openAdd();
    cy.then(() => {
      const d = dlg();
      P.a_창 = d.length ? t(d[0]).slice(0, 160) : '(창 없음)';
      P.a_열자마자_알림 = msgs().filter((m) => !P.열기전_알림.includes(m));
      P.a_판정 = P.a_열자마자_알림.some((m) => /5\s*글자|이상 입력/.test(m)) ? `재현됨(결함) ${P.a_열자마자_알림.join(' / ')}` : '재현 없음(정상)';
      psave();
    });
    // ---- b. 설명 4글자 → 저장 (요청은 막음) ----
    // [12-18 2차 실행] b 의 막기가 c 까지 남아 c 요청도 418 로 막힘 → 막기를 깃발(BLOCK.on)로 b 동안만 켬
    const BLOCK = { on: true };
    cy.intercept({ method: 'POST', url: /\/object(\?|$)/ }, (req) => { if (BLOCK.on) req.reply({ statusCode: 418, body: { code: 418, message: 'blocked by 0038670 b' } }); }).as('addBlocked');
    fill('ZZAUTO[0-9]{4}', 'zzab');
    save();
    cy.wait(1500);
    cy.then(() => {
      P.b_알림 = msgs();
      P.b_창유지 = dlg().length > 0;
      cy.get('@addBlocked.all').then((xs) => {
        P.b_저장요청 = xs.length;
        P.b_판정 = (xs.length === 0 && P.b_알림.some((m) => /5\s*글자|이상 입력/.test(m))) ? '재현 없음(정상)' : `재현됨(결함) 저장요청 ${xs.length} · 알림 ${P.b_알림.join(' / ') || '(없음)'}`;
        psave();
      });
    });
    closeDlg();
    // ---- c. 중복 정규식 → 서버로 보냄 ----
    cy.then(() => { BLOCK.on = false; });
    cy.intercept({ method: 'POST', url: /\/object(\?|$)/ }).as('addReal');
    openAdd();
    cy.then(() => fill(P.기존정규식, DESC_DUP));
    save();
    cy.wait('@addReal', { timeout: 20000 }).then((x) => { P.c_응답 = `${x.response && x.response.statusCode} ${JSON.stringify((x.response && x.response.body) || '').slice(0, 160)}`; psave(); });
    cy.wait(1500);
    cy.then(() => { P.c_알림 = msgs(); psave(); });
    closeDlg();
    // 혹시 저장됐으면 정리
    cy.get('body').then(($b) => {
      const r = $b.find('table tbody tr').filter((i, e) => shown(e) && t(e.querySelector('td')) === DESC_DUP)[0];
      P.c_목록에생김 = !!r; psave();
      if (!r) return;
      cy.wrap(r.querySelector('i.fa-trash') || [...r.querySelectorAll('i, button')].pop()).click({ force: true });
      cy.wait(1200);
      cy.then(() => { const d = dlg(); P.c_정리확인창 = d.length ? t(d[0]).slice(0, 100) : '(없음)'; psave(); if (d.length && /삭제/.test(t(d[0]))) cy.wrap(d).find('button, .v-btn').filter((i, e) => /^(확인|삭제|예)$/.test(t(e))).first().click({ force: true }); });
      cy.wait(1500);
    });
    cy.then(() => {
      P.c_판정 = (!P.c_목록에생김 && P.c_알림.some((m) => /중복/.test(m))) ? '재현 없음(정상)' : `재현됨(결함) 목록에생김 ${P.c_목록에생김} · 알림 ${P.c_알림.join(' / ') || '(없음)'}`;
      psave();
      expect(P.a_판정, '[0038670] 「+」만 눌렀을 때 5글자 경고 없음').to.eq('재현 없음(정상)');
      expect(P.b_판정, '[0038670] 설명 4글자 저장 → 경고 · 저장 요청 없음').to.eq('재현 없음(정상)');
      expect(P.c_판정, '[0038670] 같은 정규식 저장 → 「중복」 안내 · 저장 안 됨').to.eq('재현 없음(정상)');
    });
  });

  // [12-18 추가 · 0038705 재발 확인] 이력 > 접속기록 이력 > 통합 의 「개인정보 유형」 필터에 활성 유형이 모두 보이는지
  //   예전 결함 : 식별자 패턴으로 추가한 커스텀 유형(예: 차량번호)이 필터에 안 보임 (!408)
  //   유형 API(삭제 제외) 목록 ⊆ 필터 목록 · 삭제된 유형이 필터에 보이는지는 기록만 (0038888 과 같은 성격)
  //   조회만 · 첫 실행은 화면 구조 기록 겸 — 필터 칸을 못 찾으면 실패시키지 않고 기록만 (B10P_관찰.json 「B10P_0038705_*」)
  it('[0038705] 이력 통합 개인정보 유형 필터 = 활성 유형 (조회만)', { retries: 0 }, () => {
    go();
    // [12-18 2차] 기준 = 삭제 안 된 유형(삭제된 차량번호 · test · zz_auto_유형 등은 이미 빠짐) — 23 vs 필터 20 차이가 「활성화」 꺼진 유형 때문인지 보려고
    //   빠진 유형은 API 필드 전체를 기록 (B10P_0038705_빠진유형)
    cy.wait('@pt', { timeout: 20000 }).then((x) => {
      const all = typesOf(x).filter((y) => !y.deleteYn);
      cy.wrap(all, { log: false }).as('aliveObj');
      cy.wrap(all.map((y) => y.codeAlias), { log: false }).as('alive');
    });
    cy.intercept('GET', /\/api\/v1\/privacy-type\/types\?.*deleteYn=true/).as('ptAll');
    cy.visit('/logcatch/record/accessLog/comprehensiveLog');
    cy.wait(5000);
    cy.get('body').then(($b) => {
      const labels = $b.find('input').filter((i, e) => shown(e.closest('.v-input') || e) && !e.closest('.v-dialog')).toArray().map((e) => e.getAttribute('aria-label') || t((e.closest('.v-input') || e).querySelector('label'))).filter(Boolean);
      note('B10P_0038705_통합입력칸', labels);
      const inp = $b.find('input').filter((i, e) => shown(e.closest('.v-input') || e) && /개인정보\s*유형/.test(e.getAttribute('aria-label') || t((e.closest('.v-input') || e).querySelector('label')))).first();
      if (!inp.length) { note('B10P_0038705_재현', '(통합 화면에서 「개인정보 유형」 칸 못 찾음 — 기록만)'); A.dumpScreen('B10P_0038705_통합'); return; }
      cy.wrap(inp).click({ force: true });
      cy.wait(1500);
      // [12-18 3차 · 윤호 확인] 필터 목록은 처음에 20개만 그려지고 아래로 내려야 나머지(차량번호(신형) · 차량번호(구형) · 도로명 주소)가 그려짐
      //   → 목록 칸을 끝까지 내리며(최대 8번) 보인 항목을 모두 모음
      const OPTS = new Set();
      const menuOf = ($c) => $c.find('.v-menu__content.menuable__content__active').filter((i, e) => shown(e)).last()[0];
      const scrollAll = (k) => cy.get('body').then(($c) => {
        const menu = menuOf($c);
        if (!menu) return;
        const before = OPTS.size;
        [...menu.querySelectorAll('.v-list__tile__title')].map(t).filter(Boolean).forEach((x) => OPTS.add(x));
        if (k >= 8 || (k > 0 && OPTS.size === before)) return;
        menu.scrollTop = menu.scrollHeight;
        cy.wait(700);
        scrollAll(k + 1);
      });
      scrollAll(0);
      cy.then(() => {
        const opts = [...OPTS];
        note('B10P_0038705_필터목록', opts);
        A.dumpScreen('B10P_0038705_필터펼침');
        cy.get('@alive').then((alive) => {
          const have = opts.map(nos);
          // [12-18 3차 · 윤호 화면 확인] API codeAlias 는 「조합주민번호」 이지만 화면(유형 정의 목록 · 통합 필터)은 둘 다 msgId 번역 이름 「조합등록번호」 → 화면끼리는 일치, 결함 아님
          const ALIAS = { 조합주민번호: '조합등록번호' };
          const missingAll = alive.filter((n) => !have.includes(nos(n)) && !(ALIAS[n] && have.includes(nos(ALIAS[n]))));
          note('B10P_0038705_API이름_화면이름', alive.filter((n) => ALIAS[n] && !have.includes(nos(n)) && have.includes(nos(ALIAS[n]))).map((n) => `API 「${n}」 → 화면 「${ALIAS[n]}」`));
          // [12-18] 2차 실행 때 커스텀 3종이 빠진 것으로 나온 건 목록을 내려 보지 않은 스크립트 탓 (윤호 화면 확인 : 필터에 보임) → 결함 아님
          //   KNOWN_0038705 = false : 커스텀 유형도 빠지면 실패 (나중에 결함 보고로 막히면 true 로 바꿔 기록만)
          const KNOWN_0038705 = false;
          const CUSTOM = ['차량번호(신형)', '차량번호(구형)', '도로명 주소'];
          const missing = KNOWN_0038705 ? missingAll.filter((n) => !CUSTOM.includes(n)) : missingAll;
          note('B10P_0038705_커스텀빠짐', missingAll.filter((n) => CUSTOM.includes(n)).length ? `재현됨(결함) ${missingAll.filter((n) => CUSTOM.includes(n)).join(', ')}` : '재현 없음(정상)');
          // [12-18 1차 실행] 단언이 먼저 터져 기록이 안 남음 → 기록(writeFile)을 끝낸 뒤 단언 · 메시지에 이름 표시
          note('B10P_0038705_활성유형', alive);
          cy.get('@aliveObj').then((objs) => note('B10P_0038705_빠진유형', objs.filter((y) => missingAll.includes(y.codeAlias))));
          note('B10P_0038705_재현', missingAll.length ? `재현됨(결함) 필터에 없는 활성 유형 : ${missingAll.join(', ')}` : `재현 없음(정상) — 활성 유형 ${alive.length}개 모두 보임`);
          cy.then(() => {
            expect(opts.length, '[0038705] 필터 목록을 읽음').to.be.greaterThan(0);
            expect(missing.join(', '), `[0038705] 필터에 없는 활성 개인정보 유형 (기본 유형 — 커스텀은 KNOWN_0038705 동안 기록만) — 활성 ${alive.length} · 필터 ${opts.length - 1}`).to.eq('');
          });
        });
      });
      cy.get('body').type('{esc}', { force: true });
    });
  });
});
