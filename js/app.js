/* 전비계산기 — 화면 동작
   숫자 계산은 js/calc.js(EVCalc)가 하고, 이 파일은 화면만 다룹니다. */
(function () {
  'use strict';

  var CFG = window.EVCalc;

  /* ──────────────────────────────────────────────────────────
     설정 — 이 네 줄만 고치면 사이트가 바뀝니다.
     KMONG_URL: 크몽 상품이 승인되면 주소를 넣으세요. 비어 있으면
                버튼이 블로그 안내로 연결됩니다.
     ────────────────────────────────────────────────────────── */
  var CONFIG = {
    KMONG_URL: '', // 예: 'https://kmong.com/gig/916181'
    KMONG_URL_PENDING: 'https://m.blog.naver.com/kjs1513854/224516584543',
    BLOG_URL: 'https://m.blog.naver.com/kjs1513854/224516584543',
    REPO_URL: 'https://github.com/six-nova-universe/ev-cost-calc',
    PRODUCT_PRICE: '' // 예: '오픈 특가 6,900원' — 비어 있으면 가격 문구를 숨깁니다.
  };

  var $ = function (id) { return document.getElementById(id); };

  var FIELDS = ['distanceKm', 'odometerStart', 'odometerEnd', 'energyKwh', 'chargeAmount', 'unitPrice', 'fuelEfficiency', 'fuelPrice'];

  var state = {
    mode: CFG.DEFAULTS.mode,
    priceMode: CFG.DEFAULTS.priceMode,
    fuelType: CFG.DEFAULTS.fuelType,
    monthlyKm: 1500
  };

  /* ── 입력 읽기 ─────────────────────────────────────────── */
  function readState() {
    var s = {
      mode: state.mode,
      priceMode: state.priceMode,
      fuelType: state.fuelType,
      monthlyKm: state.monthlyKm
    };
    FIELDS.forEach(function (id) {
      var el = $(id);
      s[id] = el ? el.value : '';
    });
    return s;
  }

  /* ── 표시 형식 ─────────────────────────────────────────── */
  function money(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }
  function fixed(n, d) {
    if (!isFinite(n)) return '—';
    return n.toFixed(d === undefined ? 2 : d);
  }
  function absMoney(n) { return money(Math.abs(n)); }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  /* ── 화면 갱신 ─────────────────────────────────────────── */
  function render() {
    var s = readState();
    var r = CFG.compute(s);
    var panel = $('result');

    // 계기판 모드 보조 표시
    var odoHint = $('odometer-hint');
    if (odoHint) odoHint.innerHTML = '주행거리 <b>' + money(r.odometerDistance) + '</b> km';

    // 금액 모드에서 계산된 단가
    setText('unit-from-amount', money(r.unitPrice));

    // 유종 라벨
    setText('out-fuel-label', r.fuelName + '차');
    setText('out-ice-label', '같은 거리 ' + r.fuelName + '값');

    var msg = '';
    if (!(r.distance > 0)) msg = '주행거리를 넣어 주세요. (계기판 모드라면 도착 계기판이 출발보다 커야 합니다)';
    else if (!(r.kwh > 0)) msg = '충전량(kWh)을 넣어 주세요.';
    else if (!(r.unitPrice > 0)) msg = '충전 금액이나 충전 단가를 넣어 주세요.';
    else if (!(r.icePerKm > 0)) msg = '비교할 차의 연비와 유가를 넣어 주세요.';

    var invalidBox = $('invalid-msg');
    if (msg) {
      invalidBox.textContent = msg;
      invalidBox.hidden = false;
      panel.classList.add('is-empty');
      ['out-savings', 'out-rate', 'out-diff', 'out-ev-per-km', 'out-ice-per-km', 'out-km-per-kwh',
        'out-unit', 'out-distance', 'out-kwh', 'out-charge', 'out-ice-cost', 'out-annual-15', 'out-annual-20']
        .forEach(function (id) { setText(id, '—'); });
      renderBars(r);
      return;
    }
    invalidBox.hidden = true;
    panel.classList.remove('is-empty');

    var saving = r.savings;
    setText('out-savings', money(Math.abs(saving)));
    setText('out-savings-sign', saving < 0 ? '-' : '');
    setText('out-rate', String(Math.round(Math.abs(r.savingsRate))));
    setText('out-rate-tail', '% ' + (saving >= 0 ? '절감' : '더 비쌈'));

    setText('out-diff', money(Math.abs(r.diffPerKm)));
    setText('out-diff-tail', r.diffPerKm >= 0 ? '원 차이' : '원 더 비쌈');

    setText('out-ev-per-km', money(r.evPerKm));
    setText('out-ice-per-km', money(r.icePerKm));
    setText('out-km-per-kwh', fixed(r.evKmPerKwh, 2));
    setText('out-unit', money(r.unitPrice));
    setText('out-distance', money(r.distance));
    setText('out-kwh', money(r.kwh));
    setText('out-charge', money(r.chargeCost));
    setText('out-ice-cost', money(r.iceCost));

    setText('out-annual-15', absMoney(r.annual[0].savings));
    setText('out-annual-20', absMoney(r.annual[1].savings));
    setText('out-annual-15-unit', r.annual[0].savings >= 0 ? '원 절약' : '원 더 비쌈');
    setText('out-annual-20-unit', r.annual[1].savings >= 0 ? '원 절약' : '원 더 비쌈');

    var savingCard = $('saving-card');
    if (savingCard) savingCard.classList.toggle('is-negative', saving < 0);

    renderBars(r);
  }

  /* ── 막대 그래프 ───────────────────────────────────────── */
  var barsBuilt = false;

  function renderBars(r) {
    var bars = $('bars');
    if (!bars) return;

    var ok = r.evKmPerKwh > 0 && r.icePerKm > 0;
    setText('habit-sub', ok
      ? '내 차 전비 ' + fixed(r.evKmPerKwh, 2) + 'km/kWh 기준 · 월 ' + money(r.monthlyKm) + 'km 주행'
      : '위 계산기에 주행거리와 충전량을 넣으면 표시됩니다');

    if (!ok) {
      bars.innerHTML = '<p class="hint">주행거리와 충전량을 넣으면 충전 습관별 비교가 나옵니다.</p>';
      barsBuilt = false;
      return;
    }

    var max = 0;
    r.monthly.forEach(function (m) { if (m.cost > max) max = m.cost; });
    if (max <= 0) max = 1;

    var iceCost = r.monthly[r.monthly.length - 1].cost;

    bars.innerHTML = r.monthly.map(function (m, i) {
      var pct = Math.max(1.2, (m.cost / max) * 100);
      var isIce = m.id === 'ice';
      var savePct = !isIce && iceCost > 0 ? ((iceCost - m.cost) / iceCost) * 100 : 0;
      var sub = isIce
        ? (r.fuelEfficiency + 'km/L · ' + money(r.fuelPrice) + '원/L')
        : (m.detail + ' · 평균 ' + money(m.unitPrice) + '원/kWh');
      var save = isIce ? '' : '<span class="bar-save' + (savePct < 0 ? ' is-more' : '') + '">' +
        (savePct >= 0 ? '−' + savePct.toFixed(0) : '+' + Math.abs(savePct).toFixed(0)) + '%</span>';
      return '' +
        '<div class="bar-row' + (isIce ? ' is-ice' : '') + '">' +
          '<span class="bar-label">' + m.label + save + '</span>' +
          '<span class="bar-value">' + money(m.cost) + '원<small>/월</small></span>' +
          '<span class="bar-track"><span class="bar-fill bar-' + (isIce ? 'ice' : 'ev-' + Math.min(i, 2)) + '" data-pct="' + pct.toFixed(1) + '"></span></span>' +
          '<span class="bar-sub">' + sub + '</span>' +
        '</div>';
    }).join('');

    var fills = bars.querySelectorAll('.bar-fill');
    var paint = function () {
      Array.prototype.forEach.call(fills, function (el) {
        el.style.width = el.getAttribute('data-pct') + '%';
      });
    };

    if (barsBuilt) {
      paint();
    } else {
      barsBuilt = true;
      requestAnimationFrame(paint);
    }
  }

  /* ── 세그먼트(모드) 버튼 ───────────────────────────────── */
  function paintSegments(group, value) {
    Array.prototype.forEach.call(group.querySelectorAll('.seg'), function (btn) {
      var on = btn.getAttribute('data-value') === String(value);
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ── 차종 카드 ─────────────────────────────────────────── */
  function buildCars() {
    var grid = $('car-grid');
    if (!grid) return;
    grid.innerHTML = CFG.CARS.map(function (car, i) {
      return '' +
        '<button type="button" class="car-card" data-car="' + i + '">' +
          '<span class="car-name">' + car.name + '</span>' +
          '<span class="car-trim">' + car.trim + '</span>' +
          '<span class="car-spec">' + car.battery.toFixed(1) + 'kWh <span>·</span> ' + car.rangeKm + 'km</span>' +
        '</button>';
    }).join('');

    grid.addEventListener('click', function (e) {
      var btn = e.target.closest('.car-card');
      if (!btn) return;
      var car = CFG.CARS[Number(btn.getAttribute('data-car'))];
      if (!car) return;
      applyCar(car);
      Array.prototype.forEach.call(grid.querySelectorAll('.car-card'), function (b) {
        b.classList.toggle('is-on', b === btn);
      });
    });
  }

  function applyCar(car) {
    var current = readState();
    var price = current.priceMode === 'unit' && Number(current.unitPrice) > 0
      ? Number(current.unitPrice)
      : CFG.DEFAULTS.unitPrice;

    state.mode = 'distance';
    state.priceMode = 'unit';

    $('distanceKm').value = car.rangeKm;
    $('energyKwh').value = car.battery;
    $('unitPrice').value = price;

    paintSegments(document.querySelector('[data-group="mode"]'), 'distance');
    paintSegments(document.querySelector('[data-group="priceMode"]'), 'unit');
    Array.prototype.forEach.call(document.querySelectorAll('.field[data-show="distance"], .field[data-show="odometer"]'), function (el) {
      el.hidden = el.getAttribute('data-show') !== 'distance';
    });
    togglePriceFields('unit');
    paintChips(price);
    hideBadge();
    render();
  }

  function paintChips(price) {
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-price]'), function (chip) {
      var on = Number(chip.getAttribute('data-price')) === Math.round(Number(price));
      chip.classList.toggle('is-on', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function togglePriceFields(value) {
    Array.prototype.forEach.call(document.querySelectorAll('.field[data-show="amount"], .field[data-show="unit"]'), function (el) {
      el.hidden = el.getAttribute('data-show') !== value;
    });
  }

  function hideBadge() {
    var badge = $('sample-badge');
    if (badge) badge.hidden = true;
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  function bind() {
    // 숫자 입력
    FIELDS.forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () {
        hideBadge();
        if (id === 'unitPrice') paintChips(el.value);
        render();
      });
      el.addEventListener('blur', function () {
        if (el.value !== '') el.value = Number(el.value);
      });
    });

    // 모드 세그먼트
    var modeGroup = document.querySelector('[data-group="mode"]');
    modeGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('.seg');
      if (!btn) return;
      var value = btn.getAttribute('data-value');
      if (value === state.mode) return;
      var current = readState();
      if (value === 'odometer') {
        var start = Number(current.odometerStart) || 0;
        var end = Number(current.odometerEnd) || 0;
        if (end <= start) {
          $('odometerStart').value = 0;
          $('odometerEnd').value = Math.round(Number(current.distanceKm) || 0);
        }
      } else {
        var dist = (Number(current.odometerEnd) || 0) - (Number(current.odometerStart) || 0);
        if (dist > 0) $('distanceKm').value = Math.round(dist);
      }
      state.mode = value;
      paintSegments(modeGroup, value);
      Array.prototype.forEach.call(document.querySelectorAll('.field[data-show="distance"], .field[data-show="odometer"]'), function (el) {
        el.hidden = el.getAttribute('data-show') !== value;
      });
      hideBadge();
      render();
    });

    // 충전비 입력 방식
    var priceGroup = document.querySelector('[data-group="priceMode"]');
    priceGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('.seg');
      if (!btn) return;
      var value = btn.getAttribute('data-value');
      if (value === state.priceMode) return;
      var current = readState();
      if (value === 'unit') {
        var kwh = Number(String(current.energyKwh).replace(/,/g, '')) || 0;
        var amount = Number(String(current.chargeAmount).replace(/,/g, '')) || 0;
        var unit = kwh > 0 && amount > 0 ? amount / kwh : Number(current.unitPrice) || CFG.DEFAULTS.unitPrice;
        $('unitPrice').value = Math.round(unit);
        paintChips(unit);
      } else {
        var unit2 = Number(current.unitPrice) || 0;
        var kwh2 = Number(current.energyKwh) || 0;
        if (unit2 > 0 && kwh2 > 0) $('chargeAmount').value = Math.round(unit2 * kwh2);
      }
      state.priceMode = value;
      paintSegments(priceGroup, value);
      togglePriceFields(value);
      hideBadge();
      render();
    });

    // 단가 프리셋
    var chips = document.querySelector('.chips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip[data-price]');
        if (!chip) return;
        $('unitPrice').value = chip.getAttribute('data-price');
        paintChips(chip.getAttribute('data-price'));
        hideBadge();
        render();
      });
    }

    // 유종
    var fuelGroup = document.querySelector('[data-group="fuelType"]');
    fuelGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('.seg');
      if (!btn) return;
      state.fuelType = btn.getAttribute('data-value');
      paintSegments(fuelGroup, state.fuelType);
      hideBadge();
      render();
    });

    // 월 주행거리
    var monthGroup = document.querySelector('[data-group="monthlyKm"]');
    monthGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('.seg');
      if (!btn) return;
      state.monthlyKm = Number(btn.getAttribute('data-value')) || 1500;
      paintSegments(monthGroup, state.monthlyKm);
      render();
    });

    // 초기화
    $('reset-btn').addEventListener('click', function () {
      var d = CFG.DEFAULTS;
      state.mode = d.mode;
      state.priceMode = d.priceMode;
      state.fuelType = d.fuelType;
      state.monthlyKm = 1500;
      $('distanceKm').value = d.distanceKm;
      $('odometerStart').value = d.odometerStart;
      $('odometerEnd').value = d.odometerEnd;
      $('energyKwh').value = d.energyKwh;
      $('chargeAmount').value = d.chargeAmount;
      $('unitPrice').value = d.unitPrice;
      $('fuelEfficiency').value = d.fuelEfficiency;
      $('fuelPrice').value = d.fuelPrice;
      paintSegments(document.querySelector('[data-group="mode"]'), d.mode);
      paintSegments(document.querySelector('[data-group="priceMode"]'), d.priceMode);
      paintSegments(document.querySelector('[data-group="fuelType"]'), d.fuelType);
      paintSegments(document.querySelector('[data-group="monthlyKm"]'), 1500);
      togglePriceFields(d.priceMode);
      Array.prototype.forEach.call(document.querySelectorAll('.field[data-show="distance"], .field[data-show="odometer"]'), function (el) {
        el.hidden = el.getAttribute('data-show') !== d.mode;
      });
      paintChips(d.unitPrice);
      Array.prototype.forEach.call(document.querySelectorAll('.car-card'), function (b) { b.classList.remove('is-on'); });
      var badge = $('sample-badge');
      if (badge) badge.hidden = false;
      render();
      $('distanceKm').focus();
    });

    // 폼 제출 막기(엔터)
    $('calc-form').addEventListener('submit', function (e) { e.preventDefault(); });
  }

  /* ── 전환 버튼 설정 ────────────────────────────────────── */
  function applyCta() {
    var primary = $('cta-primary');
    var secondary = $('cta-secondary');
    var note = $('cta-note');
    if (!primary) return;

    if (CONFIG.KMONG_URL) {
      primary.href = CONFIG.KMONG_URL;
      primary.textContent = '크몽에서 엑셀 템플릿 보기';
      primary.setAttribute('rel', 'noopener');
      primary.setAttribute('target', '_blank');
      secondary.hidden = false;
      secondary.href = CONFIG.BLOG_URL;
      secondary.textContent = '계산법 자세히 보기 (블로그)';
      note.textContent = CONFIG.PRODUCT_PRICE
        ? CONFIG.PRODUCT_PRICE + ' · 크몽에서 바로 받을 수 있습니다.'
        : '크몽에서 바로 받을 수 있습니다.';
    } else {
      primary.href = CONFIG.KMONG_URL_PENDING;
      primary.setAttribute('rel', 'noopener');
      secondary.hidden = true;
      note.textContent = '엑셀 템플릿은 크몽 심사 중입니다. 승인되면 이 버튼이 상품 페이지로 연결됩니다.';
    }
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    buildCars();
    bind();
    applyCta();
    togglePriceFields(state.priceMode);
    paintChips(CFG.DEFAULTS.unitPrice);
    Array.prototype.forEach.call(document.querySelectorAll('.field[data-show="distance"], .field[data-show="odometer"]'), function (el) {
      el.hidden = el.getAttribute('data-show') !== state.mode;
    });
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
