/* =====================================================================
   덜내당 웹 프로토타입 공용 스크립트 v1.0 (2026-12-29)
   - 빌드 없이 동작하는 바닐라 JS. 공개 베타본: 접수는 문자(SMS)로 대표에게 바로 전달됩니다.
   - 실서비스 전환 시 STORAGE 부분을 백엔드 API 호출로 교체하세요 (README 참고).
   ===================================================================== */

/* ---------- 1) 기본 설정 (법인 설립 후 실제 값으로 교체) ---------- */
const CONFIG = {
  brand: '덜내당',
  slogan: '모르면 더 내는 생활비, 이제 덜 내세요',
  phone: '010-8040-4524',            // 대표 직통 (대표번호 개설 시 교체)
  phoneHref: 'tel:01080404524',
  kakaoUrl: '#consult',                  // 예: 'https://pf.kakao.com/_xxxx'
  hours: '상담 09:00~21:00 (카톡 첫 응답 10분 이내 목표)',
  bizInfo: '상호: [법인 설립 후 기재] · 대표: 김영현 · 사업자등록번호: [법인 설립 후 기재] · 통신판매업 신고: [기재 예정] · 주소: 제주특별자치도 서귀포시 토평로50번길 46, 104호(예정) · 보험대리점 등록번호: [기재 예정]'
};

/* ---------- 2) 3분 진단 절감 규칙 (예상치 산정용, 상담 후 확정) ----------
   모든 금액은 '월 기준 원' 범위. 숫자는 내부 가정값이며 실제 조건은 상담 시점 정책에 따라 다릅니다. */
const SAVING_RULES = {
  mobile: {
    mnoHighFee: 50000,              // 통신3사 회선당 월요금이 이 금액 초과면
    mnoSaving: [15000, 30000],      // → 알뜰폰·요금제 조정으로 회선당 월 1.5~3만원
    mvnoHighFee: 30000,             // 알뜰폰인데 이 금액 초과면
    mvnoSaving: [5000, 15000],      // → 요금제 조정 회선당 월 0.5~1.5만원
    unknownCarrierHighFee: 50000,
    unknownSaving: [10000, 25000]
  },
  internet: {
    expiredSaving: [10000, 20000],  // 약정 만료 지남 → 재약정/결합 월 1~2만원 (+사은품 가능)
    soonNote: true,                 // 1년 이내 만료 → 갈아타기 준비 안내 (금액 미산정)
    bundleSaving: [5000, 15000],    // 휴대폰(통신3사)과 결합 안 함 → 결합할인 월 0.5~1.5만원
    highFeeInternetOnly: 40000,     // 인터넷 단독 월 4만원 초과면 점검 표시
    highFeeWithTv: 60000            // 인터넷+TV 월 6만원 초과면 점검 표시
  },
  rental: {
    endedSaving: [10000, 20000],    // 의무기간 종료 → 관리형 전환/자가관리 월 1~2만원
    unknownNote: true
  },
  insurance: {
    highPremium: 300000,            // 월 보험료 합계 30만원 초과 → 리모델링 점검 권장 (금액 단정 금지)
    manyPolicies: 5,                // 5개 이상 → 중복보장 점검 권장
    renewableMostly: true           // 대부분 갱신형 → 갱신 시 인상 점검 권장
  },
  pensionDiscount: { rate: 0.5, cap: 11000 }, // 기초연금 수급자 이동통신요금 50% 감면, 월 최대 11,000원 (복지로, 2026-12 기준)
  keepThreshold: 5000               // 예상 절감 하한이 월 5천원 미만이면 '유지 권장' (공개 약속 ②)
};

/* ---------- 3) CRM 상품별 기본 수수료 (가정값!) ----------
   BM 엑셀(05_BM_재무)에서 확정한 값으로 교체하세요. 사은품 차감 전 '건당 예상 수수료' 개념입니다. */
const COMMISSION_ASSUMPTIONS = {}; /* 공개본: 내부 수수료 가정값 제외 */

/* 파이프라인 단계 & 담당자 (데모) */
const PIPELINE = ['신규', '진단완료', '상담예약', '상담완료', '가입진행', '개통/설치', 'D+30확인', '소개요청'];
const STAFF = ['미배정', '상담1(데모)', '상담2(데모)', '파트너A(데모)', '설계사B(데모)'];
const SLA = { firstResponseMin: 10, reportHours: 24, callbackMin: 60 };

/* ---------- 4) 저장소 (localStorage) ---------- */
const STORE_KEYS = { leads: 'jgd_leads_v1', partners: 'jgd_partners_v1' };
const Store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { return []; } },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
  add(key, item) { const a = Store.get(key); a.unshift(item); Store.set(key, a); return item; },
  update(key, id, patch) { const a = Store.get(key); const i = a.findIndex(x => x.id === id); if (i >= 0) { a[i] = Object.assign(a[i], patch); Store.set(key, a); return a[i]; } return null; }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const won = n => (Math.round(n || 0)).toLocaleString('ko-KR') + '원';
const manwon = n => { const v = Math.round((n || 0) / 1000) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)) + '만원'; };
const rng2 = (a, b) => manwon(a) === manwon(b) ? manwon(a) : `${manwon(a)} ~ ${manwon(b)}`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

/* ---------- 5) 공통 헤더/푸터 ---------- */
function renderChrome() {
  const page = document.body.dataset.page || '';
  const links = [['index', 'index.html', '홈'], ['about', 'about.html', '회사 소개'], ['index#process', 'index.html#process', '이용 방법'], ['index#seminar', 'index.html#seminar', '무료 특강'], ['money', 'money.html', '숨은 돈 찾기'], ['partner', 'partner.html', '파트너 모집']];
  const header = $('#site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML = `<div class="wrap">
      <a class="brand" href="index.html" aria-label="덜내당 홈"><img src="logo_wordmark.svg" alt="덜내당 - ${CONFIG.slogan}"></a>
      <button class="nav-toggle" aria-expanded="false" aria-controls="main-nav">메뉴</button>
      <nav class="nav" id="main-nav" aria-label="주 메뉴">
        ${links.map(([k, h, t]) => `<a href="${h}" ${k === page ? 'aria-current="page"' : ''}>${t}</a>`).join('')}
        <button class="btn btn-ghost btn-sm font-toggle" type="button" aria-pressed="false">글자 크게</button>
        <a class="btn btn-primary btn-sm" href="diagnose.html">3분 무료 진단</a>
      </nav></div>`;
    const ft = $('.font-toggle', header);
    const applyFont = on => { document.documentElement.classList.toggle('big-text', on); ft.setAttribute('aria-pressed', on); ft.textContent = on ? '글자 보통' : '글자 크게'; };
    let bigOn = false; try { bigOn = localStorage.getItem('dnd_big') === '1'; } catch (e) {}
    applyFont(bigOn);
    ft.addEventListener('click', () => { bigOn = !bigOn; applyFont(bigOn); try { localStorage.setItem('dnd_big', bigOn ? '1' : '0'); } catch (e) {} });
    const t = $('.nav-toggle', header), n = $('#main-nav', header);
    t.addEventListener('click', () => { const o = n.classList.toggle('open'); t.setAttribute('aria-expanded', o); t.textContent = o ? '닫기' : '메뉴'; });
  }
  const footer = $('#site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `<div class="wrap"><div class="cols">
      <div><img src="logo_horizontal_white.svg" alt="덜내당" style="height:52px"><p style="margin-top:14px">누구도 몰라서 더 내지 않게.<br>통신·렌탈·보험 생활비를 진단하고, 정리하고, 끝까지 관리합니다.</p></div>
      <div><h4>바로가기</h4><ul><li><a href="diagnose.html">3분 고정비 진단</a></li><li><a href="money.html">숨은 돈 찾기(무료 공공서비스)</a></li><li><a href="index.html#seminar">무료 생활비 특강</a></li><li><a href="partner.html">덜내당 아카데미(파트너)</a></li><li><a href="about.html">회사 소개</a></li></ul></div>
      <div><h4>상담</h4><ul><li>대표번호 ${esc(CONFIG.phone)}</li><li>${esc(CONFIG.hours)}</li><li><a href="index.html#faq">자주 묻는 질문</a></li><li><a href="#" onclick="alert('개인정보처리방침은 법인 설립 후 게시 예정입니다.');return false;">개인정보처리방침(게시 예정)</a></li></ul></div>
      </div>
      <div class="biz">${esc(CONFIG.bizInfo)}<br>덜내당의 진단 결과는 입력하신 정보를 바탕으로 한 예상치이며, 실제 요금·혜택은 상담 시점의 통신사·렌탈사·보험사 조건에 따라 달라질 수 있습니다. 보험 상담은 등록된 보험설계사만 진행합니다.<br>© 2026 덜내당 (가칭). 베타 준비 중인 내부 시안입니다.</div></div>`;
  }
}

/* ---------- 6) 3분 진단 로직 ---------- */
function calcDiagnosis(a) {
  const items = []; let min = 0, max = 0;
  const R = SAVING_RULES;
  // 휴대폰
  const lines = +a.mobileLines || 0, fee = +a.mobileFee || 0;
  if (lines > 0 && fee > 0) {
    let rng = null, why = '';
    if (a.carrier === 'mno' && fee > R.mobile.mnoHighFee) { rng = R.mobile.mnoSaving; why = `통신3사 회선당 월 ${won(fee)} → 같은 통신망을 쓰는 알뜰폰이나 사용량에 맞는 요금제로 조정하면 회선당 월 ${manwon(rng[0])}~${manwon(rng[1])} 절감 사례가 많습니다.`; }
    else if (a.carrier === 'mvno' && fee > R.mobile.mvnoHighFee) { rng = R.mobile.mvnoSaving; why = `이미 알뜰폰이지만 월 ${won(fee)}이면 데이터 사용량 대비 요금제가 높을 수 있습니다.`; }
    else if (a.carrier === 'unknown' && fee > R.mobile.unknownCarrierHighFee) { rng = R.mobile.unknownSaving; why = `월 ${won(fee)}은 평균보다 높은 편입니다. 통신사·요금제 확인 후 정확히 계산해 드립니다.`; }
    if (rng) { items.push({ type: 'leak', area: '휴대폰', title: `휴대폰 ${lines}회선 요금제 조정`, min: rng[0] * lines, max: rng[1] * lines, why }); min += rng[0] * lines; max += rng[1] * lines; }
    else items.push({ type: 'ok', area: '휴대폰', title: '휴대폰 요금은 적정해 보여요', min: 0, max: 0, why: `회선당 월 ${won(fee)}은 기준(${a.carrier === 'mvno' ? won(R.mobile.mvnoHighFee) : won(R.mobile.mnoHighFee)}) 이하입니다. 부가서비스만 점검해 드릴게요.` });
  }
  // 기초연금 통신비 감면 (정부 제도, 수수료 없음)
  if (a.pension === 'notapplied') {
    const cap = R.pensionDiscount.cap, est = fee > 0 ? Math.min(Math.round(fee * R.pensionDiscount.rate), cap) : cap;
    const lo = fee > 0 ? est : 5000;
    items.push({ type: 'leak', area: '정부 감면', title: '기초연금 통신비 감면 미신청', min: lo, max: est, why: `기초연금을 받으시면 본인 명의 휴대폰 1회선 요금의 50%, 월 최대 ${won(cap)}을 감면받을 수 있어요. 복지로·정부24 온라인, 주민센터, 휴대폰으로 국번 없이 1523에 전화해 무료로 신청합니다. 덜내당 상담과 관계없이 지금 바로 신청하셔도 됩니다.` });
    min += lo; max += est;
  } else if (a.pension === 'unknown' && (a.household === 'senior' || a.household === 'child')) {
    items.push({ type: 'check', area: '정부 감면', title: '기초연금 통신비 감면 확인', min: 0, max: 0, why: '기초연금 수급자라면 휴대폰 요금을 월 최대 11,000원 감면받을 수 있어요. 고지서에 "복지할인" 항목이 있는지 확인해 보세요. 없으면 1523(휴대폰, 국번 없이)으로 신청할 수 있습니다.' });
  }
  // 인터넷·TV
  if (a.internet && a.internet !== 'none') {
    const ifee = +a.internetFee || 0;
    if (a.contract === 'expired') { const r = R.internet.expiredSaving; items.push({ type: 'leak', area: '인터넷·TV', title: '약정 만료 후 그대로 사용 중', min: r[0], max: r[1], why: '약정이 끝난 뒤에도 같은 요금을 내고 계신 경우가 많습니다. 재약정·결합 조정으로 월 요금이 내려가고, 조건에 따라 가입 사은품도 받을 수 있습니다(조건은 상담 전 서면 안내).' }); min += r[0]; max += r[1]; }
    else if (a.contract === 'soon') items.push({ type: 'check', area: '인터넷·TV', title: '1년 안에 약정 만료 예정', min: 0, max: 0, why: '지금 해지하면 위약금이 생길 수 있어요. 만료 60일 전에 알림을 드리고 그때 갈아타기를 도와드립니다.' });
    else if (a.contract === 'unknown') items.push({ type: 'check', area: '인터넷·TV', title: '약정 만료일 확인 필요', min: 0, max: 0, why: '통신사 고객센터(114)나 앱에서 확인할 수 있어요. 상담 때 함께 확인해 드립니다.' });
    if (a.bundle === 'no' && a.carrier === 'mno' && lines > 0 && a.contract !== 'long' && a.contract !== 'soon') { const r = R.internet.bundleSaving; items.push({ type: 'leak', area: '인터넷·TV', title: '휴대폰과 결합할인 미적용', min: r[0], max: r[1], why: '같은 통신사로 인터넷과 휴대폰을 묶으면 가족 결합할인을 받을 수 있는 경우가 많습니다.' }); min += r[0]; max += r[1]; }
    const hi = a.internet === 'tv' ? R.internet.highFeeWithTv : R.internet.highFeeInternetOnly;
    if (ifee > hi && a.contract === 'long') items.push({ type: 'check', area: '인터넷·TV', title: '요금이 높은 편 (약정 중)', min: 0, max: 0, why: `월 ${won(ifee)}은 기준(${won(hi)})보다 높습니다. 약정 중이라 지금은 부가상품·속도만 점검하고, 만료 시점에 다시 안내드릴게요.` });
  }
  // 렌탈
  (a.rentals || []).forEach(r => {
    if (r.status === 'ended') { const g = R.rental.endedSaving; items.push({ type: 'leak', area: '렌탈', title: `${r.name} 의무기간 종료`, min: g[0], max: g[1], why: `의무사용기간이 끝났다면 소유권 이전 후 관리형(방문관리만)으로 바꾸거나 자가관리로 전환해 월 ${manwon(g[0])}~${manwon(g[1])} 줄일 수 있습니다.` }); min += g[0]; max += g[1]; }
    else if (r.status === 'unknown') items.push({ type: 'check', area: '렌탈', title: `${r.name} 계약기간 확인 필요`, min: 0, max: 0, why: '계약서나 렌탈사 앱에서 의무기간을 확인해 주세요. 상담 때 함께 봐 드립니다.' });
  });
  // 보험 (금액 단정 금지)
  const pc = +a.insCount || 0, prem = +a.insPremium || 0;
  if (pc > 0) {
    const flags = [];
    if (prem > R.insurance.highPremium) flags.push(`월 보험료 합계 ${won(prem)}`);
    if (pc >= R.insurance.manyPolicies) flags.push(`보험 ${pc}개 가입(중복 보장 가능성)`);
    if (a.renewable === 'most') flags.push('대부분 갱신형(갱신 때 보험료 인상 가능)');
    if (flags.length) items.push({ type: 'check', area: '보험', title: '보험 리모델링 점검 권장', min: 0, max: 0, why: `${flags.join(', ')} → 보장 내용을 비교해야 정확히 알 수 있어 금액은 미리 말씀드리지 않습니다. 등록된 보험설계사가 보장 분석 후 유지·조정 여부를 안내합니다.` });
    else items.push({ type: 'ok', area: '보험', title: '보험은 큰 이상 신호가 없어요', min: 0, max: 0, why: '원하시면 보장 내용이 겹치지 않는지 무료로 한 번 더 확인해 드립니다.' });
  }
  const keep = min < SAVING_RULES.keepThreshold;
  return { min, max, items, keep };
}


/* ---------- 공개 베타: 문자 접수 ---------- */
function smsHref(body) { return 'sms:01080404524' + (/iPhone|iPad|Mac/i.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(body); }
function smsBox(title, intro, body) {
  return `<div class="success-box"><h3>${title}</h3><p>${intro}</p><p><b>아래 버튼을 눌러 문자를 보내 주시면 접수가 끝나요.</b> (온라인 접수 서버 준비 중인 베타 기간 안내)</p>
  <p style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-primary" href="${smsHref(body)}">문자로 접수 보내기</a><a class="btn btn-ghost" href="${CONFIG.phoneHref}">전화하기 ${CONFIG.phone}</a></p>
  <p class="note">PC에서는 휴대폰으로 ${CONFIG.phone} 에 아래 내용을 보내 주세요.<br>${esc(body).replace(/\n/g,'<br>')}</p></div>`;
}

/* ---------- 7) 페이지별 초기화 ---------- */
function boot() {
  renderChrome();
  $$('[data-phone]').forEach(el => { el.textContent = CONFIG.phone; });
  $$('a[data-kakao]').forEach(el => { el.href = CONFIG.kakaoUrl; });
  $$('a[data-tel]').forEach(el => { el.href = CONFIG.phoneHref; });
  const p = document.body.dataset.page;
  if (p === 'diagnose') initDiagnose();
  if (p === 'partner') initPartner();
  if (p === 'index') initIndex();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

function initIndex() {
  const f = $('#quick-form'); if (!f) return;
  f.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#q-name').value.trim(), phone = $('#q-phone').value.trim(), err = $('#q-err');
    if (!name || !/^[0-9\-\s]{9,14}$/.test(phone)) { err.textContent = '성함과 연락처(숫자)를 확인해 주세요.'; return; }
    if (!$('#q-agree').checked) { err.textContent = '개인정보 수집·이용 동의(필수)에 체크해 주세요.'; return; }
    Store.add(STORE_KEYS.leads, newLead({ name, phone, time: $('#q-time').value, source: '홈페이지 간편상담', consentCollect: true, consentMarketing: $('#q-mkt').checked, status: '신규' }));
    f.innerHTML = smsBox('상담 신청서가 준비됐어요', '먼저 <a href="diagnose.html">3분 진단</a>을 해 두시면 더 빠르게 안내해 드릴 수 있어요.', `[덜내당 상담신청]
성함: ${name}
연락처: ${phone}
희망시간: ${$('#q-time').value || '언제든'}
(개인정보 수집·이용 동의함)`);
  });
}

function newLead(o) {
  const now = Date.now();
  return Object.assign({ id: uid(), createdAt: now, name: '', phone: '', time: '', source: '', householdType: '', shareChild: false, consentCollect: false, consentMarketing: false, answers: null, result: null, status: '신규', owner: '미배정', memo: '', contracts: [], history: [{ status: o.status || '신규', at: now }], firstResponseAt: null, reportSentAt: null, callbackAt: null, statusAt: now }, o);
}


function shareSummary(r) {
  const lines = r.items.filter(i => i.type !== 'ok').map(i => `- ${i.area}: ${i.title}${i.type === 'leak' ? ` (월 ${manwon(i.min)}~${manwon(i.max)})` : ''}`);
  const head = r.keep ? '지금은 크게 바꾸지 않아도 된다는 결과예요.' : `새는 돈 예상: 월 ${manwon(r.min)}~${manwon(r.max)} (1년 ${manwon(r.min * 12)}~${manwon(r.max * 12)})`;
  return `[덜내당 3분 진단 결과]\n${head}\n${lines.join('\n')}\n※ 예상치이며 상담 후 확정돼요.\n같이 보기: ${location.href.split('#')[0]}`;
}

/* ---------- 진단 마법사 ---------- */
function initDiagnose() {
  const panels = $$('.panel[data-step]');
  const total = panels.length; let cur = 0;
  const bar = $('#progress-bar'), lab = $('#step-label');
  function show(i) {
    cur = i; panels.forEach((p, k) => p.hidden = k !== i);
    bar.style.width = Math.round((i) / (total - 1) * 100) + '%';
    lab.textContent = i < total - 1 ? `${i + 1} / ${total - 1} 단계` : '진단 결과';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const h = $('h2', panels[i]); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
  // 렌탈 행 토글
  $$('.rental-pick').forEach(cb => cb.addEventListener('change', () => {
    const row = $(`.rental-row[data-for="${cb.value}"]`); if (row) row.hidden = !cb.checked;
  }));
  // 인터넷 없음이면 하위 질문 숨김
  $$('input[name=internet]').forEach(r => r.addEventListener('change', () => { $('#internet-detail').hidden = r.value === 'none' && r.checked; }));
  function validate(i) {
    const err = $('.error', panels[i]); if (err) err.textContent = '';
    const need = $$('[data-required-group]', panels[i]);
    for (const g of need) { if (g.offsetParent === null) continue; const name = g.dataset.requiredGroup; if (!$(`input[name="${name}"]:checked`, panels[i])) { if (err) err.textContent = '항목을 하나 선택해 주세요.'; return false; } }
    return true;
  }
  $$('[data-next]').forEach(b => b.addEventListener('click', () => { if (!validate(cur)) return; if (cur === total - 2) renderResult(); show(cur + 1); }));
  $$('[data-prev]').forEach(b => b.addEventListener('click', () => show(Math.max(0, cur - 1))));
  let lastAnswers = null, lastResult = null;
  document.addEventListener('click', async e => {
    if (!e.target.closest('#share-result') || !lastResult) return;
    const text = shareSummary(lastResult);
    if (navigator.share) { try { await navigator.share({ title: '덜내당 진단 결과', text }); return; } catch (err) { if (err && err.name === 'AbortError') return; } }
    location.href = 'sms:' + (/iPhone|iPad|Mac/i.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(text);
  });
  function collect() {
    const v = n => { const el = $(`input[name="${n}"]:checked`); return el ? el.value : ''; };
    return {
      household: v('household'), mobileLines: $('#mobileLines').value, mobileFee: $('#mobileFee').value, carrier: v('carrier') || 'unknown',
      internet: v('internet') || 'none', internetFee: $('#internetFee').value, contract: v('contract') || 'unknown', bundle: v('bundle') || 'unknown',
      rentals: $$('.rental-pick:checked').map(cb => ({ name: cb.dataset.label, fee: +$(`#rfee-${cb.value}`).value || 0, status: $(`#rst-${cb.value}`).value })),
      insCount: $('#insCount').value, insPremium: $('#insPremium').value, renewable: v('renewable') || 'unknown', hasSilson: v('silson') || 'unknown', pension: v('pension') || 'unknown'
    };
  }
  function renderResult() {
    lastAnswers = collect(); lastResult = calcDiagnosis(lastAnswers);
    const r = lastResult, box = $('#result');
    const head = r.keep
      ? `<div class="result-hero"><span class="tag tag-green">솔직한 진단</span><h2 style="margin-top:14px">지금은 크게 바꾸지 않으셔도 괜찮아요</h2><p class="lead" style="color:#D6DCEA">예상 절감액이 월 ${won(SAVING_RULES.keepThreshold)} 미만이라 <b>유지를 권장</b>합니다. 아래 점검 항목만 확인해 보세요.</p></div>`
      : `<div class="result-hero"><span class="tag">3분 진단 결과 · 예상치</span><p style="margin:16px 0 0;font-size:20px">새는 돈을 찾았어요</p><div class="big-num">월 ${rng2(r.min, r.max)}</div><p style="font-size:20px;margin:6px 0 0">1년이면 <b style="color:#FFB36B">${rng2(r.min * 12, r.max * 12)}</b> · 2년이면 <b style="color:#FFB36B">${rng2(r.min * 24, r.max * 24)}</b></p></div>`;
    const cards = r.items.length ? r.items.map(it => `<div class="card leak-card ${it.type === 'ok' ? 'ok' : it.type === 'check' ? 'check' : ''}">
        <span class="tag ${it.type === 'leak' ? 'tag-red' : it.type === 'ok' ? 'tag-green' : ''}">${esc(it.area)} · ${it.type === 'leak' ? '새는 돈' : it.type === 'ok' ? '적정' : '점검 권장'}</span>
        <h3 style="margin-top:10px">${esc(it.title)}${it.type === 'leak' ? ` <span style="color:var(--orange-d)">월 ${rng2(it.min, it.max)}</span>` : ''}</h3>
        <p style="margin:0">${esc(it.why)}</p></div>`).join('') : '<div class="card"><p>입력된 항목이 없어요. 이전 단계에서 요금을 입력하면 더 정확해집니다.</p></div>';
    box.innerHTML = head + `<h3 style="margin-top:30px">항목별 진단</h3>${cards}
      <div class="card" style="margin-top:22px"><h3>무료로 더 찾을 수 있는 돈</h3><p style="margin:0 0 12px">해지한 휴대폰·인터넷의 돌려받지 못한 요금, 청구하지 않은 보험금은 공공 창구에서 직접 무료로 조회할 수 있어요.</p><a class="btn btn-ghost btn-sm" href="money.html">숨은 돈 찾기 안내 보기</a></div>
      <div class="card" style="margin-top:14px"><h3>가족과 같이 보기</h3><p style="margin:0 0 12px">결과를 자녀나 가족에게 보내서 함께 결정하세요. 덜내당에는 아무 정보도 전송되지 않아요.</p><button class="btn btn-ghost btn-sm" type="button" id="share-result">결과 보내기</button></div>
      <p class="note" style="margin-top:16px">※ 비교는 첫 달 요금이 아니라 <b>할인이 끝난 뒤 요금과 위약금까지 포함한 24개월 총액</b> 기준으로 안내합니다. 입력하신 정보로 계산한 <b>예상치</b>이며, 실제 요금·혜택은 상담 시점의 통신사·렌탈사·보험사 조건에 따라 달라지고 <b>상담 후 확정</b>됩니다. 보험은 금액을 미리 단정하지 않으며, 등록된 보험설계사만 상담합니다.</p>`;
  }
  // 상담 신청
  $('#lead-form').addEventListener('submit', e => {
    e.preventDefault();
    const err = $('#lead-err'); err.textContent = '';
    const name = $('#l-name').value.trim(), phone = $('#l-phone').value.trim();
    if (!name) { err.textContent = '성함을 입력해 주세요.'; $('#l-name').focus(); return; }
    if (!/^[0-9\-\s]{9,14}$/.test(phone)) { err.textContent = '연락처를 숫자로 정확히 입력해 주세요. (예: 010-1234-5678)'; $('#l-phone').focus(); return; }
    if (!$('#l-agree').checked) { err.textContent = '개인정보 수집·이용 동의(필수)에 체크해 주셔야 상담이 가능합니다.'; return; }
    const lead = newLead({ name, phone, time: $('#l-time').value, source: '3분 진단', householdType: lastAnswers ? lastAnswers.household : '', shareChild: $('#l-share').checked, consentCollect: true, consentMarketing: $('#l-mkt').checked, answers: lastAnswers, result: lastResult ? { min: lastResult.min, max: lastResult.max, keep: lastResult.keep, items: lastResult.items.map(i => ({ area: i.area, title: i.title, type: i.type, min: i.min, max: i.max })) } : null, status: '진단완료' });
    lead.history = [{ status: '신규', at: lead.createdAt }, { status: '진단완료', at: lead.createdAt }];
    Store.add(STORE_KEYS.leads, lead);
    setTimeout(() => $('#lead-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    $('#lead-wrap').innerHTML = smsBox('상담 신청서가 준비됐어요', `<b>${esc(name)}</b>님, 상담 전에 지원금·사은품·약정 조건을 <b>카톡이나 문자로 먼저 보내드려요</b>. 충분히 보시고 결정하세요.`, `[덜내당 3분진단 상담신청]
성함: ${name}
연락처: ${phone}
희망시간: ${lead.time || '언제든'}
예상 절감: 월 ${manwon(lastResult ? lastResult.min : 0)}~${manwon(lastResult ? lastResult.max : 0)}
자녀 공유: ${$('#l-share').checked ? '희망' : '안 함'}
(개인정보 수집·이용 동의함)`);
  });
  const pre = new URLSearchParams(location.search).get('type');
  if (pre) { const r = $(`input[name=household][value="${pre}"]`); if (r) r.checked = true; }
  show(0);
}

/* ---------- 파트너 신청 ---------- */
function initPartner() {
  const f = $('#partner-form'); if (!f) return;
  f.addEventListener('submit', e => {
    e.preventDefault();
    const err = $('#p-err'); err.textContent = '';
    const name = $('#p-name').value.trim(), phone = $('#p-phone').value.trim(), region = $('#p-region').value.trim();
    if (!name || !region) { err.textContent = '성함과 활동 지역을 입력해 주세요.'; return; }
    if (!/^[0-9\-\s]{9,14}$/.test(phone)) { err.textContent = '연락처를 숫자로 정확히 입력해 주세요.'; return; }
    if (!$('#p-agree').checked) { err.textContent = '개인정보 수집·이용 동의(필수)에 체크해 주세요.'; return; }
    Store.add(STORE_KEYS.partners, { id: uid(), createdAt: Date.now(), name, phone, region, exp: $('#p-exp').value, insLicense: $('#p-ins').value, motive: $('#p-motive').value.trim(), consentMarketing: $('#p-mkt').checked });
    f.innerHTML = smsBox('파트너 신청서가 준비됐어요', `${esc(name)}님, 설명회 일정이 확정되면 연락드리겠습니다.`, `[덜내당 파트너 신청]
성함: ${name}
연락처: ${phone}
지역: ${region}
경력: ${$('#p-exp').value}
보험자격: ${$('#p-ins').value}
(개인정보 수집·이용 동의함)`);
  });
}


/* ---------- 미리보기 주소(htmlpreview)에서 내부 링크 보정 ---------- */
document.addEventListener('click', e => {
  if (location.hostname !== 'htmlpreview.github.io') return;
  const a = e.target.closest('a[href]'); if (!a) return;
  let h = a.getAttribute('href') || '';
  const m = h.match(/deolnaedang\/(?:blob\/)?main\/([^?#]+)(?:\?[^#]*)?(#.*)?$/);
  if (m) h = m[1] + (m[2] || '');
  if (!h || /^(https?:|\/\/|tel:|sms:|mailto:|#|javascript:)/i.test(h)) return;
  e.preventDefault();
  const parts = h.split('#'), file = parts[0] || 'index.html';
  location.href = 'https://htmlpreview.github.io/?https://github.com/leadcorea-create/deolnaedang/blob/main/' + file + (parts[1] ? '#' + parts[1] : '');
}, true);
