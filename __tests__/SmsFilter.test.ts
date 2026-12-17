import { parseBankSMS } from '../src/lib/smsParser';
import { isBankSender, isTransactionSms, looksLikeOtp } from '../src/lib/smsFilter';

const T = 1765300000000;
describe('which senders are read', () => {
  test.each(['AX-HDFCBK-S', 'VM-SBIUPI', 'JD-ICICIB-T', 'HDFCBK', 'AD-KOTAKB', 'BP-AXISBK-S'])('bank sender %s', a => expect(isBankSender(a)).toBe(true));
  test.each(['+919876543210', '9876543210', '98765 43210', '+91 98765-43210', '', null, undefined, 'Mom', 'ab'])('not a bank: %s', a => expect(isBankSender(a as any)).toBe(false));
});

describe('what is rejected before parsing', () => {
  test.each([
    '123456 is your OTP for txn of Rs 500.00 at AMAZON. Do not share it with anyone.',
    'OTP for payment of Rs.1,200 to SWIGGY is 482913. Valid 10 min.',
    'Your UPI txn of Rs 100.00 to ZOMATO failed. Amount will be refunded if debited.',
    'Payment of Rs 4,500 declined due to insufficient balance.',
    'Your credit card statement: Total amount due Rs 12,300 by 15 Dec. Pay now.',
    'Rs 250 payment request from RAHUL. Approve in your UPI app.',
    'Get flat Rs 500 cashback on your next order! Use code SAVE500. Offer ends soon.',
    'Hi, your Jio prepaid recharge of Rs 299 is due. Recharge now.',
  ])('%s', body => { expect(parseBankSMS(body, T)).toBeNull(); expect(isTransactionSms('AX-HDFCBK-S', body)).toBe(false); });
  test('a transaction alert that mentions OTP only in its footer is still a transaction', () => {
    const b = 'Rs.250.00 debited from A/c XX1234 on 10-12-26 to SWIGGY. Never share OTP, PIN or CVV with anyone.';
    expect(looksLikeOtp(b)).toBe(false); expect(parseBankSMS(b, T)).toMatchObject({ amount: 250, type: 'debit' });
  });
  test('words that merely contain a keyword do not trigger it', () => {
    expect(parseBankSMS('Rs 500 consent form fee presented', T)).toBeNull();                       // "sent" inside other words
    expect(parseBankSMS('Rs.99 debited A/c XX1 to TWINKLE STORE', T)).toMatchObject({ type: 'debit' });   // "WIN" inside "TWINKLE"
  });
  test('a personal number is never read, even with a bank-like body', () => { expect(isTransactionSms('+919876543210', 'Rs 500 debited from A/c XX1')).toBe(false); });
});

describe('real-looking bank messages are read correctly', () => {
  const cases: [string, string, number, 'debit' | 'credit'][] = [
    ['HDFC UPI', 'Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY On 10/12/26 Ref 123456789 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808', 250, 'debit'],
    ['SBI no rupee sign', 'Dear UPI user A/C X1234 debited by 120.0 on date 10Dec26 trf to ZOMATO Refno 123456789. If not u? call 1800111109 for dispute. -SBI', 120, 'debit'],
    ['ICICI', 'ICICI Bank Acct XX123 debited for Rs 450.00 on 10-Dec-26; SWIGGY credited. UPI:123456789. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.', 450, 'debit'],
    ['Axis', 'INR 500.00 debited A/c no. XX1234 10-12-26 12:00:00 UPI/P2M/123456/ZOMATO SMS BLOCK UPI to 18001035577 -Axis Bank', 500, 'debit'],
    ['Kotak', 'Sent Rs.100.00 from Kotak Bank AC X1234 to blinkit@okhdfcbank on 10-12-26.UPI Ref 123456789.', 100, 'debit'],
    ['credit', 'Rs 5000.00 credited to A/c XX1234 on 10-12-26 by A/c linked to mobile 98XXXXXX10 (IMPS Ref no 123456789).', 5000, 'credit'],
    ['balance after the amount is not the amount', 'Rs.75.50 spent on HDFC Bank Card x1234 at UBER on 10-12-26. Avl Bal Rs 9,999.00', 75.5, 'debit'],
  ];
  test.each(cases)('%s', (_n, body, amount, type) => {
    const t = parseBankSMS(body, T);
    expect(t).not.toBeNull(); expect(t!.amount).toBe(amount); expect(t!.type).toBe(type);
    expect(isTransactionSms('AX-HDFCBK-S', body)).toBe(true);
  });
  test('merchants come out readable', () => {
    expect(parseBankSMS(cases[0][1], T)!.merchant).toBe('Swiggy');
    expect(parseBankSMS(cases[6][1], T)!.merchant).toBe('Uber');
  });
  test('date defaults to now when none is given (live notifications)', () => {
    expect(parseBankSMS('Rs.10 debited from A/c XX1 to SWIGGY')!.date.getTime()).toBeGreaterThan(Date.now() - 5000);
  });
});
