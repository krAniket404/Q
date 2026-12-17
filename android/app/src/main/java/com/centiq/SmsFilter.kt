package com.centiq

/**
 * Decides which text messages Q may look at, on the phone, before anything reaches the app.
 * Mirrors src/lib/smsFilter.ts: keep the two in step.
 */
object SmsFilter {
    private val I = RegexOption.IGNORE_CASE
    private val phoneLike = Regex("^\\+?[\\d\\s()-]{6,}$")
    private val dltSender = Regex("^[A-Za-z0-9]{2}-[A-Za-z0-9&]{3,10}(-[A-Za-z0-9])?$")
    private val plainSender = Regex("^[A-Za-z][A-Za-z0-9&]{4,10}$")
    private val otpA = Regex("(otp|one[- ]?time (password|pin)|verification code|passcode)[^.]{0,40}\\b\\d{4,8}\\b", I)
    private val otpB = Regex("\\b\\d{4,8}\\b[^.]{0,30}\\b(is|as) (your|the) (otp|one[- ]?time|verification|passcode)", I)
    private val otpC = Regex("^\\s*(otp|your otp)\\b", I)
    private val notTxnA = Regex("\\b(declined|failed|unsuccessful|not processed|insufficient (funds|balance)|could not be processed)\\b", I)
    private val notTxnB = Regex("\\b(minimum amount due|total amount due|payment (is )?due|overdue|statement|kindly pay|please pay|bill (generated|of))\\b", I)
    private val notTxnC = Regex("\\b(requested|requesting) (money|payment|rs|inr)\\b|\\bcollect request\\b|\\bpayment request\\b", I)
    private val amountA = Regex("(?:rs\\.?|inr|₹)\\s?[\\d,]+(?:\\.\\d+)?", I)
    private val amountB = Regex("\\b(?:debited|credited|spent|paid|sent|withdrawn|received)\\s+(?:by|with|for|of)?\\s*[\\d,]+(?:\\.\\d+)?", I)
    private val movement = Regex("\\b(debited|credited|spent|paid|sent|withdrawn|received|purchase|deducted|refund(ed)?|deposited|reversal|dr|cr)\\b", I)
    private val debitWord = Regex("\\b(debited|spent|paid|sent|withdrawn|deducted|purchase|dr)\\b", I)
    private val creditWord = Regex("\\b(credited|received|refund(ed)?|deposited|reversal|cr)\\b", I)

    fun isBankSender(address: String?): Boolean {
        val a = (address ?: "").trim()
        if (a.isEmpty()) return false
        if (phoneLike.matches(a)) return false
        if (dltSender.matches(a)) return true
        return plainSender.matches(a)
    }

    fun isTransactionSms(address: String?, body: String?): Boolean {
        val b = body ?: ""
        if (b.isEmpty() || !isBankSender(address)) return false
        if (otpA.containsMatchIn(b) || otpB.containsMatchIn(b) || otpC.containsMatchIn(b)) return false
        if (notTxnA.containsMatchIn(b) || notTxnB.containsMatchIn(b) || notTxnC.containsMatchIn(b)) return false
        return (amountA.containsMatchIn(b) || amountB.containsMatchIn(b)) && movement.containsMatchIn(b)
    }

    /** Money going out and not coming in: the only case where Q asks "was it worth it?". */
    fun isDebit(body: String): Boolean = debitWord.containsMatchIn(body) && !creditWord.containsMatchIn(body)
}
