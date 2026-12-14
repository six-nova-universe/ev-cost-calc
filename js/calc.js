/*!
 * 전비 계산 로직 (UI와 분리)
 * - 브라우저에서는 window.EVCalc, Node에서는 module.exports로 노출됩니다.
 * - 모든 금액 단위: 원, 거리: km, 전력량: kWh
 */
(function (global) {
  'use strict';

  var DEFAULTS = {
    mode: 'distance', // 'distance' | 'odometer'
    distanceKm: 9400,
    odometerStart: 0,
    odometerEnd: 0,
    energyKwh: 1773,
    priceMode: 'amount', // 'amount' | 'unit'
    chargeAmount: 449400,
    unitPrice: 160,
    fuelType: 'gasoline', // 'gasoline' | 'diesel'
    fuelEfficiency: 12,
    fuelPrice: 1690
  };

  // 충전 단가 프리셋 (예시 요금 — 실제 요금은 사업자·계약에 따라 다릅니다)
  var UNIT_PRICES = [
    { id: 'home', label: '집밥 완속', price: 160, note: '자택 충전기' },
    { id: 'slow', label: '공용 완속', price: 300, note: '아파트·직장' },
    { id: 'fast', label: '공용 급속', price: 360, note: '고속도로·급속' }
  ];

  // 차종 프리셋 — 배터리 용량(kWh)과 1회 충전 주행거리(km)
  // 제조사 국내 공인 제원 참고값. 트림·연식·타이어에 따라 달라집니다.
  var CARS = [
    { id: 'ioniq5', name: '아이오닉 5', trim: '롱레인지 2WD 19인치', battery: 84.0, rangeKm: 485 },
    { id: 'ev6', name: 'EV6', trim: '롱레인지 2WD 19인치', battery: 84.0, rangeKm: 494 },
    { id: 'modely', name: '테슬라 모델 Y', trim: '롱레인지 AWD', battery: 78.0, rangeKm: 505 },
    { id: 'model3', name: '테슬라 모델 3', trim: '롱레인지 RWD', battery: 84.8, rangeKm: 517 },
    { id: 'casper', name: '캐스퍼 일렉트릭', trim: '항속형 15인치', battery: 49.0, rangeKm: 315 },
    { id: 'kona', name: '코나 일렉트릭', trim: '롱레인지 17인치', battery: 64.8, rangeKm: 417 }
  ];

  // 충전 습관 시나리오 — 구성 비율과 kWh당 단가(예시 요금)
  var HABITS = [
    {
      id: 'home',
      label: '집밥 100%',
      detail: '자택 충전만',
      mix: [{ price: 160, share: 1.0 }]
    },
    {
      id: 'slow',
      label: '완속 위주',
      detail: '집밥 60 · 완속 30 · 급속 10',
      mix: [{ price: 160, share: 0.6 }, { price: 300, share: 0.3 }, { price: 360, share: 0.1 }]
    },
    {
      id: 'fast',
      label: '급속 위주',
      detail: '급속 80 · 집밥 20',
      mix: [{ price: 360, share: 0.8 }, { price: 160, share: 0.2 }]
    }
  ];

  var FUEL_NAMES = { gasoline: '휘발유', diesel: '경유' };

  function num(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var cleaned = String(value).replace(/[^0-9.\-]/g, '');
    var n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  }

  function positive(value) {
    var n = num(value);
    return n > 0 ? n : 0;
  }

  /** 습관 구성의 가중 평균 단가 */
  function habitPrice(mix) {
    var sum = 0;
    for (var i = 0; i < mix.length; i++) sum += mix[i].price * mix[i].share;
    return sum;
  }

  /**
   * 계산 본체.
   * @param {object} raw 부분 입력(없는 값은 DEFAULTS 사용)
   * @returns {object} 화면에 그대로 쓸 수 있는 원시 숫자 묶음
   */
  function compute(raw) {
    var input = {};
    for (var k in DEFAULTS) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) input[k] = DEFAULTS[k];
    if (raw) for (var r in raw) if (Object.prototype.hasOwnProperty.call(raw, r)) input[r] = raw[r];

    var odometerStart = positive(input.odometerStart) || 0;
    var odometerEnd = positive(input.odometerEnd) || 0;
    var distance =
      input.mode === 'odometer'
        ? Math.max(0, num(input.odometerEnd) - num(input.odometerStart))
        : positive(input.distanceKm);

    var kwh = positive(input.energyKwh);
    var amount = positive(input.chargeAmount);
    var unitInput = positive(input.unitPrice);

    var unitPrice = input.priceMode === 'unit' ? unitInput : kwh > 0 ? amount / kwh : 0;
    var chargeCost = input.priceMode === 'unit' ? unitInput * kwh : amount;

    var evPerKm = distance > 0 ? chargeCost / distance : 0;
    var evKmPerKwh = kwh > 0 ? distance / kwh : 0;

    var efficiency = positive(input.fuelEfficiency);
    var fuelPrice = positive(input.fuelPrice);
    var icePerKm = efficiency > 0 ? fuelPrice / efficiency : 0;

    var iceCost = distance * icePerKm;
    var savings = iceCost - chargeCost;
    var savingsRate = iceCost > 0 ? (savings / iceCost) * 100 : 0;
    var diffPerKm = icePerKm - evPerKm;

    var valid = distance > 0 && kwh > 0 && unitPrice > 0 && icePerKm > 0;

    var annual = [15000, 20000].map(function (km) {
      return { km: km, savings: diffPerKm * km, evCost: evPerKm * km, iceCost: icePerKm * km };
    });

    // 충전 습관별 월 유지비 (월 주행거리는 호출할 때 넘깁니다)
    var monthlyKm = positive(raw && raw.monthlyKm) || 1500;
    var monthly = HABITS.map(function (habit) {
      var price = habitPrice(habit.mix);
      var monthKwh = evKmPerKwh > 0 ? monthlyKm / evKmPerKwh : 0;
      return {
        id: habit.id,
        label: habit.label,
        detail: habit.detail,
        unitPrice: price,
        kwh: monthKwh,
        cost: monthKwh * price
      };
    });
    monthly.push({
      id: 'ice',
      label: FUEL_NAMES[input.fuelType] + '차',
      detail: efficiency + 'km/L · ' + fuelPrice.toLocaleString('ko-KR') + '원/L',
      unitPrice: 0,
      kwh: 0,
      cost: monthlyKm * icePerKm
    });

    return {
      input: input,
      distance: distance,
      odometerDistance: Math.max(0, odometerEnd - odometerStart),
      kwh: kwh,
      chargeCost: chargeCost,
      unitPrice: unitPrice,
      evPerKm: evPerKm,
      evKmPerKwh: evKmPerKwh,
      icePerKm: icePerKm,
      iceCost: iceCost,
      fuelName: FUEL_NAMES[input.fuelType] || FUEL_NAMES.gasoline,
      fuelEfficiency: efficiency,
      fuelPrice: fuelPrice,
      savings: savings,
      savingsRate: savingsRate,
      diffPerKm: diffPerKm,
      annual: annual,
      monthly: monthly,
      monthlyKm: monthlyKm,
      valid: valid,
      fuelMissing: !(efficiency > 0 && fuelPrice > 0)
    };
  }

  /** 1회 완충 기준 입력값 만들기 */
  function carInput(car, unitPrice) {
    return {
      mode: 'distance',
      distanceKm: car.rangeKm,
      energyKwh: car.battery,
      priceMode: 'unit',
      unitPrice: unitPrice || DEFAULTS.unitPrice
    };
  }

  function fmtInt(n) {
    if (!isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }

  function fmtFixed(n, digits) {
    if (!isFinite(n)) return '—';
    return n.toFixed(digits === undefined ? 2 : digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  var api = {
    DEFAULTS: DEFAULTS,
    UNIT_PRICES: UNIT_PRICES,
    CARS: CARS,
    HABITS: HABITS,
    FUEL_NAMES: FUEL_NAMES,
    compute: compute,
    carInput: carInput,
    habitPrice: habitPrice,
    fmtInt: fmtInt,
    fmtFixed: fmtFixed
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.EVCalc = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
