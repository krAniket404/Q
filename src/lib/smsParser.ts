import { looksLikeNonTransaction, looksLikeOtp } from './smsFilter';

export interface ParsedTransaction {
  id?: string;
  amount: number;
  date: Date;
  bank: string;
  raw: string;
  type: 'debit' | 'credit';
  merchant: string;
  category?: string;
}

export function parseBankSMS(smsBody: string, smsDate: number = Date.now()): ParsedTransaction | null {
  if (!smsBody) { return null; }
  let amount = 0;
  let bank = 'Unknown Bank';
  let type: 'debit' | 'credit' | null = null;
  let merchant = '';

  const upperBody = smsBody.toUpperCase();
  // Never read one-time passwords, failed payments, reminders or requests as transactions.
  if (looksLikeOtp(smsBody) || looksLikeNonTransaction(smsBody)) { return null; }
  const has = (kw: string) => new RegExp('(?:^|[^A-Z0-9])' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+') + '(?![A-Z0-9])').test(upperBody);

  // 1. SPAM FILTER: Reject promotional messages, wallet credits, and mandate warnings
  const spamKeywords = [
    'OFFER', 'CASHBACK', 'WIN', 'COUPON', 'DISCOUNT', 'DEAL', 'APPLY', 'PROMO',
    'CLICK HERE', 'SHOP NOW', 'SUBSCRIBE', 'DATA PACK', 'TOLL FREE',
    'WALLET', 'CASH CREDITED', 'REWARD', 'POINTS CREDITED', 'GIFT CARD', 'STORE CREDIT',
    'JIO', 'PREPAID', 'POSTPAID', 'RECHARGE',
    'WILL BE DEBITED', 'MANDATE', 'AUTOPAY', 'AUTO PAY', 'SIP', 'EXECUTED ON'
  ];
  if (spamKeywords.some(has)) return null;

  // 2. Determine Transaction Type
  // DEBIT PRIORITY: If a message contains both, it's usually a "debited for... merchant credited" format.
  const debitKeywords = ['DEBITED', 'SPENT', 'PAID', 'PURCHASE', 'WITHDRAWN', 'SENT', 'DEDUCTED', 'DR'];
  const creditKeywords = ['CREDITED', 'RECEIVED', 'REFUND', 'REFUNDED', 'ADDED', 'DEPOSITED', 'REVERSAL', 'CR'];

  if (debitKeywords.some(has)) {
    type = 'debit';
  } else if (creditKeywords.some(has)) {
    type = 'credit';
  } else {
    return null;
  }

  // 3. PRE-CLEAN: Remove the "Balance" part of the SMS so we don't accidentally grab the balance amount!
  const cleanBody = smsBody.split(/Avl Bal|Bal INR|Avl bal|Balance INR|Bal Rs|Account Balance/i)[0];

  // 4. Extract Amount
  const amountRegex = /(?:Rs\.?|INR|₹|credited with Rs|DR\.?|CR\.?|AMT)\s?([\d,]+\.?\d*)/i;
  // Some banks write "debited by 120.0" with no currency sign.
  const match = cleanBody.match(amountRegex) || cleanBody.match(/\b(?:debited|credited|spent|paid|sent|withdrawn|received)\s+(?:by|with|for|of)?\s*([\d,]+(?:\.\d+)?)/i);
  if (match && match[1]) {
    amount = parseFloat(match[1].replace(/,/g, ''));
    if (amount <= 0) return null;
  } else {
    return null;
  }

  // 5. Extract Merchant / Person Name
  if (type === 'credit') {
    const fromRegex = /(?:from|by|via|received from)\s+([A-Za-z0-9\s&'\.]+?)(?=\s(?:on|ref|via|for|avbl|towards|upi|a\/c|account|using|from|by|balance|info|your|rrn)\b|[0-9]|\.\s*(?:RRN|Avl|Not)|;|:|$)/i;
    const fromMatch = cleanBody.match(fromRegex);
    if (fromMatch && fromMatch[1]) {
      merchant = fromMatch[1].trim().toUpperCase();
    }
  } else {
    const vpaRegex = /(?:to|at|via)\s+([A-Za-z0-9\s&'-]+)@[a-z]+/i;
    const vpaMatch = cleanBody.match(vpaRegex);
    if (vpaMatch && vpaMatch[1]) {
      let vpaName = vpaMatch[1].trim().toUpperCase();
      merchant = /^\d+$/.test(vpaName) ? 'VPA Transfer' : vpaName;
    } else {
      const toRegex = /(?:to|at|via|towards)\s+([A-Za-z\s&'\.0-9]+?)(?=\s(?:on|ref|via|for|avbl|towards|upi|a\/c|account|using|from|by|balance|info|your|rrn|pause)\b|[0-9]|\.\s*(?:RRN|Avl|Not)|;|:|$)/i;
      const toMatch = cleanBody.match(toRegex);
      if (toMatch && toMatch[1]) {
        merchant = toMatch[1].trim().toUpperCase();
      }

      // ICICI Special: "...debited...; MERCHANT credited"
      if (!merchant || merchant === 'Unknown' || merchant.length < 2) {
        const iciciDebitMatch = cleanBody.match(/;\s+([A-Za-z\s&']+?)\s+CREDITED/i);
        if (iciciDebitMatch) merchant = iciciDebitMatch[1].trim().toUpperCase();
      }
    }
  }

  // Clean up trailing periods, semicolons, and common garbage words
  merchant = merchant.replace(/\b(ON|REF|AVBL|VIA|UPI|YBL|OKAXIS|OKHDFCBANK|VPA|A\/C|ACCT|ACCOUNT|BAL|RRN|WWW|COM|NOT YOU|SMS BLOCK|INFO|YOUR|NOTIF|TXN|TRF|TRANSFER)\b/g, '').trim();
  merchant = merchant.replace(/[;:\.]+$/, '').trim();

  // Advanced Merchant Normalization & Title Case Formatting
  merchant = normalizeMerchantName(merchant);

  const toTitleCase = (str: string) => {
    return str.toLowerCase().split(' ').map(word => {
      if (word.length === 0) return '';
      return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
  };

  if (merchant !== 'Unknown') {
    merchant = toTitleCase(merchant);
  }

  // PSU Bank Special Handling (Canara, SBI, PNB often have specific strings)
  if (merchant.toUpperCase().includes('VPA')) {
      const vpaMatch = cleanBody.match(/VPA\s+([A-Za-z0-9\s]+?)(?=\s|;|\.|$)/i);
      if (vpaMatch) merchant = toTitleCase(vpaMatch[1].trim());
  }

  // AMEX Special Handling
  if (upperBody.includes('AMEX') || upperBody.includes('AMERICAN EXPRESS')) {
      const amexMerchantMatch = cleanBody.match(/AT\s+([A-Za-z0-9\s&'-]+?)(?=\sON\s|\sAT\s|\sUSING\s|\sWITH\s|\.|$)/i);
      if (amexMerchantMatch) merchant = toTitleCase(amexMerchantMatch[1].trim());
      bank = 'AMEX';
  }

  if (merchant.length < 2) merchant = 'Unknown';

  // 6. Identify Bank
  const bankPatterns = [
    { name: 'HDFC', pattern: /HDFC/i },
    { name: 'SBI', pattern: /SBI/i },
    { name: 'ICICI', pattern: /ICICI/i },
    { name: 'AXIS', pattern: /AXIS/i },
    { name: 'KOTAK', pattern: /KOTAK/i },
    { name: 'AMEX', pattern: /AMEX|AMERICAN EXPRESS/i },
    { name: 'PNB', pattern: /PNB|PUNJAB NATIONAL/i },
    { name: 'BOB', pattern: /BOB|BARODA/i },
    { name: 'Canara Bank', pattern: /CANARA/i },
    { name: 'Indian Bank', pattern: /INDIAN BANK/i },
    { name: 'Union Bank', pattern: /UNION BANK/i },
    { name: 'Yes Bank', pattern: /YES BANK/i },
    { name: 'IndusInd', pattern: /INDUSIND/i },
    { name: 'IDFC', pattern: /IDFC/i },
    { name: 'Standard Chartered', pattern: /SCB|STANDARD CHARTERED/i }
  ];

  for (const { name, pattern } of bankPatterns) {
    if (pattern.test(upperBody)) {
      bank = name;
      break;
    }
  }

  const date = new Date(smsDate);
  return { amount, date, bank, raw: smsBody, type, merchant };
}

/**
 * Normalizes merchant names by removing legal suffixes, cleaning VPA junk,
 * and mapping common variations to a standard name.
 */
function normalizeMerchantName(name: string): string {
  if (!name || name === 'Unknown') return name;

  let n = name.toUpperCase();

  // 1. Remove legal suffixes and common garbage
  n = n.replace(/\b(PVT|LTD|PRIVATE|LIMITED|CORP|INC|LLP|INDIA|RETAIL|SERVICES|PAYMENTS|DIGITAL|ONLINE|SOLUTIONS|MERCANTILE)\b/g, '');

  // 2. Clean VPA/UPI junk (already partially done, but let's be thorough)
  n = n.replace(/\b(YBL|OKAXIS|OKHDFCBANK|OKICICI|UPI|VPA|TXN|TRF|TRANSFER)\b/g, '');

  // 3. Remove non-alphanumeric at start/end
  n = n.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '');

  // 4. Map variations to standard names
  const mapping: { [key: string]: string } = {
    'SWIGGY': 'SWIGGY',
    'ZOMATO': 'ZOMATO',
    'AMAZON': 'AMAZON',
    'FLIPKART': 'FLIPKART',
    'BLINKIT': 'BLINKIT',
    'INSTAMART': 'SWIGGY INSTAMART',
    'ZEPTO': 'ZEPTO',
    'UBER': 'UBER',
    'OLA': 'OLA',
    'RAPIDO': 'RAPIDO',
    'BIGBASKET': 'BIGBASKET',
    'NETFLIX': 'NETFLIX',
    'SPOTIFY': 'SPOTIFY',
    'RELIANCE': 'RELIANCE',
    'JIO': 'JIO',
    'AIRTEL': 'AIRTEL',
    'STARBUCKS': 'STARBUCKS'
  };

  for (const [key, val] of Object.entries(mapping)) {
    if (n.includes(key)) return val;
  }

  // 5. Final cleanup: collapse spaces
  return n.replace(/\s+/g, ' ').trim();
}
