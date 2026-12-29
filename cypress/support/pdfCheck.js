// ==========================================================
// [12-29] 보고서 PDF 의 표 ↔ 데이터셋 결과 비교 (계산만 함) — Depth 03_2 「PDF」
//   lines : support/pdfText.js 의 결과, D : { DS0002 : { rows : [...] } ... } (열 이름은 소문자)
//   데이터셋의 한 행 = PDF 한 줄에 이름과 숫자가 같은 순서로 있는지. 날짜 칸은 이름에서 뺌. 이름이 길어 위아래로 나뉘면 가까운 줄(±13)의 글자를 이어서 봄
// ==========================================================
const n = (v) => Number(v || 0);
const TYPES = ['ppnprivacycnt', 'pptprivacycnt', 'phonprivacycnt', 'mobileprivacycnt', 'notinprivacycnt'];
const RULES = {
  '월 정기점검 보고서': [
    ['DS0009', '점검 현황 요약', () => [], ['access_count', 'privacy_access_count', 'download_count', 'privacy_count']],
    ['DS0009', '소명 진행 상태', () => [], ['target_count', 'pending_count', 'processing_count', 'approved_count']],
    ['DS0002', '접속 기록 현황', (r) => [r.itemname], ['lastmonthcount', 'monthcount']],
    ['DS0003', '개인정보 유형별 처리 현황', (r) => [r.itemname], ['lastmonthcount', 'monthcount']],
    ['DS0077', '이상행위 소명 대상 현황', (r) => [r.codemsg], ['totaltargetcnt', 'totalincmplcnt', 'totalcmplcnt']],
    ['DS0078', '업무 시스템 현황', (r) => [r.nm], ['requestcount', 'privacyaccesscount', 'privacyusagecount', 'reasoncount', 'totalusercount', 'privacyusercount']],
    ['DS0080', '취급 부서 TOP 10', (r) => [r.groupname], ['usercount', 'requestcount', 'filecount', 'cmplcount']],
    ['DS0081', '취급자 TOP 10', (r) => [r.username, r.groupname], ['requestcount', 'filecount', 'cmplcount']],
    ['DS0000', '지난 달의 2배 이상 (접속 건수)', (r) => [r.username, r.groupname], ['lastmonthcount', 'monthcount']],
    ['DS0010', '지난 달의 2배 이상 (검출 항목 수)', (r) => [r.username, r.groupname], ['lastmonthcount', 'monthcount']],
    ['BI0001', '업무시스템별 로그 점검', (r) => [r.system_name], ['privacy_access_count', 'non_privacy_access_count', 'privacy_download_count', 'non_privacy_download_count']],
  ],
  '개인정보접속 종합 보고서': [
    ['DS0009', '점검 현황 요약', () => [], ['access_count', 'privacy_access_count', 'download_count', 'privacy_count']],
    ['DS0009', '소명 진행 상태', () => [], ['target_count', 'pending_count', 'processing_count', 'approved_count']],
    ['DS0031', '업무 시스템별 현황', (r) => [r.bsnnm], ['privacyrequestcnt', 'privacycnt']],
    ['DS0034', '유형별 검출 현황', (r) => [r.privacytypenm], ['privacycount']],
    ['DS0036', '부서별 현황 TOP 10', (r) => [r.groupname], ['privacyrequestcnt', 'privacycnt']],
    ['DS0037', '개인별 현황 TOP 30', (r) => [r.groupname, r.username], ['privacyrequestcnt', 'privacycnt']],
    ['DS0020', '개인별 유형 TOP 30', (r) => [r.username, r.groupname], ['privacyrrncnt', 'privacypncnt', 'privacyphcnt', 'privacymobilecnt', 'privacynotcnt']],
    ['DS0042', '이상행위별 탐지 현황', (r) => [r.msg], ['totalalertcnt']],
    ['DS0048', '후속조치 내역', (r) => [r.codemsg], ['totaltargetcnt', 'totalcmplcnt']],
    ['DS0059', '업무 시스템별 개인정보 유형', (r) => [r.bsnnm], TYPES],
    ['DS0060', '부서별 개인정보 유형', (r) => [r.groupname], TYPES],
    ['DS0062', '생성 / 보관 현황', (r) => [r.bsnnm], ['accesscount', 'totalcount']],
  ],
};
const pack = (s) => String(s === null || s === undefined ? '' : s).replace(/[\s|]/g, '');
const cellNum = (c) => { const m = c.trim().match(/^(-?[\d,]+)\s*(건|개|명)?$/); return m ? Number(m[1].replace(/,/g, '')) : null; };
const checkPdf = (report, lines, D) => {
  const L = lines.map((l) => { const c = l.글자.split(' | '); return { ...l, 숫자: c.map(cellNum).filter((x) => x !== null), 이름: pack(c.filter((x) => cellNum(x) === null && !/^\d{4}-\d{2}-\d{2}$/.test(x.trim())).join('')) }; });
  const near = (l) => pack(L.filter((x) => x.쪽 === l.쪽 && Math.abs(x.y - l.y) <= 13 && (x === l || !x.숫자.length)).map((x) => x.이름).join(''));
  // 두 칸의 이름이 함께 나뉘면 글자가 섞임(「testUser(임시」 「임시등록」 「등록)」) → 순서대로 들어 있는지로 봄
  const inOrder = (x, t) => { let i = 0; [...t].forEach((c) => { if (c === x[i]) i += 1; }); return i === x.length; };
  const has = (l, want) => l.숫자.some((_, i) => want.every((w, k) => l.숫자[i + k] === w));
  return RULES[report].filter(([id]) => D[id]).map(([id, 제목, label, keys]) => {
    const rows = D[id].rows;
    const noKey = rows.length ? keys.filter((k) => !(k in rows[0])) : [];
    const bad = rows.filter((r) => {
      const want = keys.map((k) => n(r[k])); const names = label(r).map(pack);
      return !L.some((l) => has(l, want) && names.every((x) => near(l).includes(x) || inOrder(x, near(l))));
    }).map((r) => `${label(r).join(' / ')} ${keys.map((k) => n(r[k])).join(' · ')}`.trim());
    return { id, 제목, 행: rows.length, 못찾음: bad, 없는열: noKey };
  });
};
module.exports = { checkPdf, RULES };
