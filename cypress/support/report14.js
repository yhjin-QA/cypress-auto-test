// ==========================================================
// 「개인정보접속 종합 보고서」(14) 데이터셋 ↔ 통계 테이블 비교 (계산만 함 · 화면 / DB 조회 없음)
//   사용 : Depth 03_1 「종합보고서」. 데이터셋 SQL(definition_json.generation_sql)을 읽고 같은 뜻으로 다시 계산
//   D     : { DS0031 : { rows : [...] } ... }  (열 이름은 소문자)
//   stats : { access, privacy, alert }  통계 원자료 행 (앞 달 1일부터)
//   ctx   : { from, to, day, 부분, ids, 부서, 원본, 유형원본, 누적 }
//   결과  : [{ 항목, 값 : { 출처 : 숫자 | 글자 }, 메모 }]
// ==========================================================
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
const sum = (a) => a.reduce((x, y) => x + Number(y || 0), 0);
const by = (rows, key, val) => rows.reduce((m, r) => { const k = String(key(r)); m[k] = (m[k] || 0) + Number(val(r) || 0); return m; }, {});
const maxOf = (m) => (Object.keys(m).length ? Math.max(...Object.values(m)) : null);
const addDays = (s, n) => { const [y, mo, d] = s.split('-').map(Number); const x = new Date(y, mo - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const dow = (s) => { const [y, mo, d] = s.split('-').map(Number); return ['일', '월', '화', '수', '목', '금', '토'][new Date(y, mo - 1, d).getDay()] + '요일'; };
const GROUPS = { 주민번호: [20001, 30101], 여권번호: [20006, 20007], 전화번호: [20013], 휴대전화번호: [20011, 30100] };
const groupOf = (t) => Object.keys(GROUPS).find((k) => GROUPS[k].includes(Number(t))) || '기타 전체';

const compare14 = (D, stats, ctx) => {
  const out = [];
  const R = (id) => (D[id] ? D[id].rows : null);
  const add = (항목, 값, 메모) => out.push({ 항목, 값, ...(메모 ? { 메모 } : {}) });
  const col = (id, k) => (R(id) ? sum(R(id).map((r) => r[k])) : null);
  // 이름표가 붙은 값 묶음 비교 : 어느 한쪽에만 있는 항목은 0
  const maps = (제목, M) => {
    const src = Object.entries(M).filter(([, m]) => m);
    [...new Set(src.flatMap(([, m]) => Object.keys(m)))].forEach((k) => add(`${제목} (${k})`, Object.fromEntries(src.map(([n, m]) => [n, m[k] || 0]))));
  };
  const mapOf = (id, key, val, where = () => true) => (R(id) ? by(R(id).filter(where), key, val) : null);

  const ids = ctx.ids.map(Number);
  const last = ctx.부분 ? addDays(ctx.day, -1) : ctx.to; // 보고서에 들어간 마지막 통계 날짜
  const within = (a, b) => (r) => r.stats_date >= a && r.stats_date <= b && ids.includes(Number(r.bsn_id || 0));
  const S = stats.access.filter(within(ctx.from, last));
  const SP = S.filter((r) => r.privacy_access_count > 0 || r.privacy_count > 0);
  const P = stats.privacy.filter(within(ctx.from, last));
  const L = stats.alert.filter(within(ctx.from, last));

  // ---- 1) 전체 합계 ----
  const month = ctx.from.slice(0, 7);
  const mrow = (id, k, v) => { const r = R(id) && R(id).find((x) => String(x[k]).slice(0, 7) === month); return r ? num(r[v]) : null; };
  const o = ctx.원본 || {};
  add('개인정보 개수 합계', { 통계테이블: sum(S.map((r) => r.privacy_count)), 원본: num(o.privacy_count), 전체: col('DS0032', 'totalcnt'), 업무시스템별: col('DS0031', 'privacycnt'), 유형별: col('DS0034', 'privacycount'), 업무시스템유형별: col('DS0059', 'totalprivacycnt'), 월간: mrow('DS0052', 'statmonth', 'totalprivacycnt'), 요일별: col('DS0057', 'totalprivacycnt'), 업무시스템요일별: col('DS0055', 'totalprivacycnt') });
  add('개인정보 접속 건수 합계', { 통계테이블: sum(S.map((r) => r.privacy_access_count)), 원본: num(o.privacy_access), 업무시스템별: col('DS0031', 'privacyrequestcnt'), 월간: mrow('DS0052', 'statmonth', 'totalprivacyrequestcnt'), 요일별: col('DS0057', 'totalprivacyrequestcnt'), 업무시스템요일별: col('DS0055', 'totalprivacyrequestcnt'), 로그현황: col('BI0001', 'privacy_access_count') });

  // ---- 2) 업무시스템별 ----
  maps('업무시스템별 개인정보 개수', { 통계테이블: by(SP, (r) => r.bsn_id, (r) => r.privacy_count), 업무시스템별: mapOf('DS0031', (r) => r.bsnid, (r) => r.privacycnt), 업무시스템유형별: mapOf('DS0059', (r) => r.bsnid, (r) => r.totalprivacycnt), 요일별합: mapOf('DS0055', (r) => r.bsnid, (r) => r.totalprivacycnt) });
  maps('업무시스템별 개인정보 접속 건수', { 통계테이블: by(SP, (r) => r.bsn_id, (r) => r.privacy_access_count), 업무시스템별: mapOf('DS0031', (r) => r.bsnid, (r) => r.privacyrequestcnt), 요일별합: mapOf('DS0055', (r) => r.bsnid, (r) => r.totalprivacyrequestcnt), 로그현황: mapOf('BI0001', (r) => r.bsn_id, (r) => r.privacy_access_count, (r) => Number(r.privacy_access_count) > 0) });
  if (R('DS0059')) {
    const T = { 주민번호: 'ppnprivacycnt', 여권번호: 'pptprivacycnt', 전화번호: 'phonprivacycnt', 휴대전화번호: 'mobileprivacycnt', '기타 전체': 'notinprivacycnt' };
    const st = by(P, (r) => `${r.bsn_id} · ${groupOf(r.privacy_type)}`, (r) => r.privacy_type_count);
    const tr = Object.assign({}, ...R('DS0059').map((r) => Object.fromEntries(Object.entries(T).map(([n, k]) => [`${r.bsnid} · ${n}`, Number(r[k])]))));
    maps('업무시스템 · 유형 묶음별 개수', { 통계테이블: st, 추이표: tr });
    const top5 = mapOf('DS0028', (r) => `${r.bsnid} · ${r.privacytypenm}`, (r) => r.privacycnt);
    if (top5) maps('업무시스템 TOP5 · 유형 묶음별 개수', { TOP5: top5, 추이표: Object.fromEntries(Object.keys(top5).map((k) => [k, tr[k] || 0])) });
  }

  // ---- 3) 유형별 ----
  maps('유형별 개인정보 개수', { 통계테이블: by(P, (r) => r.privacy_type, (r) => r.privacy_type_count), 원본: ctx.유형원본 || null, 유형별: mapOf('DS0034', (r) => r.privacytypecd, (r) => r.privacycount) });

  // ---- 4) 1위 항목 ----
  const top = (제목, id, k, m) => { if (R(id)) add(제목, { 보고서: R(id)[0] ? num(R(id)[0][k]) : null, 통계최대: maxOf(m) }); };
  top('개인정보 최다 업무시스템', 'DS0033', 'privacycnt', by(SP, (r) => r.bsn_id, (r) => r.privacy_count));
  top('개인정보 최다 유형', 'DS0035', 'privacycount', by(P, (r) => r.privacy_type, (r) => r.privacy_type_count));
  top('개인정보 최다 요일', 'DS0056', 'totalprivacycnt', by(SP, (r) => dow(r.stats_date), (r) => r.privacy_count));

  // ---- 5) 부서별 · 사용자별 : 데이터셋 SQL 은 기록 당시의 소속 부서마다 한 번씩 셈 (삭제된 부서는 「미등록」 하나로 묶음) ----
  const alive = new Set((ctx.부서 || []).filter((g) => Number(g.status_cd === null || g.status_cd === undefined ? 1 : g.status_cd) !== -1).map((g) => String(g.id)));
  const deptsOf = (r) => {
    const rec = String(r.dept_ids || '').replace(/[{}\s]/g, '').split(',').filter(Boolean);
    const list = rec.length ? rec : (Number(r.dept_id) > 0 ? [String(r.dept_id)] : []);
    return list.length ? [...new Set(list.map((d) => (alive.has(d) ? d : '미등록')))] : ['미등록'];
  };
  const spread = SP.flatMap((r) => deptsOf(r).map((d) => ({ ...r, d })));
  const deptKey = (v) => (v === null || v === undefined || String(v) === '0' ? '미등록' : String(v));
  const dP = by(spread, (r) => r.d, (r) => r.privacy_count);
  const dA = by(spread, (r) => r.d, (r) => r.privacy_access_count);
  const only = (m, keys) => (keys ? Object.fromEntries(Object.keys(keys).map((k) => [k, m[k] || 0])) : m);
  const g36 = mapOf('DS0036', (r) => deptKey(r.groupid), (r) => r.privacycnt);
  if (g36) {
    // 10위 안의 부서만 나옴
    maps('부서별 개인정보 개수', { 통계테이블: only(dP, g36), 부서TOP10: g36, 부서추이: only(mapOf('DS0060', (r) => deptKey(r.deptid), (r) => r.totalprivacycnt) || {}, g36) });
    maps('부서별 개인정보 접속 건수', { 통계테이블: only(dA, g36), 부서TOP10: mapOf('DS0036', (r) => deptKey(r.groupid), (r) => r.privacyrequestcnt) });
    const rest = Object.entries(dP).filter(([k]) => !(k in g36)).map(([, v]) => v);
    if (rest.length) add('부서 TOP10 밖의 최댓값이 10위보다 큰 수', { 큰수: rest.filter((v) => v > Math.min(...Object.values(g36))).length, 기대: 0 });
  }
  top('개인정보 최다 부서', 'DS0025', 'privacycnt', dP);
  const who = (r) => (Number(r.user_id) > 0 ? String(r.user_id) : `계정 ${r.user_account || ''}`);
  const uP = by(spread, (r) => `${r.d}|${who(r)}`, (r) => r.privacy_count);
  const uA = by(spread, (r) => `${r.d}|${who(r)}`, (r) => r.privacy_access_count);
  const line = (d, a, p) => `부서 ${d} · 접속 ${a} · 개수 ${p}`;
  const expU = Object.keys(uP).sort((a, b) => uP[b] - uP[a]).map((k) => line(k.split('|')[0], uA[k], uP[k]));
  if (R('DS0037')) {
    const got = R('DS0037').map((r) => line(deptKey(r.deptcd), Number(r.privacyrequestcnt), Number(r.privacycnt)));
    const left = [...expU];
    const miss = got.filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; });
    add('사용자 TOP30 : 통계에 같은 값이 없는 행 수', { 다른행: miss.length, 기대: 0 }, miss.length ? miss.slice(0, 5).join(' / ') : undefined);
    add('사용자 TOP30 행 수', { 보고서: got.length, 통계테이블: Math.min(30, expU.length) });
    const l20 = mapOf('DS0020', (r) => `${deptKey(r.deptcd)} ${r.username}`, (r) => r.privacycnt);
    if (l20) maps('사용자 TOP30 개수', { TOP30: mapOf('DS0037', (r) => `${deptKey(r.deptcd)} ${r.username}`, (r) => r.privacycnt), 유형표: l20 });
  }
  const uTot = { 통계_소속부서마다: sum(spread.map((r) => r.privacy_count)), 사용자전체: col('DS0039', 'privacycnt'), 비율표합: col('DS0021', 'privacycnt') };
  if (expU.length <= 30) Object.assign(uTot, { TOP30전체: col('DS0040', 'privacycnt'), TOP30행합: col('DS0037', 'privacycnt'), TOP30유형합: col('DS0038', 'privacycount') });
  add('사용자 부분 개인정보 개수 합계', uTot);
  const uReq = { 통계_소속부서마다: sum(spread.map((r) => r.privacy_access_count)), 사용자전체: col('DS0039', 'requestcnt'), 비율표합: col('DS0021', 'requestcnt') };
  if (expU.length <= 30) Object.assign(uReq, { TOP30전체: col('DS0040', 'requestcnt'), TOP30행합: col('DS0037', 'privacyrequestcnt') });
  add('사용자 부분 개인정보 접속 건수 합계', uReq);

  // ---- 6) 이상행위 · 소명 ----
  add('이상행위 건수 합계', { 통계테이블: sum(L.map((r) => r.alert_count)), 월간: mrow('DS0041', 'statmonth', 'totalalertcnt'), 정책별: col('DS0042', 'totalalertcnt'), 업무시스템별: col('DS0043', 'totalalertcnt'), 사용자전체: col('DS0047', 'totalalertcnt'), 비율표합: col('DS0046', 'totalalertcnt') });
  maps('정책별 이상행위 건수', { 통계테이블: by(L.filter((r) => r.alert_count > 0), (r) => r.alert_type, (r) => r.alert_count), 정책별: mapOf('DS0042', (r) => r.alertstandardtypecd, (r) => r.totalalertcnt) });
  const E = L.filter((r) => r.explanation_target_count > 0);
  const st = { 대상: sum(E.map((r) => r.explanation_target_count)), 승인: sum(E.map((r) => r.explanation_approved_count)) };
  const f = (R('DS0009') || [])[0] || {};
  add('소명 대상 건수', { 통계테이블: st.대상, 전체: col('DS0049', 'totaltargetcnt'), 정책별: col('DS0048', 'totaltargetcnt'), 점검보고서: num(f.target_count) });
  add('소명 승인 건수', { 통계테이블: st.승인, 전체: col('DS0049', 'totalcmplcnt'), 정책별: col('DS0048', 'totalcmplcnt'), 점검보고서: num(f.approved_count) });
  add('소명 미완료 건수', { 통계테이블: st.대상 - st.승인, 전체: col('DS0049', 'totalincmplcnt'), 정책별: col('DS0048', 'totalincmplcnt') });
  const eT = by(E, (r) => r.alert_type, (r) => r.explanation_target_count);
  maps('정책별 소명 대상 건수', { 통계테이블: eT, 정책별: mapOf('DS0048', (r) => r.alertstandardtypecd, (r) => r.totaltargetcnt) });

  // ---- 7) 기간별 추이 ----
  const prevFrom = `${addDays(ctx.from, -1).slice(0, 7)}-01`;
  const prev = stats.access.filter(within(prevFrom, addDays(ctx.from, -1)));
  const pm = (id, v) => { const r = R(id) && R(id).find((x) => String(x.statmonth).slice(0, 7) === prevFrom.slice(0, 7)); return r ? num(r[v]) : null; };
  add('앞 달 개인정보 개수', { 통계테이블: sum(prev.map((r) => r.privacy_count)), 월간: pm('DS0052', 'totalprivacycnt') });
  add('앞 달 개인정보 접속 건수', { 통계테이블: sum(prev.map((r) => r.privacy_access_count)), 월간: pm('DS0052', 'totalprivacyrequestcnt') });
  add('앞 달 이상행위 건수', { 통계테이블: sum(stats.alert.filter(within(prevFrom, addDays(ctx.from, -1))).map((r) => r.alert_count)), 월간: pm('DS0041', 'totalalertcnt') });
  (R('DS0053') || []).forEach((r) => {
    const n = Number(String(r.tsort).match(/\d+/)[0]);
    const b = addDays(ctx.to, -7 * (n - 1)); const a = addDays(ctx.to, -7 * n + 1);
    const w = stats.access.filter(within(a, b < last ? b : last));
    add(`${r.tsort} 개인정보 개수 (${a} ~ ${b})`, { 통계테이블: sum(w.map((x) => x.privacy_count)), 주간: num(r.totalprivacycnt) });
    add(`${r.tsort} 개인정보 접속 건수 (${a} ~ ${b})`, { 통계테이블: sum(w.map((x) => x.privacy_access_count)), 주간: num(r.totalprivacyrequestcnt) });
  });
  if ((R('DS0054') || []).length) {
    const from = addDays(ctx.to, -14); // 최근 2주 (첫 날짜는 접속이 있는 날부터 나옴)
    const first = R('DS0054').map((r) => r.statsdate).sort()[0];
    const w = stats.access.filter(within(first < from ? first : from, last)).filter((r) => (r.privacy_access_count > 0 || r.privacy_count > 0) && r.stats_date >= first);
    maps('일간 개인정보 개수', { 통계테이블: by(w, (r) => r.stats_date, (r) => r.privacy_count), 일간: mapOf('DS0054', (r) => r.statsdate, (r) => r.totalprivacycnt) });
    maps('일간 개인정보 접속 건수', { 통계테이블: by(w, (r) => r.stats_date, (r) => r.privacy_access_count), 일간: mapOf('DS0054', (r) => r.statsdate, (r) => r.totalprivacyrequestcnt) });
  }
  maps('요일별 개인정보 개수', { 통계테이블: by(SP, (r) => dow(r.stats_date), (r) => r.privacy_count), 요일별: mapOf('DS0057', (r) => r.isodowdate, (r) => r.totalprivacycnt), 업무시스템요일별: mapOf('DS0055', (r) => r.isodowdate, (r) => r.totalprivacycnt) });
  maps('요일별 개인정보 접속 건수', { 통계테이블: by(SP, (r) => dow(r.stats_date), (r) => r.privacy_access_count), 요일별: mapOf('DS0057', (r) => r.isodowdate, (r) => r.totalprivacyrequestcnt), 업무시스템요일별: mapOf('DS0055', (r) => r.isodowdate, (r) => r.totalprivacyrequestcnt) });

  // ---- 8) 누적 보관 현황 ----
  add('누적 개인정보 개수', { 전체: col('DS0063', 'totalcount'), 업무시스템별합: col('DS0062', 'totalcount'), 통계테이블: ctx.누적 ? sum(Object.values(ctx.누적).map((x) => x.n)) : null });
  if (ctx.누적 && R('DS0062')) {
    maps('업무시스템별 누적 개인정보 개수', { 보고서: mapOf('DS0062', (r) => r.bsnid, (r) => r.totalcount), 통계테이블: Object.fromEntries(Object.entries(ctx.누적).map(([k, x]) => [k, Number(x.n)])) });
    maps('업무시스템별 누적 접속 건수', { 보고서: mapOf('DS0062', (r) => r.bsnid, (r) => r.accesscount), 통계테이블: Object.fromEntries(Object.entries(ctx.누적).map(([k, x]) => [k, Number(x.a)])) });
  }
  return { rows: out, 사용자전체: col('DS0039', 'privacycnt'), 보고서전체: col('DS0032', 'totalcnt'), 사용자전체접속: col('DS0039', 'requestcnt'), 보고서전체접속: col('DS0031', 'privacyrequestcnt') };
};
module.exports = { compare14 };
