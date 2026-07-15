(() => {
  'use strict';

  const MINIMUM_WAGE = 10700;
  const DEFAULT_MONTHLY_REGULAR_HOURS = 174;
  const DEFAULT_MONTHLY_HOLIDAY_HOURS = 35;
  let mode = 'weekly';

  const $ = (id) => document.getElementById(id);
  const form = $('wage-form');
  const tabs = [...document.querySelectorAll('.mode-tab')];

  const parseMoney = (value) => {
    const number = Number(String(value).replace(/[^0-9.-]/g, ''));
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  };
  const parseNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  };
  const money = (value) => `${Math.round(value).toLocaleString('ko-KR')}원`;
  const hours = (value) => `${Number(value.toFixed(2)).toLocaleString('ko-KR')}시간`;
  const floor1000 = (value) => Math.floor(value / 1000) * 1000;

  function weeklyHolidayHours(weeklyHours, enabled) {
    if (!enabled || weeklyHours < 15) return 0;
    return Math.min(weeklyHours, 40) / 40 * 8;
  }

  function getMonthlyHours(holidayEnabled) {
    const regular = Math.min(parseNumber($('monthly-regular-hours').value), 744);
    const holidayInput = Math.min(parseNumber($('monthly-holiday-hours').value), 744);
    const holiday = holidayEnabled ? holidayInput : 0;
    return { regular, holiday, total: regular + holiday };
  }

  function getGrossData() {
    const wage = parseMoney($('hourly-wage').value);
    const holidayEnabled = $('holiday-pay').checked;

    if (mode === 'weekly') {
      const regular = Math.min(parseNumber($('weekly-hours').value), 168);
      const holiday = weeklyHolidayHours(regular, holidayEnabled);
      return {
        wage,
        regular,
        holiday,
        totalHours: regular + holiday,
        basePay: wage * regular,
        holidayPay: wage * holiday
      };
    }

    const monthly = getMonthlyHours(holidayEnabled);
    return {
      wage,
      regular: monthly.regular,
      holiday: monthly.holiday,
      totalHours: monthly.total,
      basePay: wage * monthly.regular,
      holidayPay: wage * monthly.holiday
    };
  }

  function calculate() {
    const data = getGrossData();
    const grossPay = data.basePay + data.holidayPay;
    const isWeekly = mode === 'weekly';
    const isEmployer = mode === 'employer';

    $('result-period').textContent = isWeekly ? '예상 주급' : (isEmployer ? '사업주 총 인건비' : '예상 월급');
    $('result-total').textContent = isEmployer ? money(grossPay) : money(grossPay);
    $('result-caption').textContent = isWeekly
      ? '주휴수당을 포함한 세전 금액입니다.'
      : ($('holiday-pay').checked
        ? `월 기본근로 ${hours(data.regular)}와 주휴 ${hours(data.holiday)}를 합산했습니다.`
        : `주휴시간을 제외하고 월 기본근로 ${hours(data.regular)}만 계산했습니다.`);
    $('regular-hours-result').textContent = hours(data.regular);
    $('holiday-hours-result').textContent = hours(data.holiday);
    $('base-pay-result').textContent = money(data.basePay);
    $('holiday-pay-result').textContent = money(data.holidayPay);
    $('formula-box').textContent = `${data.wage.toLocaleString('ko-KR')}원 × (${hours(data.regular)} + 주휴 ${hours(data.holiday)})`;

    if (!isWeekly) {
      calculateDeductions(grossPay);
      if (isEmployer) calculateEmployerCosts(grossPay);
    }
  }

  function insuranceBase(grossPay) {
    const nonTaxable = Math.min(parseMoney($('non-taxable').value), grossPay);
    return Math.max(0, grossPay - nonTaxable);
  }

  function pensionAmount(base, rate) {
    const pensionBase = Math.min(6590000, Math.max(410000, floor1000(base)));
    return pensionBase * rate;
  }

  function calculateDeductions(grossPay) {
    const base = insuranceBase(grossPay);
    const pensionRate = parseNumber($('pension-rate').value) / 100;
    const healthRate = parseNumber($('health-rate').value) / 100;
    const careRate = parseNumber($('care-rate').value) / 100;
    const employmentRate = parseNumber($('employment-rate').value) / 100;
    const tax = parseMoney($('income-tax').value);

    const pension = pensionAmount(base, pensionRate);
    const health = base * healthRate;
    const care = base * careRate;
    const employment = base * employmentRate;
    const total = pension + health + care + employment + tax;
    const net = Math.max(0, grossPay - total);

    $('pension-result').textContent = money(pension);
    $('health-result').textContent = money(health);
    $('care-result').textContent = money(care);
    $('employment-result').textContent = money(employment);
    $('tax-result').textContent = money(tax);
    $('deduction-total').textContent = money(total);
    $('net-pay-result').textContent = money(net);
  }

  function calculateEmployerCosts(grossPay) {
    const base = insuranceBase(grossPay);
    const pensionRate = parseNumber($('employer-pension-rate').value) / 100;
    const healthRate = parseNumber($('employer-health-rate').value) / 100;
    const careRate = parseNumber($('employer-care-rate').value) / 100;
    const employmentRate = parseNumber($('employer-employment-rate').value) / 100;
    const vocationalRate = parseNumber($('vocational-rate').value) / 100;
    const accidentIndustryRate = parseNumber($('accident-rate').value) / 100;
    const accidentExtraRate = 0.156 / 100; // 출퇴근 0.06 + 임금채권 0.09 + 석면 0.006

    const pension = pensionAmount(base, pensionRate);
    const health = base * healthRate;
    const care = base * careRate;
    const employment = base * (employmentRate + vocationalRate);
    const accident = base * (accidentIndustryRate + accidentExtraRate);
    const totalInsurance = pension + health + care + employment + accident;
    const totalLaborCost = grossPay + totalInsurance;

    $('employer-pension-result').textContent = money(pension);
    $('employer-health-result').textContent = money(health);
    $('employer-care-result').textContent = money(care);
    $('employer-employment-result').textContent = money(employment);
    $('employer-accident-result').textContent = money(accident);
    $('employer-insurance-total').textContent = money(totalInsurance);
    $('employer-gross-pay').textContent = money(grossPay);
    $('employer-total-cost').textContent = money(totalLaborCost);
    $('result-total').textContent = money(totalLaborCost);
    $('result-caption').textContent = `세전 월급 ${money(grossPay)}과 사업주 부담 보험료를 합한 예상 지출입니다.`;
  }

  function setMode(nextMode) {
    mode = nextMode;
    tabs.forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    const monthly = mode !== 'weekly';
    $('weekly-hours-field').classList.toggle('hidden', monthly);
    $('monthly-hours-field').classList.toggle('hidden', !monthly);
    $('monthly-options').classList.toggle('hidden', !monthly);
    $('deduction-box').classList.toggle('hidden', !monthly || mode === 'employer');
    $('employer-box').classList.toggle('hidden', mode !== 'employer');
    $('employer-rate-settings').classList.toggle('hidden', mode !== 'employer');
    updateMonthlyHolidayField();
    calculate();
  }


  function updateMonthlyHolidayField() {
    const enabled = $('holiday-pay').checked;
    $('monthly-holiday-hours').disabled = !enabled;
    $('monthly-holiday-hours').closest('.field').classList.toggle('field-disabled', !enabled);
  }

  function formatMoneyInput(input) {
    const value = parseMoney(input.value);
    input.value = value ? value.toLocaleString('ko-KR') : '0';
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate();
  });
  form.addEventListener('input', (event) => {
    if (event.target.id === 'holiday-pay') updateMonthlyHolidayField();
    if (event.target.matches('input, select')) calculate();
  });

  ['hourly-wage', 'non-taxable', 'income-tax'].forEach((id) => {
    $(id).addEventListener('blur', (event) => formatMoneyInput(event.target));
    $(id).addEventListener('focus', (event) => event.target.select());
  });

  $('company-size').addEventListener('change', (event) => {
    $('vocational-rate').value = event.target.value;
    calculate();
  });

  $('minimum-button').addEventListener('click', () => {
    $('hourly-wage').value = MINIMUM_WAGE.toLocaleString('ko-KR');
    calculate();
  });

  $('reset-button').addEventListener('click', () => {
    $('hourly-wage').value = MINIMUM_WAGE.toLocaleString('ko-KR');
    $('weekly-hours').value = '40';
    $('monthly-regular-hours').value = String(DEFAULT_MONTHLY_REGULAR_HOURS);
    $('monthly-holiday-hours').value = String(DEFAULT_MONTHLY_HOLIDAY_HOURS);
    $('holiday-pay').checked = true;
    $('non-taxable').value = '200,000';
    $('pension-rate').value = '4.75';
    $('health-rate').value = '3.595';
    $('care-rate').value = '0.4724';
    $('employment-rate').value = '0.9';
    $('income-tax').value = '0';
    $('employer-pension-rate').value = '4.75';
    $('employer-health-rate').value = '3.595';
    $('employer-care-rate').value = '0.4724';
    $('employer-employment-rate').value = '0.9';
    $('company-size').value = '0.25';
    $('vocational-rate').value = '0.25';
    $('accident-rate').value = '0.5';
    setMode('weekly');
  });

  updateMonthlyHolidayField();
  calculate();
})();
