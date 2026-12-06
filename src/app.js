/**
 * LZNK ANALITIK - LOGIK UTAMA APLIKASI
 * Lembaga Zakat Negeri Kedah Darul Aman
 */

import { INITIAL_LZNK_DATA, DISTRICT_MAP } from './data/lznk-data.js';
import { loadDashboardData } from './services/lznkApi.js';

let currentData = { ...INITIAL_LZNK_DATA };
let activeTab = 'zakat-types';
let searchQuery = '';
let currentTheme = localStorage.getItem('lznk_theme') || 'dark';

let charts = {
  monthlyTrend: null,
  targetVsActual: null,
  districts: null,
  payments: null,
  distribution: null,
  channels: null,
};

export function formatCurrency(val) {
  const num = parseFloat(val) || 0;
  return num.toLocaleString('ms-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatInteger(val) {
  const num = parseInt(val, 10) || 0;
  return num.toLocaleString('ms-MY');
}

export function formatPercent(val) {
  const num = parseFloat(val) || 0;
  return `${num.toFixed(1)}%`;
}

function animateValue(elementId, start, end, duration = 1200, isCurrency = true) {
  const obj = document.getElementById(elementId);
  if (!obj) return;

  const startTimestamp = performance.now();
  const step = (now) => {
    const elapsed = now - startTimestamp;
    const progress = Math.min(elapsed / duration, 1);
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const currentVal = start + (end - start) * easeProgress;

    obj.textContent = isCurrency ? formatCurrency(currentVal) : formatInteger(currentVal);

    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      obj.textContent = isCurrency ? formatCurrency(end) : formatInteger(end);
    }
  };
  window.requestAnimationFrame(step);
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="material-symbols-outlined toast-icon">${type === 'success' ? 'check_circle' : 'error'}</span>
    <span>${message}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function updateKpiCards(data) {
  const { summary } = data;

  animateValue('kpi-total-collection', 0, summary.totalCollection, 1000, true);
  animateValue('kpi-target-amount', 0, summary.targetCollection, 1000, true);
  animateValue('kpi-distribution-amount', 0, summary.totalDistribution, 1000, true);
  animateValue('kpi-total-payers', 0, summary.totalPayers, 1000, false);

  const targetPctEl = document.getElementById('kpi-target-pct');
  const progressBarEl = document.getElementById('kpi-progress-bar');
  const headerAchieveEl = document.getElementById('header-achievement-rate');

  const achievePct = summary.achievementPct || 100;
  if (targetPctEl) targetPctEl.textContent = formatPercent(achievePct);
  if (headerAchieveEl) headerAchieveEl.textContent = formatPercent(achievePct);

  if (progressBarEl) {
    const boundedPct = Math.min(Math.max(achievePct, 0), 100);
    progressBarEl.style.width = `${boundedPct}%`;
  }

  const surplus = summary.totalCollection - summary.targetCollection;
  const surplusBadgeEl = document.getElementById('kpi-surplus-badge');
  if (surplusBadgeEl) {
    if (surplus >= 0) {
      surplusBadgeEl.textContent = `Lebihan +RM ${formatCurrency(surplus / 1000000)}M`;
    } else {
      surplusBadgeEl.textContent = `Kekurangan -RM ${formatCurrency(Math.abs(surplus) / 1000000)}M`;
    }
  }

  const lastUpdatedEl = document.getElementById('last-updated-text');
  if (lastUpdatedEl) {
    const d = new Date();
    lastUpdatedEl.textContent = `${d.toLocaleDateString('ms-MY')} ${d.toLocaleTimeString('ms-MY')}`;
  }

  const statusPill = document.getElementById('api-status-pill');
  const statusText = document.getElementById('api-status-text');
  if (statusPill && statusText) {
    if (data.isLive) {
      statusText.textContent = 'WebService LZNK: Segerak Langsung';
      statusPill.className = 'status-pill status-live';
    } else {
      statusText.textContent = 'WebService LZNK: Cache Rasmi';
      statusPill.className = 'status-pill status-live';
    }
  }
}

function getChartThemeColors() {
  const isDark = currentTheme === 'dark';
  return {
    textColor: isDark ? '#94a3b8' : '#475569',
    gridColor: isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.06)',
    cardBg: isDark ? '#0f1620' : '#ffffff',
    tooltipBg: isDark ? 'rgba(15, 22, 32, 0.95)' : 'rgba(255, 255, 255, 0.98)',
    tooltipTitle: isDark ? '#f8fafc' : '#0f172a',
    tooltipBody: isDark ? '#cbd5e1' : '#334155',
  };
}

function initMonthlyTrendChart(data) {
  const ctx = document.getElementById('monthlyTrendChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const months = data.monthlyComparison.map((m) => m.short);
  const data2024 = data.monthlyComparison.map((m) => m.y2024 / 1000000);
  const data2023 = data.monthlyComparison.map((m) => m.y2023 / 1000000);

  if (charts.monthlyTrend) charts.monthlyTrend.destroy();

  charts.monthlyTrend = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Kutipan 2024 (RM Juta)',
          data: data2024,
          backgroundColor: 'rgba(16, 185, 129, 0.85)',
          hoverBackgroundColor: '#10b981',
          borderRadius: 6,
          borderSkipped: false,
          barPercentage: 0.6,
          categoryPercentage: 0.8,
        },
        {
          label: 'Kutipan 2023 (RM Juta)',
          data: data2023,
          backgroundColor: 'rgba(245, 158, 11, 0.65)',
          hoverBackgroundColor: '#f59e0b',
          borderRadius: 6,
          borderSkipped: false,
          barPercentage: 0.6,
          categoryPercentage: 0.8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: themeColors.textColor, font: { family: 'Plus Jakarta Sans', weight: 600 } },
        },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          borderColor: 'rgba(255, 255, 255, 0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: (item) => ` ${item.dataset.label}: RM ${item.raw.toFixed(2)} Juta`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: themeColors.textColor, font: { weight: 600 } },
        },
        y: {
          grid: { color: themeColors.gridColor },
          ticks: {
            color: themeColors.textColor,
            callback: (val) => `RM ${val}M`,
          },
        },
      },
    },
  });
}

function initTargetVsActualChart(data) {
  const ctx = document.getElementById('targetVsActualChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const topTargets = data.targets.filter((t) => t.actual > 1000000);
  const labels = topTargets.map((t) => t.name.replace('ZAKAT ', ''));
  const actuals = topTargets.map((t) => t.actual / 1000000);
  const targets = topTargets.map((t) => t.target / 1000000);

  if (charts.targetVsActual) charts.targetVsActual.destroy();

  charts.targetVsActual = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Kutipan Sebenar (RM Juta)',
          data: actuals,
          backgroundColor: '#10b981',
          borderRadius: 6,
        },
        {
          label: 'Sasaran Tahunan (RM Juta)',
          data: targets,
          backgroundColor: '#f59e0b',
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: themeColors.textColor, font: { family: 'Plus Jakarta Sans', weight: 600 } },
        },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          callbacks: {
            label: (item) => ` ${item.dataset.label}: RM ${item.raw.toFixed(2)} Juta`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: themeColors.textColor, font: { weight: 600 } },
        },
        y: {
          grid: { color: themeColors.gridColor },
          ticks: {
            color: themeColors.textColor,
            callback: (val) => `RM ${val}M`,
          },
        },
      },
    },
  });
}

function initDistrictChart(data) {
  const ctx = document.getElementById('districtChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const sortedDistricts = [...data.districts].sort((a, b) => b.amount - a.amount);
  const labels = sortedDistricts.map((d) => d.name);
  const amounts = sortedDistricts.map((d) => d.amount / 1000000);

  if (charts.districts) charts.districts.destroy();

  charts.districts = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Jumlah Kutipan (RM Juta)',
          data: amounts,
          backgroundColor: (context) => {
            const index = context.dataIndex;
            return index === 0 ? '#10b981' : index < 4 ? '#059669' : '#34d399';
          },
          borderRadius: 6,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          callbacks: {
            label: (item) => ` Jumlah Kutipan: RM ${item.raw.toFixed(2)} Juta`,
          },
        },
      },
      scales: {
        x: {
          grid: { color: themeColors.gridColor },
          ticks: {
            color: themeColors.textColor,
            callback: (val) => `RM ${val}M`,
          },
        },
        y: {
          grid: { display: false },
          ticks: { color: themeColors.textColor, font: { weight: 600 } },
        },
      },
    },
  });
}

function initPaymentMethodsChart(data) {
  const ctx = document.getElementById('paymentMethodsChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const sorted = [...data.paymentMethods].sort((a, b) => b.amount - a.amount);
  const labels = sorted.map((p) => p.method);
  const amounts = sorted.map((p) => p.amount);

  const colors = [
    '#10b981', '#059669', '#3b82f6', '#f59e0b',
    '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6',
    '#64748b', '#f97316'
  ];

  if (charts.payments) charts.payments.destroy();

  charts.payments = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: amounts,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: themeColors.cardBg,
          hoverOffset: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: themeColors.textColor,
            font: { family: 'Plus Jakarta Sans', size: 11, weight: 600 },
            boxWidth: 12,
            padding: 10,
          },
        },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          callbacks: {
            label: (item) => {
              const val = item.raw;
              const total = amounts.reduce((a, b) => a + b, 0);
              const pct = ((val / total) * 100).toFixed(1);
              return ` RM ${formatCurrency(val)} (${pct}%)`;
            },
          },
        },
      },
      cutout: '68%',
    },
  });
}

function initDistributionSchemeChart(data) {
  const ctx = document.getElementById('distributionSchemeChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const sorted = [...data.distributionSchemes].sort((a, b) => b.amount - a.amount);
  const labels = sorted.map((s) => s.scheme.replace('SKIM AGIHAN ', ''));
  const amounts = sorted.map((s) => s.amount / 1000000);

  if (charts.distribution) charts.distribution.destroy();

  charts.distribution = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Jumlah Agihan (RM Juta)',
          data: amounts,
          backgroundColor: [
            '#10b981', '#059669', '#f59e0b', '#6366f1',
            '#64748b', '#06b6d4', '#8b5cf6', '#ec4899',
            '#14b8a6', '#ef4444'
          ],
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          callbacks: {
            label: (item) => ` Agihan: RM ${item.raw.toFixed(2)} Juta`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: themeColors.textColor,
            font: { size: 10, weight: 600 },
            maxRotation: 45,
            minRotation: 20,
          },
        },
        y: {
          grid: { color: themeColors.gridColor },
          ticks: {
            color: themeColors.textColor,
            callback: (val) => `RM ${val}M`,
          },
        },
      },
    },
  });
}

function initChannelsChart(data) {
  const ctx = document.getElementById('channelsChart')?.getContext('2d');
  if (!ctx) return;

  const themeColors = getChartThemeColors();
  const labels = data.channels.map((c) => c.name);
  const amounts = data.channels.map((c) => c.amount);

  if (charts.channels) charts.channels.destroy();

  charts.channels = new Chart(ctx, {
    type: 'pie',
    data: {
      labels,
      datasets: [
        {
          data: amounts,
          backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#8b5cf6'],
          borderWidth: 2,
          borderColor: themeColors.cardBg,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: themeColors.textColor,
            font: { family: 'Plus Jakarta Sans', size: 11, weight: 600 },
            padding: 12,
          },
        },
        tooltip: {
          backgroundColor: themeColors.tooltipBg,
          titleColor: themeColors.tooltipTitle,
          bodyColor: themeColors.tooltipBody,
          callbacks: {
            label: (item) => {
              const val = item.raw;
              const total = amounts.reduce((a, b) => a + b, 0);
              const pct = ((val / total) * 100).toFixed(1);
              return ` RM ${formatCurrency(val)} (${pct}%)`;
            },
          },
        },
      },
    },
  });
}

function renderAllCharts(data) {
  initMonthlyTrendChart(data);
  initTargetVsActualChart(data);
  initDistrictChart(data);
  initPaymentMethodsChart(data);
  initDistributionSchemeChart(data);
  initChannelsChart(data);
}

function renderTable() {
  const thead = document.getElementById('table-head');
  const tbody = document.getElementById('table-body');
  const recordCountEl = document.getElementById('table-record-count');
  const totalSumEl = document.getElementById('table-total-sum');

  if (!thead || !tbody) return;

  let headers = [];
  let rows = [];
  let totalSum = 0;
  const q = searchQuery.toLowerCase().trim();

  if (activeTab === 'zakat-types') {
    headers = ['Jenis Zakat', 'Sasaran Tahunan (RM)', 'Kutipan Sebenar (RM)', 'Pencapaian (%)', 'Varians (RM)'];
    const filtered = currentData.targets.filter((t) => {
      return !q || t.name.toLowerCase().includes(q) || (t.type && t.type.toLowerCase().includes(q));
    });

    rows = filtered.map((t) => {
      totalSum += t.actual;
      const pct = t.target > 0 ? (t.actual / t.target) * 100 : 0;
      const diff = t.actual - t.target;
      const badgeClass = pct >= 100 ? 'badge-success' : 'badge-gold';
      const isSurplus = diff >= 0;

      return `
        <tr>
          <td><strong>${t.name}</strong></td>
          <td class="text-right">${t.target > 0 ? formatCurrency(t.target) : '-'}</td>
          <td class="text-right"><strong class="text-emerald">RM ${formatCurrency(t.actual)}</strong></td>
          <td class="text-right">
            <span class="badge ${badgeClass}">${t.target > 0 ? formatPercent(pct) : '-'}</span>
          </td>
          <td class="text-right" style="color: ${isSurplus ? 'var(--emerald-400)' : 'var(--gold-400)'}">
            ${isSurplus ? '+' : ''}${formatCurrency(diff)}
          </td>
        </tr>
      `;
    });
  } else if (activeTab === 'districts') {
    headers = ['Kod', 'Nama Daerah Pentadbiran', 'Zon', 'Jumlah Kutipan (RM)', 'Perkongsian (%)'];
    const filtered = currentData.districts.filter((d) => {
      return !q || d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
    });

    const totalDistrictsAmount = currentData.districts.reduce((a, b) => a + b.amount, 0);

    rows = filtered.map((d) => {
      totalSum += d.amount;
      const zone = DISTRICT_MAP[d.code]?.zone || 'Kedah';
      const pct = (d.amount / totalDistrictsAmount) * 100;

      return `
        <tr>
          <td><span class="badge badge-emerald">${d.code}</span></td>
          <td><strong>${d.name}</strong></td>
          <td><span class="mini-pill">${zone}</span></td>
          <td class="text-right"><strong class="text-emerald">RM ${formatCurrency(d.amount)}</strong></td>
          <td class="text-right"><span class="badge badge-gold">${formatPercent(pct)}</span></td>
        </tr>
      `;
    });
  } else if (activeTab === 'payments') {
    headers = ['Kaedah Pembayaran', 'Jumlah Kutipan (RM)', 'Bilangan Pembayar', 'Purata / Pembayar', 'Perkongsian (%)'];
    const filtered = currentData.paymentMethods.filter((p) => {
      return !q || p.method.toLowerCase().includes(q);
    });

    const totalPay = currentData.paymentMethods.reduce((a, b) => a + b.amount, 0);

    rows = filtered.map((p) => {
      totalSum += p.amount;
      const avg = p.payers > 0 ? p.amount / p.payers : 0;
      const pct = (p.amount / totalPay) * 100;

      return `
        <tr>
          <td><strong>${p.method}</strong></td>
          <td class="text-right"><strong class="text-emerald">RM ${formatCurrency(p.amount)}</strong></td>
          <td class="text-right">${formatInteger(p.payers)}</td>
          <td class="text-right">RM ${formatCurrency(avg)}</td>
          <td class="text-right"><span class="badge badge-purple">${formatPercent(pct)}</span></td>
        </tr>
      `;
    });
  } else if (activeTab === 'distribution') {
    headers = ['Skim Agihan Zakat LZNK', 'Golongan Asnaf', 'Jumlah Agihan (RM)', 'Perkongsian Agihan (%)'];
    const filtered = currentData.distributionSchemes.filter((s) => {
      return !q || s.scheme.toLowerCase().includes(q) || (s.asnaf && s.asnaf.toLowerCase().includes(q));
    });

    const totalDist = currentData.distributionSchemes.reduce((a, b) => a + b.amount, 0);

    rows = filtered.map((s) => {
      totalSum += s.amount;
      const pct = (s.amount / totalDist) * 100;

      return `
        <tr>
          <td><strong>${s.scheme}</strong></td>
          <td><span class="badge badge-blue">${s.asnaf || 'Asnaf Kedah'}</span></td>
          <td class="text-right"><strong class="text-blue">RM ${formatCurrency(s.amount)}</strong></td>
          <td class="text-right"><span class="badge badge-gold">${formatPercent(pct)}</span></td>
        </tr>
      `;
    });
  }

  thead.innerHTML = `
    <tr>
      ${headers.map((h, i) => `<th class="${i >= headers.length - 3 ? 'text-right' : ''}">${h}</th>`).join('')}
    </tr>
  `;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="${headers.length}" style="text-align: center; padding: 2rem; color: var(--text-muted);">
          Tiada rekod sepadan dengan carian "${searchQuery}".
        </td>
      </tr>
    `;
  } else {
    tbody.innerHTML = rows.join('');
  }

  if (recordCountEl) {
    recordCountEl.textContent = `Menunjukkan ${rows.length} rekod`;
  }
  if (totalSumEl) {
    totalSumEl.textContent = `RM ${formatCurrency(totalSum)}`;
  }
}

function exportToCsv() {
  let filename = `LZNK_${activeTab}_${currentData.year}.csv`;
  let csvContent = 'data:text/csv;charset=utf-8,';

  if (activeTab === 'zakat-types') {
    csvContent += 'Jenis Zakat,Sasaran Tahunan (RM),Kutipan Sebenar (RM),Pencapaian (%),Varians (RM)\r\n';
    currentData.targets.forEach((t) => {
      const pct = t.target > 0 ? ((t.actual / t.target) * 100).toFixed(2) : 0;
      const diff = (t.actual - t.target).toFixed(2);
      csvContent += `"${t.name}",${t.target},${t.actual},${pct}%,${diff}\r\n`;
    });
  } else if (activeTab === 'districts') {
    csvContent += 'Kod,Nama Daerah,Zon,Jumlah Kutipan (RM)\r\n';
    currentData.districts.forEach((d) => {
      const zone = DISTRICT_MAP[d.code]?.zone || 'Kedah';
      csvContent += `"${d.code}","${d.name}","${zone}",${d.amount}\r\n`;
    });
  } else if (activeTab === 'payments') {
    csvContent += 'Kaedah Bayaran,Jumlah Kutipan (RM),Bilangan Pembayar,Purata (RM)\r\n';
    currentData.paymentMethods.forEach((p) => {
      const avg = p.payers > 0 ? (p.amount / p.payers).toFixed(2) : 0;
      csvContent += `"${p.method}",${p.amount},${p.payers},${avg}\r\n`;
    });
  } else if (activeTab === 'distribution') {
    csvContent += 'Skim Agihan Zakat,Golongan Asnaf,Jumlah Agihan (RM)\r\n';
    currentData.distributionSchemes.forEach((s) => {
      csvContent += `"${s.scheme}","${s.asnaf || 'Asnaf'}",${s.amount}\r\n`;
    });
  }

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();

  showToast(`Fail CSV berjaya dimuat turun: ${filename}`, 'success');
}

function setupTheme() {
  document.body.className = `theme-${currentTheme}`;
  const themeIcon = document.getElementById('theme-icon');
  if (themeIcon) {
    themeIcon.textContent = currentTheme === 'dark' ? 'light_mode' : 'dark_mode';
  }

  const toggleBtn = document.getElementById('btn-theme-toggle');
  toggleBtn?.addEventListener('click', () => {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.body.className = `theme-${currentTheme}`;
    localStorage.setItem('lznk_theme', currentTheme);
    if (themeIcon) {
      themeIcon.textContent = currentTheme === 'dark' ? 'light_mode' : 'dark_mode';
    }
    renderAllCharts(currentData);
    showToast(`Tema ditukar kepada Mod ${currentTheme === 'dark' ? 'Gelap' : 'Cerah'}`);
  });
}

async function handleSync() {
  const syncBtn = document.getElementById('btn-sync');
  const syncIcon = document.getElementById('sync-icon');
  const yearSelect = document.getElementById('year-select');
  const selectedYear = yearSelect?.value || '2024';

  if (syncIcon) syncIcon.classList.add('sync-spinning');
  if (syncBtn) syncBtn.disabled = true;

  try {
    showToast(`Menghubungi WebService LZNK untuk tahun ${selectedYear}...`);
    const freshData = await loadDashboardData(selectedYear);
    currentData = freshData;

    updateKpiCards(currentData);
    renderAllCharts(currentData);
    renderTable();

    showToast(`Segerak berjaya! Data terkini dimuat turun dari WebService LZNK`, 'success');
  } catch (err) {
    console.error('Ralat segerak:', err);
    showToast('Gagal menyegerak data langsung. Menggunakan cache rasmi.', 'error');
  } finally {
    if (syncIcon) syncIcon.classList.remove('sync-spinning');
    if (syncBtn) syncBtn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  setupTheme();

  updateKpiCards(currentData);
  renderAllCharts(currentData);
  renderTable();

  const yearSelect = document.getElementById('year-select');
  yearSelect?.addEventListener('change', async () => {
    handleSync();
  });

  document.getElementById('btn-sync')?.addEventListener('click', handleSync);
  document.getElementById('btn-print')?.addEventListener('click', () => {
    window.print();
  });
  document.getElementById('btn-export-csv')?.addEventListener('click', exportToCsv);

  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      renderTable();
    });
  });

  const searchInput = document.getElementById('table-search-input');
  const clearBtn = document.getElementById('btn-clear-search');

  searchInput?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (clearBtn) clearBtn.style.display = searchQuery ? 'flex' : 'none';
    renderTable();
  });

  clearBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    searchQuery = '';
    clearBtn.style.display = 'none';
    renderTable();
  });

  loadDashboardData('2024').then((freshData) => {
    if (freshData.isLive) {
      currentData = freshData;
      updateKpiCards(currentData);
      renderAllCharts(currentData);
      renderTable();
    }
  });
});
