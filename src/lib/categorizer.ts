import type { ParsedTransaction } from './smsParser';

export const CATEGORIES = ['Dining & Delivery', 'Groceries', 'Shopping', 'Travel', 'Entertainment', 'Bills', 'Health', 'Personal Care', 'Other'];

// Checked from top to bottom. `\b` guards short words that also hide inside people's names ("Nicolas" has "ola", "Martin" has "mart").
// Banks cut names at about 12 letters, so several patterns accept a shortened ending ("SREE SUPER M", "SAI MEDIC").
const RULES: [string, RegExp][] = [
  ['Health', /PHARMA|HOSPITAL|APOLLO|MEDPLUS|NETMEDS|PHARMEASY|1MG|\bMEDIC|\bDOCTOR|\bDR\b|HEALTH|CLINIC|DIAGNOS|\bDENTAL|\bOPTIC|\bLABS?\b|PATHLAB|\bGYM\b|FITNESS|CULT\.?FIT/],
  ['Groceries', /INSTAMART|BLINKIT|ZEPTO|BIG ?BASKET|GROCER|D ?MART\b|FRESH|RELIANCE SMART|MORE SUPER|SPENCER|NATURES BASKET|KIRANA|\bPROVISION|SUPER ?MARK|\bSUPER ?(M|MA|MAR|MART)\b|HYPERMA|RATNADEEP|VEGETABL|\bVEGGIES?\b|\bFRUITS?\b|\bMILK|\bDAIRY|COUNTRY DELIGHT|LICIOUS|\bGENERAL ST/],
  ['Dining & Delivery', /SWIGGY|ZOMATO|DOMINO|PIZZA|MCDONALD|\bKFC\b|BIRYANI|BIRIYANI|RESTAU|\bEATS?\b|EATERY|BURGER|CAFE|KITCHEN|DHABA|FOOD|BEVERAGE|COFFEE|STARBUCKS|\bTEAS?\b|\bCHAI\b|SUBWAY|WENDYS|JUICE|BAKER|\bSWEETS?\b|TIFFIN|\bMESS\b|\bHOTEL|\bBHAVAN\b|ICE ?CREAM|CHICKEN|\bSNACKS?\b|CATERER|CANTEEN/],
  ['Personal Care', /SALON|SALOON|\bSPA\b|BARBER|\bHAIR|BEAUTY|\bNAILS?\b|GROOMING|PARLOU?R/],
  ['Entertainment', /NETFLIX|SPOTIFY|HOTSTAR|PRIME|YOUTUBE|\bSONY|BOOKMYSHOW|\bPVR\b|\bINOX\b|CINEMA|THEAT(RE|ER)|GAMING|\bGAMES?\b/],
  ['Travel', /\bUBER|RAPIDO|\bOLA\b|IRCTC|METRO\b|FUEL|PETROL|INDIAN ?OIL|\bHPCL\b|\bBPCL\b|\bIOCL?\b|FILLING ST|FLIGHT|\bINDIGO\b|MAKEMYTRIP|REDBUS|\bTAXI|\bCABS?\b|\bTRAINS?\b|AIRLINE|RAILWAY|\b[A-Z]{0,4}RTC\b|\bBUS\b|PARKING|FASTAG|\bTOLL\b/],
  ['Shopping', /AMAZON|FLIPKART|NYKAA|MEESHO|MYNTRA|\bAJIO|JIO ?MART|RELIANCE|MART\b|\bSTORES?\b|\bSHOP|BAZAAR|LIFESTYLE|PANTALOON|WESTSIDE|DECATHLON|\bCROMA\b|TEXTILE|GARMENT|FASHION|FOOTWEAR|ELECTRONICS|STATIONER|\bBOOKS?\b/],
  ['Bills', /AIRTEL|\bJIO\b|VODAFONE|\bIDEA\b|\bBSNL\b|ELECTRI|\bWATER\b|BROADBAND|\bGAS\b|\bDTH\b|TATA POWER|\bADANI\b|RECHARGE|INSURANCE|\bLIC\b|\bRENT\b/],
];

export function categorizeMerchant(merchant: string): string {
  const m = (merchant || '').toUpperCase();
  const hit = RULES.find(([, pattern]) => pattern.test(m));
  return hit ? hit[0] : 'Other';
}

export const isNamed = (merchant?: string) => !!merchant && !/^unknown/i.test(merchant.trim());

/** What the person chose always wins: for this one payment, then for this payee. Only then does Q guess. */
export function categoryFor(t: { id?: string; merchant: string }, byMerchant: Record<string, string> = {}, byTxn: Record<string, string> = {}): string {
  const picked = (t.id && byTxn[t.id]) || (isNamed(t.merchant) ? byMerchant[t.merchant] : undefined) || categorizeMerchant(t.merchant);
  return picked === 'Food' ? 'Dining & Delivery' : picked;   // older versions saved food as "Food"
}

export interface Payee { merchant: string; total: number; count: number }
/** Payees Q could not place and nobody has sorted yet, biggest first. Picking "Other" counts as sorted. */
export function unsortedPayees(transactions: ParsedTransaction[], byMerchant: Record<string, string>): Payee[] {
  const found: Record<string, Payee> = {};
  transactions.forEach(t => {
    if (t.type !== 'debit' || (t.category && t.category !== 'Other') || !isNamed(t.merchant) || byMerchant[t.merchant]) { return; }
    const p = found[t.merchant] || (found[t.merchant] = { merchant: t.merchant, total: 0, count: 0 });
    p.total += t.amount; p.count += 1;
  });
  return Object.values(found).sort((a, b) => b.total - a.total);
}
