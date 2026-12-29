// ==========================================================
// 관리자페이지 > 관리 > 내부 파일 다운로드 > 생성된 파일 목록 조회 / 다운로드
//   [12-29 · 2.9.16.0] 옛 보고 화면(보고서 추가 → 내보내기)이 없어져 새 「보고 > 보고서」 기준으로 다시 작성
//   개발팀 답변(12-29)
//     - 새 화면에서 만든 보고서 PDF 는 tbr_opr_download_file 에 group_id = 35 로 기록되고 이 목록에 나와야 함 (생성자 본인 계정 · 허용 업무시스템 범위)
//     - 이미 만든 보고서를 다시 만들면 행이 추가되지 않고 시각은 처음 만든 때 그대로 → 처음 만든 날을 포함해 조회해야 함
//     - 검색 조건의 「월 정기점검 보고서」(10) 등은 옛 보고서용이라 새 보고서는 안 나옴 → 그룹 조건은 건드리지 않음
//   확인 : 보고서 생성 기록(report_renewal_output_history) → 파일 기록(group_id 35) → 화면 목록 (조회만 함 · 보고서 만들기는 Basic 06)
//   결과 : cypress/probe/D14_내부파일다운로드.json
//   이전 스크립트는 git 기록(커밋 cbd527ee)에 있음
// ==========================================================
const A = require('../../support/anomaly');
const S = require('../../support/status2916');
const { vis, tx } = S;

const OUT = { 시각: new Date().toISOString() };
const save = () => cy.writeFile('cypress/probe/D14_내부파일다운로드.json', OUT, { log: false });
const pg = (sql) => cy.task('queryPostgresDB', sql, { timeout: 60000, log: false }).then((rows) => {
  if (!rows) throw new Error(`DB 조회 실패 : ${sql.replace(/\s+/g, ' ').slice(0, 160)}`);
  return rows;
});

describe('로그캐치 Depth 관리자페이지 내부 파일 다운로드', () => {
  A.ignoreErrors();

  it('새 보고 화면에서 만든 보고서가 생성된 파일 목록에 표시됨', { retries: 0 }, () => {
    const owner = A.ADMIN_ID();

    // 1) DB : 보고서 생성 기록과 파일 기록
    pg(`select group_id::text as group_id, count(*)::text as n, max(seq)::text as last_seq, to_char(to_timestamp(max(start_time)) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') as last_at
        from logcatch.tbr_opr_download_file group by group_id order by group_id`).then((r) => { OUT.그룹별기록 = r; save(); });
    pg(`select history_seq::text as seq, output_owner, configuration_id, period_start::text as "from", period_end::text as "to", created_at::text as at,
        extract(epoch from created_at at time zone 'Asia/Seoul')::bigint::text as epoch
        from logcatch.report_renewal_output_history order by created_at desc limit 20`).then((r) => { OUT.생성기록 = r; save(); });
    // [12-29 17:08 수행] seq 를 글자로 바꾼 이름으로 정렬해 최근 행이 빠졌음 → d.seq (숫자)로 정렬
    pg(`select seq::text as seq, group_id::text as group_id, title, manager_id::text as manager_id, file_name, start_time::bigint::text as epoch,
        to_char(to_timestamp(start_time) at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI:SS') as at, status_cd::text as status_cd
        from logcatch.tbr_opr_download_file d where d.group_id = 35 order by d.seq desc limit 100`).then((r) => { OUT.파일기록 = r; save(); });
    cy.then(() => {
      const mine = OUT.생성기록.filter((h) => h.output_owner === owner);
      expect(mine.length, `${owner} 이 만든 보고서 기록 (없으면 보고 > 보고서에서 먼저 만들어야 함)`).to.be.greaterThan(0);
      // 번호가 같거나, 만든 시각이 5분 안에 있는 파일 기록을 짝으로 봄 (한 파일은 한 번만)
      const files = OUT.파일기록.filter((f) => f.group_id === '35');
      const used = new Set();
      OUT.짝 = mine.map((h) => {
        const f = files.find((x) => !used.has(x.seq) && x.seq === h.seq)
          || files.find((x) => !used.has(x.seq) && !mine.some((m) => m.seq === x.seq) && Math.abs(Number(x.epoch) - Number(h.epoch)) <= 300);
        if (f) used.add(f.seq);
        return { 보고서번호: h.configuration_id, 기간: `${h.from} ~ ${h.to}`, 생성: h.at, 파일: f ? { seq: f.seq, 이름: f.file_name, 제목: f.title, 시작: f.at, 상태: f.status_cd } : null };
      });
      OUT.파일기록_없는_보고서 = OUT.짝.filter((x) => !x.파일);
      save();
    });

    // 2) 화면 : 가장 먼저 만든 날의 하루 전부터 오늘까지 조회
    A.loginAdmin();
    cy.get('.g-IConfig', { timeout: 20000 }).filter(':visible').first().click({ force: true });
    cy.wait(2500);
    cy.contains('button.side-menu', '관리').click({ force: true });
    cy.wait(1000);
    cy.contains('.v-list__tile__title', '내부 파일 다운로드').click({ force: true });
    cy.wait(4000);
    cy.get('.v-btn__content').filter(':visible').contains('생성된 파일 목록 조회 / 다운로드').last().click({ force: true });
    cy.wait(3000);
    cy.contains('.c-headline', '검색 조건').should('exist');
    ['파일 다운로드 그룹', '제목', '파일 명', '시작 시간', '종료 시간', '조건'].forEach((h) => cy.get('th').filter(':visible').contains(h).should('exist'));
    cy.then(() => {
      const first = OUT.생성기록.filter((h) => h.output_owner === owner).map((h) => h.at.slice(0, 10)).sort()[0].split('-').map(Number);
      S.setDate(0, S.ymd(new Date(first[0], first[1] - 1, first[2] - 1)));
    });
    cy.get('body').then(($b) => { OUT.검색조건 = $b.find('.v-input:visible').toArray().map((e) => `${tx(e)} ${[...e.querySelectorAll('input')].map((i) => i.value).join(' ')}`.trim()).filter(Boolean); save(); });

    // 화면이 받은 응답도 남김 (조회 중 내부 예외가 나도 오류 없이 빈 목록으로 보일 수 있음 — 개발팀 답변)
    OUT.요청 = [];
    cy.intercept({ url: '**/logcatch/**', resourceType: /xhr|fetch/ }, (req) => {
      req.continue((res) => {
        const body = typeof res.body === 'string' ? res.body : JSON.stringify(res.body || '');
        if (!/\/(progress|alert)\/info|\/message$|symbol-code/.test(req.url)) OUT.요청.push({ 방식: req.method, 주소: decodeURIComponent(req.url.replace(/^https?:\/\/[^/]+/, '').replace(/Authorization=[^&]*/, 'Authorization=***')).slice(0, 500), 상태: res.statusCode, 응답: body.slice(0, 1500) });
      });
    });
    cy.get('.v-btn__content').filter(':visible').not(':contains("초기화")').contains('검색').click({ force: true });
    cy.wait(4000);
    cy.screenshot('D14_내부파일다운로드_조회', { capture: 'viewport', overwrite: true });

    // 3) 모든 쪽의 행을 모음
    OUT.화면 = [];
    const readPage = (left) => cy.get('body').then(($b) => {
      const rows = $b.find('tbody tr').toArray().filter((e) => vis(e) && e.querySelectorAll('td').length >= 6).map((e) => [...e.querySelectorAll('td')].map(tx));
      OUT.화면.push(...rows);
      const next = $b.find('button').toArray().filter((e) => vis(e) && /chevron_right$/.test(tx(e))).pop();
      if (!next || next.disabled || next.classList.contains('v-btn--disabled')) return;
      if (left <= 0) { OUT.화면_덜읽음 = true; return; }
      cy.wrap(next, { log: false }).click({ force: true });
      cy.wait(1500);
      readPage(left - 1);
    });
    readPage(40);

    // 4) 비교 : 파일 기록이 있는 보고서가 화면 목록에 나옴 (열 : 그룹 · 제목 · 파일 명 · 시작 · 종료 · 조건)
    cy.then(() => {
      // [Mantis 0039653 · 2.9.16.0] 그룹 「파일 다운로드 이력」 · 제목 「Report 번호 (기간)」 · 파일 명 report.pdf 로만 나와 보고서를 구분할 수 없음 → 판정하지 않고 화면 값을 기록 (수정 버전에서 재확인)
      // 파일 명은 모두 report.pdf 라 구분되지 않음 → 제목(Report 번호 (기간))과 시작 시간으로 비교
      OUT.비교 = OUT.짝.filter((x) => x.파일).map((x) => {
        const hit = OUT.화면.filter((r) => r[1] === x.파일.제목 && r[3] === x.파일.시작);
        return { 이름: `${x.파일.제목} ${x.파일.시작}`, DB: 1, 화면: hit.length, 행: hit[0] || null };
      });
      OUT.화면행수 = OUT.화면.length;
      save();
    });
    // 기록을 파일에 남긴 다음 판정
    cy.then(() => {
      expect(OUT.파일기록_없는_보고서.map((x) => `${x.보고서번호} ${x.기간} ${x.생성}`), '파일 기록(group_id 35)이 없는 보고서').to.deep.eq([]);
      OUT.비교.forEach((x) => expect(x.화면, `목록에 나온 「${x.이름}」 수 (DB ${x.DB})`).to.be.at.least(x.DB));
    });
  });
});
