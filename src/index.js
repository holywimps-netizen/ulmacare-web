/**
 * 얼마케어 (ulmacare.com) — Cloudflare Workers + D1 실서비스 백엔드 & PWA 프론트엔드
 * - GET /api/meta : D1에 적재된 지역(시/군/구) 및 비급여 항목 목록
 * - GET /api/prices?region=...&item=... : 지역×항목 실시간 병원 가격 & 시세 통계
 * - GET /manifest.webmanifest, /sw.js : 원클릭 PWA 앱 설치 지원
 * - GET /sitemap.xml, /robots.txt : 네이버·구글 자동 SEO 색인 지원
 * - GET /, /:regionSlug/:itemSlug : 동적 SEO 메타태그 포함 SSR 웹앱
 */

const AI_GUIDE_BY_KEYWORD = [
  { kw: '도수치료', summary: '물리치료사가 손으로 뭉친 근육과 척추·관절을 직접 교정해 통증을 줄이는 재활 치료예요.', tip: '10회 패키지 기준 병원별 격차가 크니 실손보험 세대별 횟수·한도를 미리 확인하세요.', unit: '회', defaultQty: 10, maxQty: 20, presets: [1, 5, 10, 15] },
  { kw: 'MRI', summary: '방사선 노출 없이 자기장으로 뇌·척추·관절 내부를 정밀하게 촬영하는 비급여 영상 검사예요.', tip: '조영제 포함 여부와 3.0T 장비 여부에 따라 비용이 달라지니 방문 전 확인하세요.', unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2, 3] },
  { kw: '임플란트', summary: '빠진 치아 자리에 인공 치근을 심고 보철물을 씌우는 비급여 치과 시술이에요.', tip: '뼈이식(골이식)과 상악동 거상술 비용이 별도인지 총견적을 꼭 확인하세요.', unit: '개', defaultQty: 2, maxQty: 8, presets: [1, 2, 4, 6] },
  { kw: '대상포진', summary: '극심한 신경통을 유발하는 대상포진을 예방하는 비급여 예방접종 백신이에요.', tip: '싱그릭스는 총 2회 접종 기준이므로 2회 총액으로 동네 최저가를 비교하세요.', unit: '회', defaultQty: 2, maxQty: 4, presets: [1, 2] },
  { kw: '인플루엔자', summary: '유행성 독감 바이러스를 예방하는 계절 독감 백신 접종이에요.', tip: '가족 3~4명이 함께 맞을 경우 총액 차이가 커지니 동네 최저가를 비교해 보세요.', unit: '명', defaultQty: 3, maxQty: 6, presets: [1, 2, 3, 4] },
  { kw: '초음파', summary: '인체에 무해한 초음파로 장기·갑상선·혈관 이상을 실시간으로 확인하는 검사예요.', tip: '의학적 이상 소견이 있으면 건강보험 급여 전환이 가능한지 진료 시 확인하세요.', unit: '회', defaultQty: 1, maxQty: 4, presets: [1, 2] },
];

function getAiGuide(itemName = '') {
  for (const g of AI_GUIDE_BY_KEYWORD) {
    if (itemName.includes(g.kw)) return g;
  }
  return {
    summary: '건강보험심사평가원에 공개된 병원별 비급여 진료비 항목이에요.',
    tip: '추가 재료대나 검사 여부에 따라 최종 비용이 달라질 수 있으니 방문 전 병원에 확인하세요.',
    unit: '회',
    defaultQty: 1,
    maxQty: 10,
    presets: [1, 3, 5, 10],
  };
}

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}

function escapeHtml(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MANIFEST_JSON = JSON.stringify({
  name: '얼마케어 - 비급여 진료비 동네 최저가 & 총치료비 판독기',
  short_name: '얼마케어',
  start_url: '/',
  display: 'standalone',
  background_color: '#0F172A',
  theme_color: '#0F172A',
  description: '심평원 공식 데이터 기반 전국 비급여 진료비 동네 최저가 및 총치료비 비교 앱',
  icons: [
    {
      src: '/icon.svg',
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any maskable',
    },
  ],
});

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563EB"/><stop offset="100%" stop-color="#06B6D4"/></linearGradient></defs>
  <rect width="192" height="192" rx="44" fill="url(#g)"/>
  <path d="M36 102h28l18-42 26 72 18-30h30" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const SW_JS = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});`;

function renderAppHtml({ seoTitle, seoDesc, seoUrl, initialRegion, initialItem }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:title" content="${escapeHtml(seoTitle)}" />
  <meta property="og:description" content="${escapeHtml(seoDesc)}" />
  <meta property="og:url" content="${escapeHtml(seoUrl)}" />
  <meta property="og:type" content="website" />
  <meta name="theme-color" content="#0F172A" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="icon" href="/icon.svg" type="image/svg+xml" />
  <script src="https://cdn.tailwindcss.com/3.4.17"></script>
  <script src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap');
    body { font-family: 'Noto Sans KR', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background: #F4F6F9; color: #191F28; }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    input[type="range"] { -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; }
    input[type="range"]::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: #334155; }
    input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 999px; background: #3B82F6; border: 3px solid #fff; margin-top: -7px; }
  </style>
</head>
<body class="min-h-screen pb-24">
  <header class="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-white/10">
    <div class="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
      <a href="/" class="flex items-center gap-2.5 min-w-0">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white flex items-center justify-center shrink-0 shadow-md">
          <i data-lucide="activity" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-extrabold text-lg tracking-tight text-white truncate">얼마케어</span>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-500/20 text-sky-300 border border-sky-400/30 shrink-0">ulmacare.com</span>
          </div>
          <p class="text-[11px] text-slate-400 leading-none mt-0.5 truncate">전국 비급여 진료비 동네 최저가 &amp; 총치료비 판독기</p>
        </div>
      </a>
      <button id="openInstallModalBtn" type="button"
        class="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-1 shrink-0 transition">
        <i data-lucide="smartphone" class="w-3.5 h-3.5"></i>
        <span>앱 설치</span>
      </button>
    </div>
  </header>

  <section class="relative overflow-hidden bg-gradient-to-b from-slate-950 via-blue-950 to-blue-900 text-white pt-7 pb-14 px-4">
    <div class="relative max-w-2xl mx-auto space-y-5">
      <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-sky-200">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
        <span>심평원 공식 비급여 데이터 · 광고 없는 100% 중립 비교</span>
      </div>
      <div class="space-y-2.5">
        <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug text-white">
          같은 치료인데 병원마다<br />
          <span class="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 to-emerald-300">수십만 원씩 차이</span> 나는 이유, 1초 만에 확인하세요
        </h1>
        <p class="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-xl">
          검색으로 바로 조회하고, 원하면 <strong class="text-white">원클릭 앱 설치(PWA)</strong>로 홈 화면에서 꺼내 쓰세요.
        </p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <div class="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
          <div class="text-xs font-bold text-emerald-300">총치료비 부담 큰 분</div>
          <p class="text-[11px] text-slate-300 mt-1">다회·복수 치료 기준 실제 총액과 절약액을 즉시 계산</p>
        </div>
        <div class="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
          <div class="text-xs font-bold text-sky-300">광고·바가지 걱정되는 분</div>
          <p class="text-[11px] text-slate-300 mt-1">병원 협찬 없이 심평원 공식 가격으로 가성비 신호등 판독</p>
        </div>
        <div class="rounded-2xl bg-white/[0.08] border border-white/10 p-3">
          <div class="text-xs font-bold text-amber-300">의학 용어가 어려운 분</div>
          <p class="text-[11px] text-slate-300 mt-1">쉬운 1줄 풀이와 네이버 지도 후기까지 바로 연결</p>
        </div>
      </div>
    </div>
  </section>

  <main class="max-w-2xl mx-auto px-4 -mt-8 relative z-10 space-y-4">
    <section class="bg-white rounded-2xl p-4 sm:p-5 shadow-lg border border-slate-200/80 space-y-3.5">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-bold text-slate-900">동네 &amp; 비급여 항목 실시간 조회</h2>
        <span id="liveCountBadge" class="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">D1 실시간 연동</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select id="regionSelect" class="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800"></select>
        <select id="itemSelect" class="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800"></select>
      </div>
    </section>

    <section class="bg-gradient-to-br from-blue-50 via-indigo-50/60 to-white rounded-2xl p-4 border border-blue-100 shadow-sm">
      <div class="flex items-start gap-3">
        <div class="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
          <i data-lucide="bot" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5 mb-1">
            <span class="text-[11px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">AI 1줄 쉽게 풀이</span>
            <span id="aiOfficialName" class="text-xs font-semibold text-slate-500"></span>
          </div>
          <p id="aiSummary" class="text-sm font-semibold text-slate-900 leading-snug"></p>
          <p id="aiTip" class="text-xs text-slate-600 mt-1.5"></p>
        </div>
      </div>
    </section>

    <section class="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/70 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h2 id="statsTitle" class="text-sm font-bold text-slate-900">시세 분포</h2>
          <p id="statsSubtitle" class="text-xs text-slate-500 mt-0.5"></p>
        </div>
        <div class="text-right">
          <div class="text-[11px] text-slate-500">최저~최고 격차</div>
          <div id="priceSpread" class="text-sm font-extrabold text-rose-600 tabular-nums">-</div>
        </div>
      </div>
      <div class="pt-5 pb-1">
        <div class="relative h-3 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500">
          <div id="avgMarker" class="absolute -top-6 -translate-x-1/2 flex flex-col items-center" style="left:50%">
            <span id="avgMarkerLabel" class="text-[10px] font-bold bg-slate-900 text-white px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">평균 -</span>
            <div class="w-0.5 h-3.5 bg-slate-900"></div>
          </div>
        </div>
        <div class="grid grid-cols-3 text-xs mt-2.5">
          <div><div class="text-[11px] text-slate-500">최저가</div><div id="minPriceVal" class="font-extrabold text-emerald-700 tabular-nums">-</div></div>
          <div class="text-center"><div class="text-[11px] text-slate-500">중간값</div><div id="medianPriceVal" class="font-bold text-slate-800 tabular-nums">-</div></div>
          <div class="text-right"><div class="text-[11px] text-slate-500">최고가</div><div id="maxPriceVal" class="font-extrabold text-rose-600 tabular-nums">-</div></div>
        </div>
      </div>
    </section>

    <section class="bg-slate-900 text-white rounded-2xl p-4 shadow-md space-y-3.5">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-bold">총치료비 자동 계산기</h2>
          <p class="text-[11px] text-slate-400">횟수를 조절하면 아래 병원 총액이 즉시 계산돼요</p>
        </div>
        <div class="flex items-center gap-1.5 bg-slate-800 rounded-xl p-1 border border-slate-700">
          <button id="qtyMinusBtn" type="button" class="w-7 h-7 rounded-lg bg-slate-700 font-bold">-</button>
          <span id="qtyDisplay" class="min-w-[44px] text-center text-sm font-extrabold tabular-nums">1회</span>
          <button id="qtyPlusBtn" type="button" class="w-7 h-7 rounded-lg bg-blue-600 font-bold">+</button>
        </div>
      </div>
      <input id="qtySlider" type="range" min="1" max="10" value="1" class="w-full" />
      <div class="grid grid-cols-3 gap-2">
        <div class="bg-slate-800 rounded-xl p-2.5"><div class="text-[11px] text-slate-400">평균 총액</div><div id="calcAvgTotal" class="text-sm font-bold tabular-nums">-</div></div>
        <div class="bg-slate-800 rounded-xl p-2.5 border border-emerald-500/40"><div class="text-[11px] text-emerald-300">최저 총액</div><div id="calcMinTotal" class="text-sm font-extrabold text-emerald-400 tabular-nums">-</div></div>
        <div class="bg-blue-600/20 rounded-xl p-2.5 border border-blue-400/40"><div class="text-[11px] text-blue-200">최대 절약</div><div id="calcSaveTotal" class="text-sm font-extrabold text-white tabular-nums">-</div></div>
      </div>
    </section>

    <section id="hospitalList" class="space-y-2.5">
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-500">데이터를 불러오는 중...</div>
    </section>

    <footer class="bg-slate-100 rounded-2xl p-4 border border-slate-200 space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
      <div class="font-bold text-slate-800">데이터 출처 및 면책 안내</div>
      <p>본 정보는 <strong>건강보험심사평가원 비급여 진료비 공개 자료</strong> 기준이며, 실제 현장 진료비는 추가 재료·검사·시술 여부에 따라 달라질 수 있으므로 정확한 최종 비용은 방문 전 병원에 직접 확인해 주세요.</p>
      <div class="text-[10px] text-slate-400">© 얼마케어 (ulmacare.com) · 공공저작물 제1유형 출처표시</div>
    </footer>
  </main>

  <div id="installModal" class="hidden fixed inset-0 z-50 bg-slate-900/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">얼마케어 앱 설치 (PWA)</h3>
        <button id="closeInstallModalBtn" type="button" class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">✕</button>
      </div>
      <div class="p-5 space-y-3 text-xs text-slate-700">
        <div class="p-3 rounded-xl bg-blue-50 border border-blue-100"><strong>📱 안드로이드:</strong> 아래 설치 버튼을 누르거나 브라우저 메뉴(⋮) → <strong>앱 설치</strong></div>
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><strong>🍎 아이폰(Safari):</strong> 하단 공유(□↑) → <strong>홈 화면에 추가</strong></div>
        <button id="triggerPwaInstallBtn" type="button" class="w-full py-3 rounded-xl bg-blue-600 text-white font-extrabold text-sm">지금 바로 앱으로 설치하기</button>
      </div>
    </div>
  </div>

  <script>
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const INIT_REGION = ${JSON.stringify(initialRegion || '')};
    const INIT_ITEM = ${JSON.stringify(initialItem || '')};
    const state = { region: INIT_REGION, item: INIT_ITEM, qty: 1, data: null };
    const fmtWon = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR') + '원';

    async function loadMeta() {
      const res = await fetch('/api/meta');
      const meta = await res.json();
      const regionSel = document.getElementById('regionSelect');
      const itemSel = document.getElementById('itemSelect');

      const regions = [{ region_slug: 'ALL', label: '수집된 전체 지역' }, ...meta.regions.map((r) => ({ region_slug: r.region_slug, label: r.sido_nm + ' ' + r.sggu_nm }))];
      regionSel.innerHTML = regions.map((r) => '<option value="' + r.region_slug + '">' + r.label + '</option>').join('');
      itemSel.innerHTML = meta.items.map((it) => '<option value="' + it.npay_cd + '">' + it.npay_kor_nm + '</option>').join('');

      state.region = regions.some((r) => r.region_slug === state.region) ? state.region : regions[0].region_slug;
      state.item = meta.items.some((i) => i.npay_cd === state.item) ? state.item : (meta.items[0]?.npay_cd || '');
      regionSel.value = state.region;
      itemSel.value = state.item;
      await loadPrices();
    }

    async function loadPrices() {
      if (!state.item) return;
      const res = await fetch('/api/prices?region=' + encodeURIComponent(state.region) + '&item=' + encodeURIComponent(state.item));
      state.data = await res.json();
      state.qty = state.data.guide.defaultQty || 1;
      renderPrices();
    }

    function renderPrices() {
      const d = state.data;
      if (!d) return;
      const g = d.guide;
      document.getElementById('aiOfficialName').textContent = d.item ? d.item.npay_kor_nm + ' [' + d.item.npay_cd + ']' : '';
      document.getElementById('aiSummary').textContent = g.summary;
      document.getElementById('aiTip').textContent = '💡 ' + g.tip;

      const s = d.stats;
      document.getElementById('statsTitle').textContent = (d.regionLabel || '전체 지역') + ' 시세 분포';
      document.getElementById('statsSubtitle').textContent = '심평원 실데이터 ' + d.hospitals.length + '개 병원 기준 · 1' + g.unit + ' 단가';
      document.getElementById('priceSpread').textContent = '최대 ' + fmtWon(s.max - s.min) + ' 차이';
      document.getElementById('minPriceVal').textContent = fmtWon(s.min);
      document.getElementById('medianPriceVal').textContent = fmtWon(s.median);
      document.getElementById('maxPriceVal').textContent = fmtWon(s.max);

      const avgPct = s.max === s.min ? 50 : Math.max(12, Math.min(88, ((s.avg - s.min) / (s.max - s.min)) * 100));
      document.getElementById('avgMarker').style.left = avgPct + '%';
      document.getElementById('avgMarkerLabel').textContent = '평균 ' + fmtWon(s.avg);

      const slider = document.getElementById('qtySlider');
      slider.max = String(g.maxQty || 10);
      slider.value = String(state.qty);
      document.getElementById('qtyDisplay').textContent = state.qty + g.unit;
      document.getElementById('calcAvgTotal').textContent = fmtWon(s.avg * state.qty);
      document.getElementById('calcMinTotal').textContent = fmtWon(s.min * state.qty);
      document.getElementById('calcSaveTotal').textContent = '-' + fmtWon((s.avg - s.min) * state.qty);

      const listEl = document.getElementById('hospitalList');
      if (d.hospitals.length === 0) {
        listEl.innerHTML = '<div class="bg-white rounded-2xl p-8 text-center border border-slate-200 text-sm text-slate-500">해당 조건의 병원 데이터가 없습니다. 지역을 "수집된 전체 지역"으로 바꿔보세요.</div>';
        return;
      }

      listEl.innerHTML = d.hospitals.map((h) => {
        const diffPct = s.avg ? Math.round(((h.cur_amt - s.avg) / s.avg) * 100) : 0;
        const badgeStyle = diffPct <= -10 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : diffPct >= 10 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200';
        const badgeText = diffPct <= -10 ? '평균 대비 ' + diffPct + '% 저렴' : diffPct >= 10 ? '평균 대비 +' + diffPct + '% 높음' : '평균 대비 ' + (diffPct >= 0 ? '+' : '') + diffPct + '%';
        const total = h.cur_amt * state.qty;
        const naverUrl = 'https://map.naver.com/p/search/' + encodeURIComponent((h.sggu_nm || '') + ' ' + h.yadm_nm);
        return '<article class="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 space-y-2.5">' +
          '<div class="flex items-start justify-between gap-3">' +
            '<div class="min-w-0">' +
              '<div class="flex flex-wrap items-center gap-1.5">' +
                '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full border ' + badgeStyle + '">' + badgeText + '</span>' +
                '<span class="text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">' + (h.cl_cd_nm || '병원') + '</span>' +
              '</div>' +
              '<h3 class="text-base font-extrabold text-slate-900 mt-1.5 truncate">' + h.yadm_nm + '</h3>' +
              '<div class="text-xs text-slate-500">' + h.sido_nm + ' ' + h.sggu_nm + (h.yadm_npay_nm ? ' · ' + h.yadm_npay_nm : '') + '</div>' +
            '</div>' +
            '<div class="text-right shrink-0">' +
              '<div class="text-[11px] text-slate-500">1' + g.unit + ' 단가</div>' +
              '<div class="text-lg font-extrabold text-slate-900 tabular-nums">' + fmtWon(h.cur_amt) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">' +
            '<span class="text-slate-600 font-semibold">' + state.qty + g.unit + ' 예상 총치료비</span>' +
            '<span class="font-extrabold text-blue-700 tabular-nums">' + fmtWon(total) + '</span>' +
          '</div>' +
          '<div class="grid grid-cols-2 gap-2 pt-1">' +
            '<a href="' + naverUrl + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">N 네이버 지도 후기·위치</a>' +
            '<a href="https://search.naver.com/search.naver?query=' + encodeURIComponent(h.yadm_nm + ' 전화번호') + '" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold">병원 정보·전화 검색</a>' +
          '</div>' +
        '</article>';
      }).join('');
      if (window.lucide) window.lucide.createIcons();
    }

    document.getElementById('regionSelect').addEventListener('change', (e) => { state.region = e.target.value; loadPrices(); });
    document.getElementById('itemSelect').addEventListener('change', (e) => { state.item = e.target.value; loadPrices(); });
    document.getElementById('qtyMinusBtn').addEventListener('click', () => { if (state.qty > 1) { state.qty--; renderPrices(); } });
    document.getElementById('qtyPlusBtn').addEventListener('click', () => { const m = state.data?.guide?.maxQty || 10; if (state.qty < m) { state.qty++; renderPrices(); } });
    document.getElementById('qtySlider').addEventListener('input', (e) => { state.qty = Number(e.target.value); renderPrices(); });

    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
    const modal = document.getElementById('installModal');
    document.getElementById('openInstallModalBtn').addEventListener('click', () => modal.classList.remove('hidden'));
    document.getElementById('closeInstallModalBtn').addEventListener('click', () => modal.classList.add('hidden'));
    document.getElementById('triggerPwaInstallBtn').addEventListener('click', async () => {
      if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; }
      modal.classList.add('hidden');
    });

    if (window.lucide) window.lucide.createIcons();
    loadMeta();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/manifest.webmanifest') {
      return new Response(MANIFEST_JSON, { headers: { 'content-type': 'application/manifest+json; charset=utf-8' } });
    }
    if (path === '/icon.svg') {
      return new Response(ICON_SVG, { headers: { 'content-type': 'image/svg+xml' } });
    }
    if (path === '/sw.js') {
      return new Response(SW_JS, { headers: { 'content-type': 'application/javascript; charset=utf-8' } });
    }
    if (path === '/robots.txt') {
      return new Response(`User-agent: *\nAllow: /\nSitemap: https://ulmacare.com/sitemap.xml\n`, {
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    if (path === '/sitemap.xml') {
      const { results } = await env.DB.prepare(
        'SELECT region_slug, npay_cd FROM region_item_stats ORDER BY hosp_count DESC LIMIT 5000'
      ).all();
      const urls = (results || []).map(
        (r) => `<url><loc>https://ulmacare.com/${r.region_slug}/${encodeURIComponent(r.npay_cd)}</loc></url>`
      );
      const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://ulmacare.com/</loc></url>${urls.join('')}</urlset>`;
      return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
    }

    if (path === '/api/meta') {
      const regionsRes = await env.DB.prepare(
        'SELECT DISTINCT region_slug, sido_nm, sggu_nm FROM hospitals ORDER BY sido_nm, sggu_nm'
      ).all();
      const itemsRes = await env.DB.prepare(
        'SELECT npay_cd, item_slug, npay_kor_nm, display_nm FROM items ORDER BY is_popular DESC, npay_kor_nm ASC'
      ).all();
      return jsonRes({ regions: regionsRes.results || [], items: itemsRes.results || [] });
    }

    if (path === '/api/prices') {
      const region = url.searchParams.get('region') || 'ALL';
      const itemCd = url.searchParams.get('item') || '';
      const itemRow = await env.DB.prepare('SELECT * FROM items WHERE npay_cd = ?').bind(itemCd).first();

      let hospRes;
      if (region === 'ALL') {
        hospRes = await env.DB.prepare(
          `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_nm, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
           FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
           WHERE p.npay_cd = ? ORDER BY p.cur_amt ASC LIMIT 100`
        ).bind(itemCd).all();
      } else {
        hospRes = await env.DB.prepare(
          `SELECT h.ykiho, h.yadm_nm, h.cl_cd_nm, h.sido_nm, h.sggu_nm, p.cur_amt, p.yadm_npay_nm
           FROM prices p JOIN hospitals h ON p.ykiho = h.ykiho
           WHERE p.npay_cd = ? AND h.region_slug = ? ORDER BY p.cur_amt ASC LIMIT 100`
        ).bind(itemCd, region).all();
      }

      const hospitals = hospRes.results || [];
      const amts = hospitals.map((h) => Number(h.cur_amt)).filter((n) => n > 0).sort((a, b) => a - b);
      const min = amts.length ? amts[0] : 0;
      const max = amts.length ? amts[amts.length - 1] : 0;
      const avg = amts.length ? Math.round(amts.reduce((a, b) => a + b, 0) / amts.length) : 0;
      const median = amts.length ? amts[Math.floor(amts.length / 2)] : 0;
      const regionLabel = region === 'ALL' ? '수집된 전체 지역' : (hospitals[0] ? `${hospitals[0].sido_nm} ${hospitals[0].sggu_nm}` : region);

      return jsonRes({
        item: itemRow,
        regionLabel,
        guide: getAiGuide(itemRow?.npay_kor_nm || ''),
        stats: { min, median, avg, max },
        hospitals,
      });
    }

    // Main or dynamic SEO route: /:regionSlug/:itemCd
    const parts = path.split('/').filter(Boolean);
    const initialRegion = parts.length >= 2 ? parts[0] : 'ALL';
    const initialItem = parts.length >= 2 ? decodeURIComponent(parts[1]) : '';
    const seoTitle = '얼마케어 (ulmacare.com) · 전국 비급여 진료비 동네 최저가 & 총치료비 판독기';
    const seoDesc = '심평원 공식 데이터 기반 전국 비급여 진료비 동네 최저가, 가성비 신호등, 횟수별 총치료비 자동 계산기.';

    return new Response(
      renderAppHtml({ seoTitle, seoDesc, seoUrl: url.href, initialRegion, initialItem }),
      { headers: { 'content-type': 'text/html; charset=utf-8' } }
    );
  },
};
