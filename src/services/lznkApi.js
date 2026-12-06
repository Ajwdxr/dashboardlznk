/**
 * LZNK WebService API Client
 * Mengurus komunikasi dengan: https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx
 */

import { INITIAL_LZNK_DATA } from '../data/lznk-data.js';

const BASE_URL = '/api-lznk';
const TIMEOUT_MS = 12000;

export async function fetchFromAsmx(endpoint, params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = `${BASE_URL}/${endpoint}?${query}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/xml, text/xml, */*',
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const xmlText = await response.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    const stringNode = xmlDoc.getElementsByTagName('string')[0];

    if (!stringNode || !stringNode.textContent) {
      throw new Error('Tiada data JSON ditemui dalam nod respons XML');
    }

    const jsonData = JSON.parse(stringNode.textContent);
    return { success: true, data: jsonData, isLive: true };
  } catch (error) {
    clearTimeout(timeoutId);
    console.warn(`[LZNK API] Panggilan ke ${endpoint} gagal atau terhenti:`, error.message);
    return { success: false, error: error.message, isLive: false };
  }
}

/**
 * Muat turun data dashboard penuh (gabungan titik akhir LZNK)
 * dengan sandaran tempatan sepantas kilat
 */
export async function loadDashboardData(selectedYear = '2024') {
  const result = {
    ...INITIAL_LZNK_DATA,
    year: selectedYear,
    isLive: false,
    lastSync: new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };

  try {
    const [targetRes, collTypeRes, districtRes, paymentRes, schemeRes] = await Promise.all([
      fetchFromAsmx('getTargetZakat', { tahun: selectedYear }),
      fetchFromAsmx('getZakatCollectionListByZakatType', { tahun: selectedYear, bulan: '0' }),
      fetchFromAsmx('getDaerahCollection', { tahun: selectedYear, distr: '0' }),
      fetchFromAsmx('getZakatCaraByn', { tahun: selectedYear }),
      fetchFromAsmx('getZakatDistributionScheme', { tahun: selectedYear }),
    ]);

    let hadLiveSuccess = false;

    // 1. Sasaran Zakat
    if (targetRes.success && Array.isArray(targetRes.data) && targetRes.data.length > 0) {
      hadLiveSuccess = true;
      let totalTarget = 0;
      targetRes.data.forEach((item) => {
        const amt = parseFloat(item.GetSetamtstr || 0);
        totalTarget += amt;
      });
      result.summary.targetCollection = totalTarget;
    }

    // 2. Kutipan Sebenar Mengikut Jenis
    if (collTypeRes.success && Array.isArray(collTypeRes.data) && collTypeRes.data.length > 0) {
      hadLiveSuccess = true;
      let totalActual = 0;
      const typesList = [];

      collTypeRes.data.forEach((item) => {
        const name = item.GetSetzakat;
        const amt = parseFloat(item.GetSetamtzakat || 0);
        if (name && name !== 'TOTAL KESELURUHAN') {
          typesList.push({
            name,
            actual: amt,
            target: 0,
          });
          totalActual += amt;
        }
      });

      if (typesList.length > 0) {
        result.targets = typesList;
        result.summary.totalCollection = totalActual;
      }
    }

    // 3. Kutipan Mengikut Daerah
    if (districtRes.success && Array.isArray(districtRes.data) && districtRes.data.length > 0) {
      hadLiveSuccess = true;
      const districtsList = [];
      const districtNames = {
        HQ: 'Ibu Pejabat (Alor Setar)',
        KM: 'Kuala Muda / Sungai Petani',
        KL: 'Kulim',
        KP: 'Kubang Pasu / Jitra',
        KS: 'Kota Setar',
        LW: 'Langkawi',
        BL: 'Baling',
        YN: 'Yan',
        PD: 'Padang Terap',
        PS: 'Pokok Sena',
        PT: 'Pendang',
        SK: 'Sik',
        BB: 'Bandar Baharu',
      };

      districtRes.data.forEach((item) => {
        const code = item.GetSetpenerangan;
        const amt = parseFloat(item.GetSetamtstr || 0);
        if (code && code !== 'SASARAN') {
          districtsList.push({
            code,
            name: districtNames[code] || code,
            amount: amt,
          });
        }
      });

      if (districtsList.length > 0) {
        districtsList.sort((a, b) => b.amount - a.amount);
        result.districts = districtsList;
      }
    }

    // 4. Kaedah Bayaran
    if (paymentRes.success && Array.isArray(paymentRes.data) && paymentRes.data.length > 0) {
      hadLiveSuccess = true;
      const payList = [];
      let totalPayers = 0;

      paymentRes.data.forEach((item) => {
        const method = item.GetSetpenerangan;
        const amt = parseFloat(item.GetSetamtzakat || 0);
        const payers = parseInt(item.GetSetqtypayer || 0, 10);
        if (method) {
          payList.push({
            method,
            amount: amt,
            payers,
          });
          totalPayers += payers;
        }
      });

      if (payList.length > 0) {
        result.paymentMethods = payList;
        result.summary.totalPayers = totalPayers;
      }
    }

    // 5. Skim Agihan
    if (schemeRes.success && Array.isArray(schemeRes.data) && schemeRes.data.length > 0) {
      hadLiveSuccess = true;
      const schemeList = [];
      let totalDist = 0;

      schemeRes.data.forEach((item) => {
        const scheme = item.GetSetdistrdetail;
        const amt = parseFloat(item.GetSetamttotal || 0);
        if (scheme) {
          schemeList.push({
            scheme,
            amount: amt,
          });
          totalDist += amt;
        }
      });

      if (schemeList.length > 0) {
        result.distributionSchemes = schemeList;
        result.summary.totalDistribution = totalDist;
      }
    }

    result.isLive = hadLiveSuccess;
    if (result.summary.targetCollection > 0) {
      result.summary.achievementPct = (result.summary.totalCollection / result.summary.targetCollection) * 100;
    }
  } catch (err) {
    console.warn('[LZNK API] Ralat pemprosesan pelayan LZNK:', err);
  }

  return result;
}
