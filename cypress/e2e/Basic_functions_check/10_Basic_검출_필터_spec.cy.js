// ==========================================================================
// [2.9.7 신규] 10_Basic_검출_필터
//   검출 > 필터 > 전처리 필터링 정책 · 전처리 설정 화면
//   1. 특정 SQL 제외 : 빈 값 저장 막힘 · 설명 200자 제한 · 임시 SQL 등록 → 필터 목록 · 변경 이력(Add)
//                      → 같은 값 다시 등록(관찰) → 삭제 → 변경 이력(Delete)
//   2. 사용자 IP · 화면(URI) · CONTENT-TYPE 제외 탭 조회 : 입력칸 · 필터 목록 (N) = 목록 전체 수 · 표 머리
//   3. 전처리 파일 구분 · 사용자 계정 탐색 · 디코더 · 인코더 설정 조회 : 트리 묶음 (N) = 펼친 항목 수 · 항목 선택 → 정책명
//   반복 실행 설계
//     - 등록 값은 'auto_임시_검출_' 이 들어간 SQL (실제 SQL 에 걸리지 않는 값) · 시작 전과 after() 에서 남은 값 삭제
//     - 다른 탭 · 화면은 조회만 (저장 · 삭제 안 누름)
//     - 변경 이력은 실행마다 Add · Delete 가 쌓임 → 실행 전 전체 수와 비교
//   2.9.7 확인 사항 (probe18, 2026-11-12)
//     - 탭 : 사용자 IP 제외 · 화면 (URI) 제외 · 특정 SQL 제외 · CONTENT-TYPE 제외 (보이는 .v-window-item 하나)
//     - 탭마다 : 입력(값 · 설명 200자 · 업무시스템 할당 · Log Tracer · 저장) · 등록 필터 상세 보기(필터 목록 (N) · 삭제 fa-trash)
//                · 변경 이력(발생 일시 · 관리자 · IP · 조건 Add/Delete, 최신이 위)
//     - 삭제 : 아이콘 → 확인창 「삭제하시겠습니까?」 → 확인 → 안내 「삭제했습니다.」 / 변경 이력 상세 : 조건(Add · Delete) 글자 클릭 → 「변경 이력 상세 보기」
//     - 전처리 설정 트리 : vue-treeselect · 항목 글자 = label.text-label
//   2026-11-12 첫 실행 관찰 (기록만 — 실패시키지 않음 · Mantis 등록 대상)
//     - 등록(저장) 뒤 안내가 「삭제했습니다.」
//     - 같은 값 다시 저장 → 목록은 1건 그대로 · 중복 안내 없음 · 변경 이력에는 Add 가 1건 더 남음
//     - 변경 이력 상세 「Filter Group Type : Optional.empty」 (Java Optional 문자열 그대로)
//     - CONTENT-TYPE 제외 목록 첫 칸 머리 글자가 비어 있음 (다른 탭은 IP · 화면 URI · 특정 SQL)
//   관찰 기록 : cypress/probe/B10F_관찰.json · 서버 요청 : cypress/probe/B10F_*_net.json
//   비밀번호: cypress.env.json (LC_PW)
// ==========================================================================
const A = require('../../support/anomaly');
const PREFIX = 'auto_임시_검출_';
const SYS = '리눅스_배송관리';

const t = (e) => (e ? (e.innerText || '') : '').replace(/\s+/g, ' ').trim();
const shown = (e) => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
const p2 = (n) => String(n).padStart(2, '0');
const hms = () => { const d = new Date(); return `${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`; };

const obs = {};
const note = (k, v) => {
  obs[k] = v;
  cy.log(`📝 ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  cy.writeFile('cypress/probe/B10F_관찰.json', obs, { log: false });
};

// ---------- 화면 이동 ----------
const goFilterMenu = () => {
  cy.visit('/logcatch/com/siteMap');
  cy.wait(2500);
  cy.contains('button', '검출').click({ force: true });
  cy.wait(1500);
  cy.get('.v-list__tile__title').filter(':visible').filter((i, e) => t(e) === '필터').first().click({ force: true });
  cy.wait(3500);
};
const topTab = (label) => {
  cy.get('.v-btn__content').filter(':visible').filter((i, e) => t(e) === label).first().click({ force: true });
  cy.wait(3000);
};

const TABS = {
  IP: { label: '사용자 IP 제외', key: '#ipv4-address1', head: 'IP', col: 'IP' },
  URI: { label: '화면 (URI) 제외', key: 'input[aria-label="화면 URI"]', head: '화면 URI', col: '화면 URI' },
  SQL: { label: '특정 SQL 제외', key: 'input[aria-label="특정 SQL"]', head: '특정 SQL', col: '특정 SQL' },
  CT: { label: 'CONTENT-TYPE 제외', key: 'input[aria-label="Content Type"]', head: 'Content-Type 제외', col: null }
};
// 보이는 탭 내용 (그 탭의 입력칸이 들어 있는 .v-window-item)
const pane = (tab) => cy.get('.v-window-item', { timeout: 20000 }).filter((i, e) => shown(e) && !!e.querySelector(tab.key)).first({ timeout: 20000 });
const switchTab = (tab) => {
  cy.get('.v-tabs__item').filter(':visible').filter((i, e) => t(e).toUpperCase() === tab.label.toUpperCase()).first().click({ force: true });
  cy.wait(2500);
  pane(tab).should('have.length', 1);
};
const goTab = (tab) => {
  goFilterMenu();
  topTab('전처리 필터링 정책');
  switchTab(tab);
};

// ---------- 탭 내용 읽기 (필터 수 · 목록 · 변경 이력) ----------
const listTrs = (p) => {
  const tb = p.querySelectorAll('table.v-datatable')[0];
  return tb ? [...tb.querySelectorAll('tbody tr')].filter((tr) => tr.querySelectorAll('td').length > 1) : [];
};
const readState = ($p) => {
  const p = $p[0];
  const lab = [...p.querySelectorAll('label')].map(t).find((s) => /^필터 목록/.test(s)) || '';
  const tbs = [...p.querySelectorAll('table.v-datatable')];
  const head = (tb) => {
    const tr = tb && tb.querySelector('thead tr');
    return tr ? [...tr.querySelectorAll('th')].map((th) => t(th).replace(/arrow_(upward|downward)/g, '').trim()) : [];
  };
  const rows = (tb) => (tb ? [...tb.querySelectorAll('tbody tr')].filter((tr) => tr.querySelectorAll('td').length > 1).map((tr) => [...tr.querySelectorAll('td')].map(t)) : []);
  // [2.9.10.0 !1492] 쪽 표시 : 옛 「1-10 of N」 → 새 페이저 「1-10 / N」 · 빈 목록 「0 / 0」 — 쪽 표시 칸에서만 읽음 (설명칸 「0 / 200」 제외)
  const pg = [...p.querySelectorAll('.v-datatable__actions__pagination, .list-pager-info')].map((e) => { const m = t(e).match(/(?:of|\/)\s*(\d+)\s*$/); return m ? Number(m[1]) : 0; });
  // [2.9.9.0] 등록된 필터가 없으면 「등록 필터 상세 보기」 안에 「필터 목록 (N)」 · 목록 표가 아예 안 그려짐 (2026-11-23 .21 · 사용자 IP 제외 탭)
  //   → 표가 변경 이력 1개뿐이면 목록 0건으로 보고, 그 표를 변경 이력으로 읽는다
  // [12-01] 표를 순서가 아니라 머리로 구분 : 「발생 일시」로 시작하면 변경 이력 표 (Auto-PC 에서 「필터 목록 (0)」 글자는 있고 목록 표가 없어 변경 이력 머리를 [] 로 읽은 실패)
  const isHist = (tb) => /^발생 일시/.test(head(tb)[0] || '');
  const histTb = tbs.find(isHist);
  const listTb = tbs.find((tb) => !isHist(tb));
  const listMissing = !listTb;
  // [12-16 · 2.9.12.0~] 변경 이력이 0건이면 변경 이력 표가 아예 그려지지 않음 (12-15 · 12-16 .21 특정 SQL 제외 탭) → 0건으로 봄
  if (!histTb && listTb) {
    const lt = pg.length ? pg[0] : rows(listTb).length;
    return { listMissing, histMissing: true, label: Number((lab.match(/\((\d+)\)/) || [])[1]), listTotal: rows(listTb).length ? lt : 0, histTotal: 0, listHead: head(listTb), histHead: [], list: rows(listTb), hist: [] };
  }
  if (listMissing) {
    // [12-16] 목록 · 변경 이력 표가 둘 다 없으면 (둘 다 0건) 변경 이력도 0건으로 봄
    return { listMissing, histMissing: !histTb, label: Number((lab.match(/\((\d+)\)/) || [])[1]), listTotal: 0, histTotal: histTb ? pg[pg.length - 1] : 0, listHead: [], histHead: head(histTb), list: [], hist: rows(histTb) };
  }
  if (histTb && tbs.indexOf(histTb) === 0) tbs.reverse();
  const listEmpty = rows(tbs[0]).length === 0;
  return {
    listMissing,
    label: Number((lab.match(/\((\d+)\)/) || [])[1]),
    // [2.9.9.0] 필터 목록이 비면 표 아래 「1-5 of N」 이 없어 첫 「of N」 이 변경 이력 것이 됨 → 목록이 비었으면 0 으로 보고 그다음을 이력으로
    // [2.9.10.0 !1492] 새 페이저는 목록이 비어도 「0 / 0」 을 그림 → 쪽 표시가 2개면 [목록, 이력] 순서 그대로
    listTotal: pg.length >= 2 ? pg[0] : (listEmpty ? 0 : pg[0]),
    histTotal: pg.length >= 2 ? pg[1] : (listEmpty ? pg[0] : pg[1]),
    listHead: head(tbs[0]),
    histHead: head(tbs[1]),
    list: rows(tbs[0]),
    hist: rows(tbs[1])
  };
};
// [12-01] 「등록 필터 상세 보기」 · 「변경 이력」 은 구역마다 접기 화살표가 있고, 접힘 상태가 남아 다음 실행에도 접힌 채 열림 (Auto-PC · 로컬 모두 확인)
//   → 구역(제목 1개만 품는 가장 큰 상자)마다 내용이 없으면 그 구역 화살표를 눌러 펼침 · 펼쳐져 있으면 누르지 않음
//   등록 필터 상세 보기 내용 = 「필터 목록」 글자 · 변경 이력 내용 = 머리 「발생 일시」 표 (누른 기록은 B10F_관찰 「펼침_탭_구역」)
// [12-17] 머리 글자 앞에 정렬 아이콘 글자(「arrow_upward 발생 일시」)가 붙어 늘 「표 없음」 으로 보던 것 → 아이콘 글자를 빼고 비교
const hasHist = (el) => [...el.querySelectorAll('table.v-datatable')].some((tb) => /^발생 일시/.test(t(tb.querySelector('thead th')).replace(/arrow_(upward|downward)/g, '').trim()));
const SECTIONS = [
  { name: '등록 필터 상세 보기', filled: (c) => /필터 목록/.test(t(c)) },
  { name: '변경 이력', filled: (c) => hasHist(c) },
];
const sectionCard = (p, name) => {
  const hl = [...p.querySelectorAll('.c-headline')].find((h) => t(h) === name || t(h).startsWith(name));
  if (!hl) return null;
  let c = hl;
  while (c.parentElement && c.parentElement !== p && c.parentElement.querySelectorAll('.c-headline').length === 1) c = c.parentElement;
  return c;
};
// [12-10] Auto-PC 에서 변경 이력이 늦게 그려지는 사이 「접힘」으로 보고 화살표를 눌러 오히려 접어 버림 → 변경 이력 머리 [] 실패
//   → 누르기 전 8초까지 기다리고, 누른 뒤에도 안 채워지면(잘못 접은 경우) 한 번 더 눌러 되돌림 (구역마다 최대 2번)
// [12-17 · 2.9.14.0] GitHub 에서 등록은 됐는데(서버에 값 남음) 「등록 필터 상세 보기」 내용이 20초 넘게 안 보여 0건으로 잘못 읽음
//   → 안 보이면 그 구역으로 스크롤하며 기다림 → 그래도 없으면 화면을 한 번 다시 엶 · 「안 보임」 과 「0건」 을 구분 (0건이면 「필터 목록 (0)」 이나 빈 표가 보임)
const arrowOf = (c) => (c ? [...c.querySelectorAll('i, .v-icon')].find((i) => /^(keyboard_arrow_(down|up)|expand_(more|less))$/.test(t(i))) : null);
const isOpenArrow = (i) => !!i && /^(keyboard_arrow_down|expand_more)$/.test(t(i));
const LIST_SEC = SECTIONS[0].name;
const listShown = (p) => [...p.querySelectorAll('label')].some((e) => /^필터 목록/.test(t(e)))
  || [...p.querySelectorAll('table.v-datatable')].some((tb) => { const th = tb.querySelector('thead th'); return !!th && !/^발생 일시/.test(t(th).replace(/arrow_(upward|downward)/g, '').trim()); });
const listArrow = (p) => { const i = arrowOf(sectionCard(p, LIST_SEC)); return i ? t(i) : '없음'; };
const histZero = new Set();
let fileRetry = 0; // 화면 파일을 못 불러와 다시 연 횟수 (확인 1번마다 0 부터)
const fileRetryLog = {};
// [12-22] 표를 그리는 스크립트 파일(chunk-*.js · css)이 불려왔는지 기록 : 정상일 때와 안 보일 때를 비교 (판정에는 영향 없음)
//   → cypress/probe/B10F_파일_<탭>_정상.json · _안보임.json  (파일별 응답 코드 · 크기 · 걸린 시간, 실패한 파일, 화면 콘솔 오류)
const pageLog = [];
const watchPage = (w) => {
  pageLog.length = 0;
  const add = (kind, v) => { if (pageLog.length < 100) pageLog.push({ 시각: new Date().toLocaleTimeString('ko-KR'), 종류: kind, 내용: String(v).slice(0, 400) }); };
  try { w.performance.setResourceTimingBufferSize(3000); } catch (e) { /* 지원 안 하면 기본값 */ }
  w.addEventListener('error', (e) => { const x = e.target; if (x && x !== w && (x.src || x.href)) add('파일 못 불러옴', x.src || x.href); else add('화면 오류', e.message); }, true);
  w.addEventListener('unhandledrejection', (e) => add('처리 안 된 오류', (e.reason && (e.reason.stack || e.reason.message)) || e.reason));
  ['error', 'warn'].forEach((k) => { const o = w.console[k]; w.console[k] = function (...a) { add(`콘솔 ${k}`, a.map((x) => (x && (x.stack || x.message)) || x).join(' ')); return o.apply(this, a); }; });
};
const fileDone = new Set();
const fileProbe = (label, state) => {
  const key = `${label.replace(/[^\w가-힣]+/g, '')}_${state}`;
  if (fileDone.has(key)) return;
  fileDone.add(key);
  cy.window({ log: false }).then((w) => {
    const short = (u) => String(u).replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').slice(-120);
    const res = w.performance.getEntriesByType('resource').filter((e) => /\.(js|css)(\?|$)/.test(e.name));
    const done = new Set(res.map((e) => short(e.name)));
    const tags = [...w.document.querySelectorAll('script[src], link[rel="stylesheet"]')].map((e) => short(e.src || e.href));
    cy.writeFile(`cypress/probe/B10F_파일_${key}.json`, {
      시각: new Date().toLocaleString('ko-KR'), 주소: w.location.pathname, 불러온수: res.length,
      태그는있는데_응답기록없음: tags.filter((x) => /chunk|filter|\.js|\.css/.test(x) && !done.has(x)),
      파일: res.map((e) => ({ 이름: short(e.name), 코드: e.responseStatus, 크기: e.decodedBodySize, 시작초: Math.round(e.startTime / 100) / 10, 걸린ms: Math.round(e.duration) })),
      화면기록: pageLog.slice(),
    }, { log: false });
  });
};
// [12-22] 내용이 안 보일 때 브라우저가 화면을 그리고 있는지 기록 : 1초 동안 그리기 횟수(정상 30~60 안팎 · 창이 가려져 멈추면 0~1) · 창 상태 (판정에는 영향 없음)
const drawProbe = (label) => cy.window({ log: false }).then({ timeout: 10000 }, (w) => new Cypress.Promise((ok) => {
  let c = 0; let run = true;
  const f = () => { c += 1; if (run) w.requestAnimationFrame(f); };
  w.requestAnimationFrame(f);
  setTimeout(() => { run = false; ok({ 시각: new Date().toLocaleTimeString('ko-KR'), 초당그리기: c, 창상태: w.document.visibilityState, 창포커스: window.top.document.hasFocus() }); }, 1000);
})).then((r) => note(`그리기_${label}`, r));
const ensureOpen = (tab, n = 0, clicks = 0, reopened = false, histWait = 0, histReloaded = false) => pane(tab).then(($p) => {
  const p = $p[0];
  const closed = SECTIONS.filter((S) => { const c = sectionCard(p, S.name); return c && !S.filled(c) && !(S.name === LIST_SEC ? listShown(p) : hasHist(p)); }); // [12-23] 변경 이력 표도 탭 전체에서 찾음 (제목 상자 밖에 그려져 늘 「표 없음」 → 불필요한 새로고침)
  if (!closed.length) { fileProbe(tab.label, '정상'); return; }
  // [12-22] 이 화면을 열 때 화면 파일(chunk-*.css) 요청이 가끔 끊겨 목록 · 변경 이력 표가 통째로 빠짐
  //   (.21 접속 로그 : 12-07~12-17 이전 버전 68번 열어 14건 · 12-22 2.9.15.0 263번 열어 70건 — 두 PC 모두, 2.9.15.0 에서 새로 생긴 것 아님)
  //   → 「파일 못 불러옴」 이 실제로 기록된 때만 화면을 다시 엶 (최대 5번 · 횟수는 B10F_관찰 「파일재시도_탭」). 파일은 다 왔는데 표가 없으면 다시 열지 않고 아래에서 그대로 실패
  const lost = pageLog.filter((x) => x.종류 === '파일 못 불러옴' && /\/static\/(css|js)\//.test(x.내용)).map((x) => x.내용.replace(/^.*\//, ''));
  if (lost.length && fileRetry < 5) {
    fileRetry += 1;
    fileProbe(tab.label, '안보임');
    fileRetryLog[tab.label] = [...(fileRetryLog[tab.label] || []), `${new Date().toLocaleTimeString('ko-KR')} ${[...new Set(lost)].join(', ')}`];
    note(`파일재시도_${tab.label}`, fileRetryLog[tab.label]);
    goTab(tab);
    ensureOpen(tab);
    return;
  }
  if (n < 8) {
    if (n === 1 || n === 5) cy.wrap(sectionCard(p, closed[0].name), { log: false }).scrollIntoView({ log: false, ensureScrollable: false });
    cy.wait(1000, { log: false });
    ensureOpen(tab, n + 1, clicks, reopened, histWait, histReloaded);
    return;
  }
  // [12-16] 펼친 화살표(down · expand_more)면 누르지 않음 (누르면 오히려 접힘)
  const toClick = closed.filter((S) => !isOpenArrow(arrowOf(sectionCard(p, S.name))));
  if (toClick.length && clicks < 2) {
    toClick.forEach((S) => {
      const c = sectionCard(p, S.name);
      const icon = arrowOf(c);
      note(`펼침_${tab.label}_${S.name}`, icon ? `접혀 있어 ${t(icon)} 클릭` : '접혀 있으나 화살표 못 찾음 — 제목 클릭');
      cy.wrap(icon || c.querySelector('.c-headline')).scrollIntoView().click({ force: true });
      cy.wait(1500);
    });
    ensureOpen(tab, 5, clicks + 1, reopened, histWait, histReloaded);
    return;
  }
  if (closed.some((S) => S.name === LIST_SEC)) {
    drawProbe(tab.label);
    fileProbe(tab.label, '안보임');
    if (!reopened) {
      note(`펼침_${tab.label}_${LIST_SEC}`, `내용이 안 보임 (화살표 ${listArrow(p)}) — 새로고침 후 화면 다시 열기`);
      // [12-22 · 2.9.15.0] 메뉴로 다시 열기만으로는 계속 빈 채로 남음 (손으로 열면 「필터 목록 (0)」 표가 바로 보임 — 윤호 확인)
      //   → 제자리 새로고침으로 화면을 새로 그린 뒤 다시 엶
      cy.reload();
      cy.wait(4000);
      goTab(tab);
      ensureOpen(tab, 0, 0, true, 0, histReloaded);
      return;
    }
    note(`펼침_${tab.label}_${LIST_SEC}`, `화면을 다시 열어도 내용이 안 보임 (화살표 ${listArrow(p)})`);
    // [12-22] 원인 확인용 기록 : 그 순간 「등록 필터 상세 보기」 구역 안에 무엇이 있는지 (태그 · 글자 · 크기 · 화면 위치)
    {
      const c = sectionCard(p, LIST_SEC);
      const r = c ? c.getBoundingClientRect() : null;
      note(`구역기록_${tab.label}`, c ? {
        글자: t(c).slice(0, 300),
        크기: r ? `${Math.round(r.width)}x${Math.round(r.height)} @y${Math.round(r.top)}` : '',
        라벨: [...c.querySelectorAll('label')].map(t).slice(0, 5),
        표: [...c.querySelectorAll('table')].map((tb) => [...tb.querySelectorAll('thead th')].map(t).join('|')).slice(0, 3),
        자식태그: [...c.querySelectorAll('*')].slice(0, 40).map((e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}${shown(e) ? '' : '(숨김)'}`),
        보이는표수: [...p.querySelectorAll('table.v-datatable')].filter(shown).length,
      } : '구역 못 찾음');
      // 탭 내용 전체에서 표 · 「필터 목록」 글자 · 제목이 어떤 태그로 그려졌는지 (2.9.15.0 화면 구조 확인)
      const desc = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}${shown(e) ? '' : '(숨김)'}`;
      const chain = (e) => { const a = []; let x = e; for (let i = 0; x && x !== p && i < 6; i += 1, x = x.parentElement) a.push(desc(x)); return a.join(' < '); };
      const fl = [...p.querySelectorAll('*')].filter((e) => /^>?\s*필터 목록/.test(t(e)) && ![...e.children].some((c) => /필터 목록/.test(t(c))));
      note(`탭구조_${tab.label}`, {
        표: [...p.querySelectorAll('table')].map((tb) => `${chain(tb)} :: ${[...tb.querySelectorAll('th')].map(t).slice(0, 4).join('|')}`).slice(0, 4),
        필터목록글자: fl.map((e) => `${chain(e)} :: ${t(e)}`).slice(0, 3),
        제목: [...p.querySelectorAll('.c-headline')].map((e) => `${t(e)}${shown(e) ? '' : '(숨김)'}`),
        보이는가: shown(p), 높이: Math.round(p.getBoundingClientRect().height),
      });
      // 그 순간까지 이 테스트에서 오간 서버 요청 · 응답 코드 (목록 · 이력 요청이 실패했는지) → cypress/probe/B10F_구역_<탭>_net.json
      dumpNet(`B10F_구역_${tab.label.replace(/[^\w가-힣]+/g, '')}`);
    }
    return;
  }
  // [12-22 · 2.9.15.0] 특정 SQL 제외 : 등록 전 변경 이력 표가 늦게 그려져 0건으로 읽고, 등록 뒤 85건(실제 84+1)으로 읽어 「등록 뒤 변경 이력 수」 실패
  //   → 0건으로 보기 전 10초 더 기다리고, 그래도 없으면 새로고침 후 한 번 더 확인 (그 뒤에도 없을 때만 0건)
  if (histZero.has(tab.label)) return; // 이미 새로고침까지 해서 0건을 확인한 탭은 다시 기다리지 않음
  if (histWait < 10) { cy.wait(1000, { log: false }); ensureOpen(tab, n, clicks, reopened, histWait + 1, histReloaded); return; }
  if (!histReloaded) {
    note(`펼침_${tab.label}_변경 이력`, '펼쳐 있는데 표 없음 (10초) — 새로고침 후 다시 확인');
    cy.reload(); cy.wait(4000); goTab(tab);
    ensureOpen(tab, 0, 0, reopened, 0, true);
    return;
  }
  note(`펼침_${tab.label}_변경 이력`, '새로고침 뒤에도 표 없음 — 0건으로 봄');
  histZero.add(tab.label);
});
// check 가 통과할 때까지 다시 읽음 → 읽은 값을 넘김
const state = (tab, check) => { cy.then(() => { fileRetry = 0; }); ensureOpen(tab); return pane(tab).should(($p) => {
  expect($p.length, '보이는 탭 내용').to.eq(1);
  expect(listShown($p[0]), `${tab.label} 「등록 필터 상세 보기」 내용이 화면에 보임 (화살표 ${listArrow($p[0])})`).to.eq(true);
  if (check) check(readState($p));
}).then(($p) => readState($p)); };

// ---------- 동작 ----------
const saveBtn = (tab) => pane(tab).find('button, .v-btn').filter((i, e) => shown(e) && t(e) === '저장').first();
const typeIn = (tab, label, v) => {
  pane(tab).find(`input[aria-label="${label}"]`).first().clear({ force: true });
  if (v) pane(tab).find(`input[aria-label="${label}"]`).first().type(v, { force: true, delay: 0, parseSpecialCharSequences: false });
};
// 확인창이 뜨면 확인 · 예 · 삭제 · 저장 (문구는 관찰 기록)
const confirmAny = (name) => {
  cy.wait(1200);
  cy.get('body').then(($b) => {
    const $d = $b.find('.v-dialog--active').filter((i, e) => shown(e)).last();
    if (!$d.length) return;
    note(`${name}_확인창`, t($d[0]).slice(0, 300));
    const $ok = $d.find('button, .v-btn').filter((i, e) => shown(e) && /^(확인|예|삭제|저장|OK)$/i.test(t(e)));
    if ($ok.length) cy.wrap($ok.last()).click({ force: true });
  });
  cy.wait(1500);
};
// 안내(snack) : 동작 전에 떠 있는 안내를 닫고(clearSnack) → 동작 뒤 새로 뜬 안내를 최대 5초 기다려 기록(waitSnack)
const clearSnack = () => cy.get('body', { log: false }).then(($b) => {
  const $x = $b.find('.v-snack button, .v-snack .v-btn').filter((i, e) => shown(e));
  if ($x.length) { cy.wrap($x).click({ force: true, multiple: true }); cy.wait(600); }
});
const waitSnack = (name, left = 16) => cy.get('body', { log: false }).then(($b) => {
  const s = $b.find('.v-snack__content').filter((i, e) => shown(e)).toArray().map(t).filter(Boolean).join(' | ').replace(/\s*close$/, '');
  if (s || left <= 0) { note(`${name}_안내`, s || '(없음)'); return cy.wrap(s, { log: false }); }
  cy.wait(300, { log: false });
  return waitSnack(name, left - 1);
});
// 네트워크 기록 (화면 → 서버 요청 확인용) : beforeEach 의 @net
const NET_RE = /\/logcatch\/(?!.*\.(js|css|png|svg|ico|gif|woff2?|ttf|map)(\?|$))(?!.*(theme-data|module\/versions|api\/v1\/version|chart-data|widgets))/i;
const dumpNet = (name) => cy.get('@net.all', { log: false }).then((xs) => cy.writeFile(`cypress/probe/${name}_net.json`, xs.map((x) => ({
  m: x.request.method,
  url: x.request.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 250),
  st: x.response && x.response.statusCode,
  req: x.request.body ? (typeof x.request.body === 'string' ? x.request.body : JSON.stringify(x.request.body)).slice(0, 400) : null,
  body: x.response ? (typeof x.response.body === 'string' ? x.response.body : JSON.stringify(x.response.body || '')).slice(0, /filtering-policy/.test(x.request.url) ? 6000 : 500) : null
})).filter((x) => !/^<!DOCTYPE|^<html/i.test(x.body || '')), { log: false }));
const closeTop = () => cy.get('body').then(($b) => {
  const $d = $b.find('.v-dialog--active').filter((i, e) => shown(e)).last();
  if (!$d.length) return;
  const $x = $d.find('button, .v-btn, i').filter((i, e) => shown(e) && /^(취소|닫기|close|확인)$/.test(t(e)));
  if ($x.length) cy.wrap($x.last()).click({ force: true });
  else cy.get('body').type('{esc}', { force: true });
  cy.wait(1000);
});
// 업무시스템 할당 : SYS 선택 (없으면 첫 항목) → @sys
const pickSys = (tab) => {
  pane(tab).find('input[aria-label="업무시스템 할당"]').first().click({ force: true });
  cy.wait(1000);
  cy.get('.v-menu__content').filter((i, e) => shown(e) && e.querySelectorAll('.v-list__tile__title').length > 0).last().then(($m) => {
    const $tiles = $m.find('.v-list__tile__title').filter((i, e) => shown(e) && t(e));
    const $hit = $tiles.filter((i, e) => t(e) === SYS);
    const $use = $hit.length ? $hit.first() : $tiles.first();
    note('B10F_업무시스템_목록', $tiles.toArray().map(t).slice(0, 15));
    cy.wrap(t($use[0])).as('sys');
    cy.wrap($use).click({ force: true });
  });
  cy.wait(800);
  cy.get('body').type('{esc}', { force: true });
  cy.wait(500);
  cy.get('@sys').then((sys) => pane(tab).find('.v-chip').filter((i, e) => t(e).includes(sys)).should('have.length.at.least', 1));
};
const ensureSys = (tab) => cy.get('@sys').then((sys) => pane(tab).then(($p) => {
  if (!$p.find('.v-chip').toArray().some((e) => t(e).includes(sys))) pickSys(tab);
}));
// match 에 맞는 행을 하나씩 삭제 (삭제 아이콘 → 확인)
const deleteRows = (tab, match, name, left = 8) => pane(tab).then(($p) => {
  const tr = listTrs($p[0]).find((r) => match(t(r)));
  if (!tr || left <= 0) return;
  const icon = tr.querySelector('i.fa-trash');
  const b = icon && icon.closest('button');
  if (!b) { note(`${name}_삭제버튼`, '없음'); return; }
  cy.wrap(b).click({ force: true });
  confirmAny(name);
  cy.wait(1500);
  deleteRows(tab, match, name, left - 1);
});
const cleanup = () => {
  goTab(TABS.SQL);
  ensureOpen(TABS.SQL);   // [12-17] 목록이 늦게 보이면 남은 임시 값을 못 지우고 지나감 → 보일 때까지 기다린 뒤 삭제
  deleteRows(TABS.SQL, (s) => s.includes(PREFIX), 'B10F_정리');
};

// ---------- 전처리 설정 트리 ----------
const groupItems = () => cy.get('.vue-treeselect__list-item.vue-treeselect__indent-level-0').filter((i, e) => shown(e));
const groupLabel = (e) => t(e.querySelector('.vue-treeselect__label'));
const countOf = (s) => Number((s.match(/\((\d+)\)\s*$/) || [])[1]);
const kidsOf = (re) => groupItems().filter((i, e) => re.test(groupLabel(e))).first()
  .find('.vue-treeselect__list-item.vue-treeselect__indent-level-1').filter((i, e) => shown(e));
const formHas = (labels) => labels.forEach((l) => cy.get(`input[aria-label="${l}"]`).filter((i, e) => shown(e)).should('have.length.at.least', 1));
const policyName = () => cy.get('input[aria-label="정책명"]').filter((i, e) => shown(e)).first();
const filled = ($i) => String($i.val() || '').trim() !== '';
const kidLabel = (re) => kidsOf(re).first().find('label.text-label').filter((i, e) => shown(e)).first();
// 묶음 펼침 → 항목 수 = (N) → 첫 항목 선택 → 정책명 칸에 그 이름
//   [2026-11-12 실행] 항목의 .vue-treeselect__label 에 click(force) → 강조만 되고 오른쪽 폼은 빈 채로 남음
//   → 글자(label.text-label)를 실제 마우스로 클릭(realClick) · 안 되면 mousedown · 두 번 클릭 순서로 시도하고 된 방법을 기록
const treeCheck = (name, re) => groupItems().filter((i, e) => re.test(groupLabel(e))).should('have.length', 1).then(($g) => {
  const n = countOf(groupLabel($g[0]));
  note(`${name}_묶음`, groupLabel($g[0]));
  expect(n, `${name} 묶음 수`).to.be.at.least(0);
  if (!n) return;
  if (![...$g[0].querySelectorAll('.vue-treeselect__indent-level-1')].some(shown)) {
    cy.wrap($g.find('.vue-treeselect__option-arrow-container').first()).click({ force: true });
    cy.wait(1000);
  }
  kidsOf(re).should('have.length', n);
  kidLabel(re).then(($l) => {
    const kid = t($l[0]);
    cy.wrap($l).scrollIntoView().realClick();
    cy.wait(2000);
    policyName().then(($i) => {
      if (filled($i)) { note(`${name}_선택방법`, 'realClick'); return; }
      kidsOf(re).first().find('.vue-treeselect__option').first().trigger('mousedown', { button: 0, which: 1, force: true });
      cy.wait(2000);
      policyName().then(($j) => {
        if (filled($j)) { note(`${name}_선택방법`, 'mousedown'); return; }
        kidLabel(re).dblclick({ force: true });
        cy.wait(2000);
        policyName().then(($k) => note(`${name}_선택방법`, filled($k) ? 'dblclick' : '모두 안 됨'));
      });
    });
    dumpNet(name);
    A.dumpScreen(`${name}_선택`);
    policyName().should(($i) => {
      const v = String($i.val() || '').trim();
      expect(v, `${name} 항목 「${kid}」 선택 → 정책명`).to.not.eq('');
      expect(kid.includes(v) || v.includes(kid), `정책명 「${v}」 ↔ 트리 「${kid}」`).to.eq(true);
    });
  });
});

describe('10_Basic_검출_필터', () => {
  A.ignoreErrors();
  // [12-22 · 2.9.15.0] 「등록 필터 상세 보기」 · 「변경 이력」 표가 자동화에서만 아예 안 그려짐 (요청은 모두 200)
  //   → 화면 스크립트 오류가 조용히 무시되는지 확인 : 무시한 오류를 cypress/probe/B10F_화면오류.json 에 남김 (판정에는 영향 없음)
  Cypress.on('window:before:load', watchPage);
  const pageErrors = [];
  Cypress.on('uncaught:exception', (err) => {
    pageErrors.push({ 시각: new Date().toISOString(), 주소: (window.top && window.top.location && '') || '', 메시지: String(err && err.message).slice(0, 300), 위치: String(err && err.stack).split('\n').slice(0, 4).join(' / ').slice(0, 500) });
  });
  afterEach(() => { cy.writeFile('cypress/probe/B10F_화면오류.json', pageErrors, { log: false }); });

  beforeEach(() => {
    cy.intercept({ url: NET_RE }).as('net');
    A.loginAdmin();
  });

  after(() => {
    cy.log('🧹 임시 특정 SQL 제외 정리');
    A.loginAdmin();
    cleanup();
  });

  it('특정 SQL 제외 — 빈 값 · 설명 200자 · 등록 → 목록 · 변경 이력 → 같은 값 다시 등록 → 삭제', { retries: 0 }, () => {
    const T = TABS.SQL;
    const SQL = `SELECT 1 FROM ${PREFIX}${hms()}`;
    const DESC = `${PREFIX}설명 (Basic 자동화)`;
    cleanup();
    A.dumpScreen('B10F_1_시작');

    // ---------- 0. 화면 구성 · 실행 전 값 ----------
    state(T, (s) => {
      // 목록이 0건이라 표가 안 그려지면 머리 확인은 등록 뒤로 미룸 (등록 뒤 state 에서 목록 행 · 값 확인)
      if (!s.listMissing) expect(s.listHead.slice(0, 5), '필터 목록 머리').to.deep.eq(['특정 SQL', '설명', '업무시스템', 'Log Tracer', '삭제']);
      if (!s.histMissing) expect(s.histHead.slice(0, 4), '변경 이력 머리').to.deep.eq(['발생 일시', '관리자', 'IP', '조건']);
      expect(s.label, '필터 목록 (N) = 목록 전체 수').to.eq(s.listTotal);
      expect(s.list.filter((r) => r.join(' ').includes(PREFIX)).length, '남은 임시 값').to.eq(0);
    }).then((s) => {
      note('B10F_시작', { label: s.label, histTotal: s.histTotal, histTop: s.hist[0] || null, 변경이력표없음: !!s.histMissing });
      cy.wrap(s).as('base');
    });
    pane(T).within(() => {
      ['설명', '업무시스템 할당', 'Log Tracer'].forEach((l) => cy.get(`input[aria-label="${l}"]`).should('exist'));
      cy.get('input[aria-label="설명"]').should('have.attr', 'maxlength', '200');
      cy.get('.c-headline').then(($h) => {
        const hs = $h.toArray().map(t);
        ['Excluded SQL', '특정 SQL', '등록 필터 상세 보기', '변경 이력'].forEach((h) => expect(hs, '구역 제목').to.include(h));
      });
    });
    saveBtn(T).should('have.length', 1);

    // ---------- 1. 값 없이 저장 → 등록 안 됨 ----------
    typeIn(T, '특정 SQL', '');
    typeIn(T, '설명', `${PREFIX}빈값 확인`);
    saveBtn(T).then(($b) => note('B10F_빈값_저장버튼', A.isDisabled($b) ? '비활성' : '활성'));
    clearSnack();
    saveBtn(T).click({ force: true });
    confirmAny('B10F_빈값');
    waitSnack('B10F_빈값');
    A.dumpScreen('B10F_2_빈값저장');
    cy.wait(2000);
    cy.get('@base').then((b) => state(T, (s) => expect(s.label, '빈 값 저장 뒤 필터 수 (그대로)').to.eq(b.label)));

    // ---------- 2. 설명 200자 제한 ----------
    pane(T).find('input[aria-label="설명"]').first().clear({ force: true }).type('x'.repeat(201), { force: true, delay: 0 });
    pane(T).find('input[aria-label="설명"]').first().should(($i) => expect(String($i.val()).length, '설명 201자 입력 → 길이').to.eq(200));
    pane(T).should(($p) => expect(t($p[0]), '설명 글자 수 표시').to.include('200 / 200'));

    // ---------- 3. 등록 → 필터 목록 · 변경 이력 Add ----------
    typeIn(T, '특정 SQL', SQL);
    typeIn(T, '설명', DESC);
    pickSys(T);
    A.dumpScreen('B10F_3_입력');
    clearSnack();
    saveBtn(T).click({ force: true });
    confirmAny('B10F_등록');
    // [관찰 2026-11-12] 등록(저장) 뒤 안내가 「삭제했습니다.」로 뜸 → 기록만 (Mantis 등록 대상)
    waitSnack('B10F_등록').then((m) => {
      note('B10F_관찰_등록안내', /삭제/.test(m) ? `저장인데 「${m}」` : (m || '(없음)'));
      // [2.9.9.0 해결 반영] Mantis 0038997 (!1484) — 관찰 → 확인 조건
      expect(m || '', '등록(저장) 뒤 안내가 「삭제했습니다.」가 아님 (0038997)').to.not.match(/삭제/);
    });
    cy.get('@base').then((b) => cy.get('@sys').then((sys) => {
      state(T, (s) => {
        expect(s.label, '등록 뒤 필터 수').to.eq(b.label + 1);
        expect(s.listTotal, '등록 뒤 목록 전체 수').to.eq(b.listTotal + 1);
        const row = s.list.find((r) => r[0] === SQL);
        expect(row, `필터 목록에 「${SQL}」`).to.not.eq(undefined);
        expect(row[1], '설명').to.eq(DESC);
        expect(row[2], '업무시스템').to.include(sys);
      });
      pane(T).find('input[aria-label="특정 SQL"]').first().then(($i) => note('B10F_등록뒤_입력칸', String($i.val() || '') || '(비움)'));
      // 변경 이력이 바로 안 바뀌면 화면을 다시 열어 확인 (관찰 기록)
      cy.wait(1500);
      pane(T).then(($p) => {
        const s = readState($p);
        if (s.histTotal !== b.histTotal + 1) { note('B10F_등록_변경이력_바로갱신', `안 됨 (${s.histTotal})`); goTab(T); }
      });
      state(T, (s) => {
        expect(s.histTotal, '등록 뒤 변경 이력 수').to.eq(b.histTotal + 1);
        // [12-16] 시작 때 변경 이력이 0건이라 머리를 못 봤으면 등록 뒤 여기서 확인
        expect(s.histHead.slice(0, 4), '변경 이력 머리 (등록 뒤)').to.deep.eq(['발생 일시', '관리자', 'IP', '조건']);
        const h = s.hist[0] || [];
        expect(h[3], '변경 이력 맨 위 조건').to.eq('Add');
        expect(h[1], '변경 이력 관리자').to.include(`(${A.ADMIN_ID()})`);
        if (b.hist[0]) expect(h[0] >= b.hist[0][0], `변경 이력 시각 ${h[0]} ≥ 이전 맨 위 ${b.hist[0][0]}`).to.eq(true);
      }).then((s) => note('B10F_등록_변경이력', s.hist[0]));
    }));
    A.dumpScreen('B10F_4_등록');
    dumpNet('B10F_등록');

    // ---------- 4. 변경 이력 Add 상세 (관찰) ----------
    pane(T).find('table.v-datatable').eq(1).find('tbody tr').first().find('a').filter((i, e) => t(e) === 'Add').first().click({ force: true });
    cy.wait(1500);
    cy.get('body').then(($b) => {
      const $d = $b.find('.v-dialog--active').filter((i, e) => shown(e)).last();
      note('B10F_변경이력_상세', $d.length ? t($d[0]).slice(0, 500) : '(창 없음)');
      if ($d.length) {
        A.dumpScreen('B10F_5_변경이력상세');
        note('B10F_변경이력_상세에_값', t($d[0]).includes(SQL));
        // [관찰 2026-11-12] 상세에 「Filter Group Type : Optional.empty」 (Java Optional 문자열이 그대로 보임) → 기록만 (Mantis 등록 대상)
        note('B10F_관찰_변경이력상세_Optional', /Optional\.(empty|\[)/.test(t($d[0])) ? '「Optional.empty」 보임' : '안 보임');
        // [2.9.9.0 해결 반영] Mantis 0038999 (!1497) — 관찰 → 확인 조건
        expect(t($d[0]), '변경 이력 상세에 「Optional.empty」 없음 (0038999)').to.not.match(/Optional\.(empty|\[)/);
      }
    });
    closeTop();

    // ---------- 5. 같은 값 다시 등록 (관찰 — 허용 여부만 기록) ----------
    typeIn(T, '특정 SQL', SQL);
    typeIn(T, '설명', DESC);
    ensureSys(T);
    pane(T).then(($p) => cy.wrap(readState($p).histTotal).as('histBeforeDup'));
    clearSnack();
    saveBtn(T).click({ force: true });
    confirmAny('B10F_중복');
    waitSnack('B10F_중복');
    cy.wait(2500);
    // [관찰 2026-11-12] 같은 값 다시 저장 → 목록은 1건 그대로(중복 안내 없음)인데 변경 이력에 Add 가 1건 더 남음 → 기록만 (Mantis 등록 대상)
    cy.get('@histBeforeDup').then((hb) => pane(T).then(($p) => {
      const s = readState($p);
      const n = s.list.filter((r) => r[0] === SQL).length;
      note('B10F_같은값_다시등록', n > 1 ? `허용됨 (${n}건)` : `막힘 (${n}건)`);
      note('B10F_관찰_같은값_변경이력', `${hb} → ${s.histTotal} (맨 위 ${s.hist[0] ? s.hist[0].join(' ') : '-'})`);
    }));
    A.dumpScreen('B10F_6_같은값');

    // ---------- 6. 삭제 → 목록에서 빠짐 · 변경 이력 Delete ----------
    clearSnack();
    deleteRows(T, (s) => s.includes(SQL), 'B10F_삭제');
    waitSnack('B10F_삭제');
    cy.get('@base').then((b) => {
      state(T, (s) => {
        expect(s.list.some((r) => r.join(' ').includes(PREFIX)), '삭제 뒤 임시 값').to.eq(false);
        expect(s.label, '삭제 뒤 필터 수 (실행 전과 같음)').to.eq(b.label);
      });
      cy.wait(1500);
      pane(T).then(($p) => {
        const s = readState($p);
        if (!s.hist[0] || s.hist[0][3] !== 'Delete') { note('B10F_삭제_변경이력_바로갱신', '안 됨'); goTab(T); }
      });
      state(T, (s) => {
        const h = s.hist[0] || [];
        expect(h[3], '변경 이력 맨 위 조건').to.eq('Delete');
        expect(h[1], '변경 이력 관리자').to.include(`(${A.ADMIN_ID()})`);
        expect(s.histTotal, '변경 이력 수 (Add · Delete 가 더해짐)').to.be.at.least(b.histTotal + 2);
      }).then((s) => note('B10F_삭제_변경이력', { top: s.hist[0], histTotal: s.histTotal }));
    });
    A.dumpScreen('B10F_7_삭제');
    dumpNet('B10F_삭제');
  });

  it('사용자 IP · 화면(URI) · CONTENT-TYPE 제외 탭 — 입력칸 · 필터 목록 (N) = 목록 전체 수 (조회만)', { retries: 0 }, () => {
    goTab(TABS.IP);
    [TABS.IP, TABS.URI, TABS.CT].forEach((T, k) => {
      if (k) switchTab(T);
      pane(T).within(() => {
        if (T === TABS.IP) ['#ipv4-address1', '#ipv4-address2', '#ipv4-address3', '#ipv4-address4'].forEach((s) => cy.get(s).should('have.attr', 'maxlength', '3'));
        ['설명', '업무시스템 할당', 'Log Tracer'].forEach((l) => cy.get(`input[aria-label="${l}"]`).should('exist'));
        cy.get('.c-headline').then(($h) => {
          const hs = $h.toArray().map(t);
          [T.head, '등록 필터 상세 보기', '변경 이력'].forEach((h) => expect(hs, `${T.label} 구역 제목`).to.include(h));
        });
      });
      saveBtn(T).should('have.length', 1);
      state(T, (s) => {
        expect(s.label, `${T.label} 필터 목록 (N) = 목록 전체 수`).to.eq(s.listTotal);
        expect(s.list.length, `${T.label} 첫 쪽 행 수`).to.eq(Math.min(5, s.listTotal));
        if (!s.listMissing) expect(s.listHead.slice(1, 5), `${T.label} 목록 머리`).to.deep.eq(['설명', '업무시스템', 'Log Tracer', '삭제']);
        // [12-10] should 안에서는 cy 명령을 쓸 수 없음 (등록 필터 0건일 때 cy.log 로 실패) → 0건 기록은 아래 then 의 note 로
        if (T.col && !s.listMissing) expect(s.listHead[0], `${T.label} 목록 첫 칸 머리`).to.eq(T.col);
        // [관찰] CONTENT-TYPE 제외 첫 칸 머리 : 아래 then 에서 기록만
        if (!s.histMissing) expect(s.histHead.slice(0, 4), `${T.label} 변경 이력 머리`).to.deep.eq(['발생 일시', '관리자', 'IP', '조건']);
        expect(s.list.filter((r) => r.join(' ').includes(PREFIX)).length, `${T.label} 임시 값 없음`).to.eq(0);
      }).then((s) => {
        if (s.listMissing) note(`B10F_탭_${T.label}_목록없음`, '등록 필터 0건 — 목록 표가 그려지지 않음 (2.9.9.0)');
        note(`B10F_탭_${T.label}`, { label: s.label, histTotal: s.histTotal, firstHead: s.listHead[0], histKinds: [...new Set(s.hist.map((r) => r[3]))] });
        if (!T.col) note('B10F_관찰_CONTENT-TYPE_첫칸머리', s.listHead[0] ? `「${s.listHead[0]}」` : '비어 있음');
      });
      A.dumpScreen(`B10F_8_탭${k + 1}`);
    });
  });

  it('전처리 파일 구분 · 사용자 계정 탐색 · 디코더 · 인코더 설정 — 트리 묶음 (N) = 항목 수 · 항목 선택 → 정책명 (조회만)', { retries: 0 }, () => {
    goFilterMenu();

    // 파일 구분 : 설정 (N) · 예외 (M)
    topTab('전처리 파일 구분 설정');
    formHas(['정책명', '기본 확장자', '파일 다운로드 대상 구분 유형', 'ContentType Value', '파일 다운로드 파일 명 구분 유형', 'ContentDisposition Key']);
    groupItems().should(($g) => {
      const ls = $g.toArray().map(groupLabel);
      expect(ls.some((s) => /^전처리 파일 구분 설정 \(\d+\)$/.test(s)), `파일 구분 묶음 ${ls}`).to.eq(true);
      expect(ls.some((s) => /^전처리 예외 파일 구분 설정 \(\d+\)$/.test(s)), '예외 파일 구분 묶음').to.eq(true);
    });
    treeCheck('B10F_파일구분', /^전처리 파일 구분 설정 \(/);
    A.dumpScreen('B10F_9_파일구분');

    // 사용자 계정 탐색
    topTab('전처리 사용자 계정 탐색 설정');
    formHas(['정책명', '유형', 'key', 'Log Tracer', '업무시스템 할당']);
    groupItems().should(($g) => expect($g.toArray().map(groupLabel).some((s) => /^전처리 사용자 계정 탐색 설정 \(\d+\)$/.test(s)), '계정 탐색 묶음').to.eq(true));
    treeCheck('B10F_계정탐색', /^전처리 사용자 계정 탐색 설정 \(/);
    A.dumpScreen('B10F_10_계정탐색');

    // 디코더
    topTab('전처리 디코더 설정');
    formHas(['정책명', '유형', '대상 (Target)', 'Log Tracer', '업무시스템 할당', 'URI']);
    treeCheck('B10F_디코더', /^전처리 디코더 설정 \(/);
    A.dumpScreen('B10F_11_디코더');

    // 인코더 : Request/Response Header/Body 4묶음
    topTab('전처리 인코더 설정');
    formHas(['정책명', 'Log Tracer', 'URI']);
    groupItems().should(($g) => {
      const ls = $g.toArray().map(groupLabel);
      ['Request Header', 'Response Header', 'Request Body', 'Response Body'].forEach((k) => expect(ls.some((s) => new RegExp(`^${k} \\(\\d+\\)$`).test(s)), `인코더 묶음 ${k}`).to.eq(true));
    });
    treeCheck('B10F_인코더', /^Request Header \(/);
    A.dumpScreen('B10F_12_인코더');
  });
});
