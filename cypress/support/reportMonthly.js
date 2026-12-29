// ==========================================================
// [12-29] 「월간 개인정보 처리행위 점검 보고서」(11) · 「월 정기점검 보고서」(16) 데이터셋 ↔ 통계 테이블 비교 (계산만 함)
//   사용 : Depth 03_2 「월간보고서」. 데이터셋 SQL 과 같은 뜻으로 통계 원자료에서 다시 계산
//   D     : { DS0002 : { rows : [...] } ... } (열 이름은 소문자)
//   stats : { access, alert } 통계 원자료 행 (앞 달 1일부터)
//   ctx   : { from, last, prevFrom, prevTo, ids, 부서, 사용자?, 메뉴?, 백업?, 디스크?, 무결성? }
//   부서 단위는 데이터셋 SQL 대로 「소속 부서마다 한 번씩」 셈 (Mantis 0039654 와 같은 방식 → 고쳐지면 기대값도 바꿀 것)
// ==========================================================
const n0 = (v) => Number(v || 0);
const sum = (a, k) => a.reduce((x, r) => x + n0(r[k]), 0);
const uniq = (a) => new Set(a).size;
const group = (rows, key) => rows.reduce((m, r) => { const k = String(key(r)); (m[k] = m[k] || []).push(r); return m; }, {});

const compareMonthly = (D, stats, ctx) => {
  const out = [];
  const add = (항목, 값, 메모) => out.push({ 항목, 값, ...(메모 ? { 메모 } : {}) });
  const R = (id) => (D[id] ? D[id].rows : null);
  const ids = ctx.ids.map(Number);
  const inn = (a, b) => (r) => r.stats_date >= a && r.stats_date <= b && ids.includes(n0(r.bsn_id));
  const cur = stats.access.filter(inn(ctx.from, ctx.last));
  const old = stats.access.filter(inn(ctx.prevFrom, ctx.prevTo));
  const al = stats.alert.filter(inn(ctx.from, ctx.last)).filter((r) => n0(r.explanation_target_count) > 0);
  const alOld = stats.alert.filter(inn(ctx.prevFrom, ctx.prevTo)).filter((r) => n0(r.explanation_target_count) > 0);
  const known = (rows) => uniq(rows.filter((r) => n0(r.user_id) > 0).map((r) => String(r.user_id)));
  const unknown = (rows) => uniq(rows.filter((r) => n0(r.user_id) < 1 && String(r.user_account || '').trim() && r.user_account !== 'Unknown User').map((r) => r.user_account));
  const isP = (r) => n0(r.privacy_access_count) > 0 || n0(r.privacy_count) > 0;

  // ---- 점검 현황 (지난 달 · 이번 달) ----
  const calc = (a, e) => ({
    '접속 건수': sum(a, 'access_count'), '개인정보 접속 건수': sum(a, 'privacy_access_count'),
    'IP 사용 (수)': uniq(a.map((r) => r.user_ip).filter((x) => x && x !== 'Unknown IP')),
    '등록 정보 사용자 (명)': known(a), '미등록 정보 사용자 (명)': unknown(a), '이상행위 소명 대상 (건)': sum(e, 'explanation_target_count'),
  });
  const now = calc(cur, al); const prev = calc(old, alOld);
  (R('DS0002') || []).forEach((r) => {
    const k = String(r.itemname).trim();
    if (!(k in now)) { add(`점검 현황 「${k}」 (알 수 없는 항목)`, { 보고서: n0(r.monthcount), 통계테이블: null }); return; }
    add(`점검 현황 「${k}」 이번 달`, { 보고서: n0(r.monthcount), 통계테이블: now[k] });
    add(`점검 현황 「${k}」 지난 달`, { 보고서: n0(r.lastmonthcount), 통계테이블: prev[k] });
  });

  // ---- 이상행위 소명 (정책별) ----
  const byPol = group(al, (r) => r.alert_type);
  [['DS0005', 'monthtarget', 'monthcount', 'monthcountsub', '월간'], ['DS0077', 'totaltargetcnt', 'totalincmplcnt', 'totalcmplcnt', '월 정기점검']].forEach(([id, t, p, c, name]) => {
    if (!R(id)) return;
    const got = group(R(id), (r) => r.alertstandardtypecd);
    [...new Set([...Object.keys(byPol), ...Object.keys(got)])].forEach((k) => {
      const e = byPol[k] || []; const g = (got[k] || [{}])[0];
      add(`${name} 소명 대상 (정책 ${k})`, { 보고서: n0(g[t]), 통계테이블: sum(e, 'explanation_target_count') });
      add(`${name} 소명 진행 (정책 ${k})`, { 보고서: n0(g[p]), 통계테이블: sum(e, 'explanation_processing_count') });
      add(`${name} 소명 승인 (정책 ${k})`, { 보고서: n0(g[c]), 통계테이블: sum(e, 'explanation_approved_count') });
    });
  });

  // ---- 업무시스템 현황 ----
  ids.forEach((b) => {
    const a = cur.filter((r) => n0(r.bsn_id) === b); const p = a.filter(isP);
    const ok = sum(al.filter((r) => n0(r.bsn_id) === b), 'explanation_approved_count');
    const x = (R('DS0004') || []).find((r) => n0(r.bsnsystemid) === b); const y = (R('DS0078') || []).find((r) => n0(r.bsnsystemid) === b);
    const nm = (x || y || {}).nm || b;
    const v = (o, k) => (o ? n0(o[k]) : null);
    add(`업무시스템 ${nm} 접속 건수`, { 월간: v(x, 'requestcount'), 월정기점검: v(y, 'requestcount'), 통계테이블: sum(a, 'access_count') });
    add(`업무시스템 ${nm} 개인정보 접속 건수`, { 월간: v(x, 'privacycount'), 월정기점검: v(y, 'privacyaccesscount'), 통계테이블: sum(p, 'privacy_access_count') });
    add(`업무시스템 ${nm} 소명 승인`, { 월간: v(x, 'reasoncount'), 월정기점검: v(y, 'reasoncount'), 통계테이블: ok });
    if (x) add(`업무시스템 ${nm} 정보 사용자 (월간)`, { 보고서: v(x, 'usercount'), 통계테이블: known(p) });
    if (y) {
      add(`업무시스템 ${nm} 개인정보 검출 항목 수`, { 보고서: v(y, 'privacyusagecount'), 통계테이블: sum(a, 'privacy_count') });
      add(`업무시스템 ${nm} 전체 사용자`, { 보고서: v(y, 'totalusercount'), 통계테이블: known(a) + unknown(a) });
      add(`업무시스템 ${nm} 개인정보 취급자`, { 보고서: v(y, 'privacyusercount'), 통계테이블: known(p) + unknown(p) });
    }
  });

  // ---- 부서 TOP 10 ----
  const alive = new Set((ctx.부서 || []).filter((g) => Number(g.status_cd === null || g.status_cd === undefined ? 1 : g.status_cd) !== -1).map((g) => String(g.id)));
  const deptsOf = (r) => {
    const rec = String(r.dept_ids || '').replace(/[{}\s]/g, '').split(',').filter(Boolean);
    const list = rec.length ? rec : (n0(r.dept_id) > 0 ? [String(r.dept_id)] : []);
    return list.length ? [...new Set(list.map((d) => (alive.has(d) ? d : '미등록')))] : ['미등록'];
  };
  const spreadBy = (rows) => rows.flatMap((r) => deptsOf(r).map((d) => ({ ...r, d })));
  const dk = (v) => (v === null || v === undefined || String(v) === '0' ? '미등록' : String(v));
  const byDept = group(spreadBy(cur), (r) => r.d);
  const top = Object.entries(byDept).map(([d, a]) => ({ d, n: sum(a, 'access_count') })).sort((a, b) => b.n - a.n).slice(0, 10);
  ['DS0079', 'DS0080'].filter((id) => R(id)).forEach((id) => {
    const nk = id === 'DS0079' ? 'requestcntsum' : 'requestcount';
    add(`${id} 부서 TOP 10 순서대로 접속 건수`, { 보고서: R(id).map((r) => n0(r[nk])).join(','), 통계테이블: top.map((x) => x.n).join(',') });
    R(id).forEach((r) => {
      const d = dk(r.deptid === undefined ? r.groupid : r.deptid); const a = byDept[d] || []; const nm = r.deptnm || r.groupname;
      add(`${id} 부서 ${nm} 접속 건수`, { 보고서: n0(r[nk]), 통계테이블: sum(a, 'access_count') });
      if (id !== 'DS0080') return;
      add(`${id} 부서 ${nm} 정보 사용자`, { 보고서: n0(r.usercount), 통계테이블: known(a) });
      add(`${id} 부서 ${nm} 파일 다운로드`, { 보고서: n0(r.filecount), 통계테이블: sum(a, 'download_count') });
      add(`${id} 부서 ${nm} 소명 승인`, { 보고서: n0(r.cmplcount), 통계테이블: sum(al.filter((x) => (alive.has(String(x.dept_id)) ? String(x.dept_id) : '미등록') === d), 'explanation_approved_count') });
    });
  });

  // ---- 취급자 TOP 10 ----
  const uk = (r) => (n0(r.user_id) > 0 ? String(r.user_id) : `계정:${r.user_account || ''}`);
  const nameOf = (r) => (n0(r.user_id) > 0 ? ((ctx.사용자 || {})[String(r.user_id)] || null) : (r.user_account || '미등록'));
  // 목록에서 같은 줄을 하나씩 지워 가며 통계에 없는 줄을 찾음
  const missing = (got, exp) => { const left = [...exp]; return got.filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; }); };
  if (R('DS0081')) {
    const U = Object.entries(group(cur, uk)).map(([k, a]) => ({ 이름: ctx.사용자 ? nameOf(a[0]) || '미등록' : '', n: sum(a, 'access_count'), f: sum(a, 'download_count'), c: sum(al.filter((x) => uk(x) === k), 'explanation_approved_count') })).sort((a, b) => b.n - a.n);
    add('취급자 TOP 10 순서대로 접속 건수', { 보고서: R('DS0081').map((r) => n0(r.requestcount)).join(','), 통계테이블: U.slice(0, 10).map((x) => x.n).join(',') });
    const bad = missing(R('DS0081').map((r) => `${ctx.사용자 ? r.username : ''} · 접속 ${n0(r.requestcount)} · 다운로드 ${n0(r.filecount)} · 승인 ${n0(r.cmplcount)}`), U.map((x) => `${x.이름} · 접속 ${x.n} · 다운로드 ${x.f} · 승인 ${x.c}`));
    add('취급자 TOP 10 : 통계에 같은 값이 없는 행 수', { 다른행: bad.length, 기대: 0 }, bad.slice(0, 5).join(' / ') || undefined);
  }

  // ---- 지난 달의 2배 이상 (부서 · 취급자 · 메뉴 · 행위) ----
  if (ctx.메뉴) {
    const M = Object.fromEntries(ctx.메뉴.map((m) => [String(m.id), m]));
    const act = (r) => {
      const m = M[String(r.menu_id)]; const expr = m && String(m.action_type_expression || '').trim();
      if ((!n0(r.menu_id) || expr) && n0(r.user_action_type) > 0) return n0(r.user_action_type);
      return m ? n0(m.action_type_cd) : 0;
    };
    const key = (r) => [uk(r), r.d, r.menu_id === undefined ? null : r.menu_id, act(r)].join('|');
    const A = group(spreadBy(cur), key); const B = group(spreadBy(old), key);
    [['DS0000', 'privacy_access_count', '개인정보 접속 건수'], ['DS0010', 'privacy_count', '개인정보 검출 항목 수']].filter(([id]) => R(id)).forEach(([id, c, nm]) => {
      const exp = Object.keys(B).map((k) => ({ a: sum(B[k], c), b: sum(A[k] || [], c) })).filter((x) => x.a > 0 && x.b >= x.a * 2).map((x) => `${x.a} → ${x.b}`);
      const got = R(id).map((r) => `${n0(r.lastmonthcount)} → ${n0(r.monthcount)}`);
      add(`지난 달의 2배 이상 (${nm}) 행 수`, { 보고서: got.length, 통계테이블: exp.length });
      const bad = [...missing(got, exp).map((x) => `보고서에만 ${x}`), ...missing(exp, got).map((x) => `통계에만 ${x}`)];
      add(`지난 달의 2배 이상 (${nm}) 값이 다른 행 수`, { 다른행: bad.length, 기대: 0 }, bad.slice(0, 5).join(' / ') || undefined);
    });
  }

  // ---- 백업 · 디스크 · 위변조 점검 ----
  // 백업 이력은 보고서를 만든 뒤에도 늘어남(운영 이력은 30일쯤 지나 백업됨) → 보고서에 있는 파일이 백업 이력과 같은지 보고, 보고서에 없는 파일은 적어만 둠
  if (ctx.백업 && R('DS0006')) {
    const H = Object.fromEntries(ctx.백업.map((r) => [r.p, r.s || null]));
    const rows = R('DS0006');
    const bad = rows.filter((r) => !(r.filepath in H) || H[r.filepath] !== (r.useforgery || null));
    add('백업 이력과 상태가 다르거나 없는 보고서 행 수', { 다른행: bad.length, 기대: 0 }, `보고서 ${rows.length}행${bad.length ? ` · ${bad.slice(0, 5).map((r) => r.filepath).join(' / ')}` : ''}`);
    const extra = ctx.백업.filter((h) => !rows.some((r) => r.filepath === h.p));
    if (extra.length) add('보고서에 없는 백업 파일 수 (보고서를 만든 뒤 백업됐는지 확인용)', { 백업이력: extra.length }, extra.slice(0, 10).map((h) => h.p).join(' / '));
  }
  if (ctx.디스크 && R('DS0007')) {
    ctx.디스크.forEach((d) => {
      const r = R('DS0007').find((x) => x.dirpath === d.p) || {};
      add(`디스크 ${d.p} 이번 달 사용량`, { 보고서: r.monthdiskusage === undefined ? -1 : n0(r.monthdiskusage), 디스크통계: Math.floor(n0(d.u) / 1024) });
      add(`디스크 ${d.p} 지난 달 사용량`, { 보고서: r.lastdiskusage === undefined ? -1 : n0(r.lastdiskusage), 디스크통계: Math.floor(n0(d.l) / 1024) });
    });
    add('디스크 위치 수', { 보고서: R('DS0007').length, 디스크통계: ctx.디스크.length });
  }
  if (ctx.무결성 && R('DS0008')) {
    add('위변조 점검 대상 수', { 보고서: R('DS0008').length, 무결성테이블: ctx.무결성.length });
    add('위변조 점검 「정상」 이 아닌 수', { 보고서: R('DS0008').filter((r) => String(r.confirmchksum) !== '1').length, 무결성테이블: ctx.무결성.filter((r) => String(r.ok) !== '1').length });
  }
  return out;
};
module.exports = { compareMonthly };
