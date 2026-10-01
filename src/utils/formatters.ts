import { useAuthStore } from '../store/useAuthStore';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/**
 * Formats dimension labels intelligently (converting month numbers 1-12 to Jan-Dec, etc.)
 */
export const formatDimensionLabel = (val: any, colName: string = ''): string => {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  const lowerCol = colName.toLowerCase();

  // If column is named month or mon
  if (lowerCol === 'month' || lowerCol === 'mon' || lowerCol.includes('month')) {
    const num = Number(val);
    if (!isNaN(num) && num >= 1 && num <= 12) {
      return MONTH_NAMES[num - 1];
    }
  }

  // If value is in format YYYY-MM or YYYY-MM-DD
  if (typeof val === 'string' && /^\d{4}-\d{2}/.test(str)) {
    const parts = str.split('-');
    const m = parseInt(parts[1], 10);
    if (m >= 1 && m <= 12) {
      return `${MONTH_NAMES[m - 1]} ${parts[0]}`;
    }
  }

  return str;
};

export const formatCurrency = (value: number, currency: string = 'INR') => {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `₹${value.toFixed(2)}`;
  }
};

/**
 * Formats numbers in Indian Numbering System (K, L, Cr, Arab) with compact display.
 * 200,000 -> 2L
 * 2,50,000 -> 2.5L
 * 10,000,000 -> 1 Cr
 * 15,000,000 -> 1.5 Cr
 * 50,000 -> 50K
 */
export const formatNumberIndian = (num: number, isCurrency: boolean = false, currency: string = 'INR'): string => {
  if (isNaN(num) || num === null || num === undefined) return '0';
  
  // Preserve calendar years like 2020, 2023, 2024, 2025
  if (Number.isInteger(num) && num >= 1950 && num <= 2100 && !isCurrency) {
    return String(num);
  }

  const absNum = Math.abs(num);
  let formatted = '';
  let suffix = '';

  if (absNum >= 1000000000) { // Arab
    formatted = (absNum / 1000000000).toFixed(2);
    suffix = ' Arab';
  } else if (absNum >= 10000000) { // Crore
    formatted = (absNum / 10000000).toFixed(2);
    suffix = ' Cr';
  } else if (absNum >= 100000) { // Lakh (200000 -> 2L)
    formatted = (absNum / 100000).toFixed(2);
    suffix = 'L';
  } else if (absNum >= 1000) { // Thousand
    formatted = (absNum / 1000).toFixed(2);
    suffix = 'K';
  } else {
    formatted = absNum % 1 === 0 ? String(absNum) : absNum.toFixed(2);
  }

  // Strip trailing .00 or .0
  if (formatted.endsWith('.00')) {
    formatted = formatted.slice(0, -3);
  } else if (formatted.endsWith('.0')) {
    formatted = formatted.slice(0, -2);
  }

  const result = `${num < 0 ? '-' : ''}${formatted}${suffix}`;
  
  if (isCurrency) {
    const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency;
    return `${symbol} ${result}`;
  }
  
  return result;
};

export const formatNumberInternational = (num: number, isCurrency: boolean = false, currency: string = 'USD'): string => {
  if (isNaN(num) || num === null || num === undefined) return '0';
  
  if (Number.isInteger(num) && num >= 1950 && num <= 2100 && !isCurrency) {
    return String(num);
  }

  const absNum = Math.abs(num);
  let formatted = '';
  let suffix = '';

  if (absNum >= 1000000000000) { // Trillion
    formatted = (absNum / 1000000000000).toFixed(2);
    suffix = 'T';
  } else if (absNum >= 1000000000) { // Billion
    formatted = (absNum / 1000000000).toFixed(2);
    suffix = 'B';
  } else if (absNum >= 1000000) { // Million
    formatted = (absNum / 1000000).toFixed(2);
    suffix = 'M';
  } else if (absNum >= 1000) { // Thousand
    formatted = (absNum / 1000).toFixed(2);
    suffix = 'K';
  } else {
    formatted = absNum % 1 === 0 ? String(absNum) : absNum.toFixed(2);
  }

  if (formatted.endsWith('.00')) {
    formatted = formatted.slice(0, -3);
  } else if (formatted.endsWith('.0')) {
    formatted = formatted.slice(0, -2);
  }

  const result = `${num < 0 ? '-' : ''}${formatted}${suffix}`;

  if (isCurrency) {
    const symbol = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency;
    return `${symbol} ${result}`;
  }

  return result;
};

/**
 * Global dynamic formatter: defaults to Indian (2L, 10L, 1.5 Cr, 50K) for space-saving readability.
 */
export const formatMetric = (num: number, isCurrency: boolean = false): string => {
  const user = useAuthStore.getState().user;
  const numberFormat = user?.numberFormat || 'indian';
  const currency = user?.currency || 'INR';

  if (numberFormat === 'international') {
    return formatNumberInternational(num, isCurrency, currency);
  } else {
    return formatNumberIndian(num, isCurrency, currency);
  }
};
