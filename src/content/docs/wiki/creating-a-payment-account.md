---
title: "Creating a payment account"
slug: "wiki/creating-a-payment-account"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#creating-a-national-currency-account">Creating a national currency account</a></li><li><a href="#notes">Notes</a></li><li><a href="#creating-an-altcoin-account">Creating an altcoin account</a></li><li><a href="#special-requirements">Special requirements</a></li><li><a href="#instant-accounts">Instant accounts</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

**Payment accounts** indicate the method by which Bisq trades are to be settled. You must create a national currency account to trade bitcoin for national currencies or an altcoin account to trade altcoins for bitcoin.

<span class="wiki-legacy-anchor" id="Creating_a_national_currency_account" aria-hidden="true">
</span>

## Creating a national currency account {#creating-a-national-currency-account}

Before creating a national currency account, notice that we cannot take any offers. The buttons to take offers are disabled, and if we try to click any of them, Bisq will tell us we need to create a payment account first.

<figure class="wiki-source-image" id="source-image-1"><a href="../../media/wiki/ac4951d4e10bd9ad03dd284a8b475e00018ff41ed51bea312de8989925d765b7.png"><img alt="BuyBitcoinscreen.png" decoding="async" height="559" loading="lazy" src="../../media/wiki/ac4951d4e10bd9ad03dd284a8b475e00018ff41ed51bea312de8989925d765b7.png" width="942"></a><figcaption>BuyBitcoinscreen.png<br><small>Historical full-size recovered source. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

\
You can create a new national currency account in <code class="wiki-source-code" id="source-code-1">Account</code> > <code class="wiki-source-code" id="source-code-2">National Currency Accounts</code>. Pick the payment account type from the drop-down and fill out the form. For more details on the various payment methods Bisq offers, see [Payment methods](../payment-methods/).

Bisq will ask you for information required to set up the account in Bisq. **Recall that all the information you put in here is stored locally**, and only sent to your trading peer upon confirmation of the trade\'s deposit transaction. This is a stark contrast to typical exchange KYC, where personal information is stored in a central database honeypot indefinitely for various forms of harassment and surveillance.

<aside class="wiki-admonition" role="note">

**Warning**

Make sure all information you put in your payment account is correct, such that it matches what the other trader will see on their bank statement. **Do NOT use fake names or initials.** Doing so is a violation of [trading rules](../trading-rules/#do-not-confirm-payments-with-mismatching-details).

Also: once you’ve created an account, you cannot edit its details (if you need to make a change, you’ll have to delete and add the account again). So make sure everything is correct the first time!

</aside>

<figure class="wiki-source-image" id="source-image-2"><a href="../../media/wiki/e9337d10a4354a502d789e2310f0c3e78dc24c5c83adbf078f5b186070ecf489.png"><img alt="Accountsetup.png" decoding="async" height="562" loading="lazy" src="../../media/wiki/e9337d10a4354a502d789e2310f0c3e78dc24c5c83adbf078f5b186070ecf489.png" width="944"></a><figcaption>Accountsetup.png<br><small>Historical full-size recovered source. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

\
You don’t need to edit the Salt field. Account name is a label you can set to make it easier to distinguish between other payment accounts you set up; only you will ever see, so there’s no right or wrong value for it.

Once you\'re done, click <code class="wiki-source-code" id="source-code-3">Save New Account</code>. Go back to the <code class="wiki-source-code" id="source-code-4">Buy BTC</code> screen and you\'ll see that offers requiring the payment method you just configured will now be enabled:

<figure class="wiki-source-image" id="source-image-3"><a href="../../media/wiki/b438c0e73f171e2e1c5cfe2bdb92e4c166f8b1dd0bdd67c718662d3a64a75510.png"><img alt="BuyBTC-accountenabled.png" decoding="async" height="558" loading="lazy" src="../../media/wiki/b438c0e73f171e2e1c5cfe2bdb92e4c166f8b1dd0bdd67c718662d3a64a75510.png" width="940"></a><figcaption>BuyBTC-accountenabled.png<br><small>Historical full-size recovered source. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>&#10;<p><br>&#10;</p>

<span class="wiki-legacy-anchor" id="Notes" aria-hidden="true">
</span>

### Notes {#notes}

If there are no offers in the payment method you prefer, don\'t hesitate to make your own offer. New Bisq peers come online all the time, and it only takes 2 to trade. Also, offer makers pay a lot less in fees!

<span class="wiki-legacy-anchor" id="Creating_an_altcoin_account" aria-hidden="true">
</span>

## Creating an altcoin account {#creating-an-altcoin-account}

Creating an altcoin account is largely the same as creating a national currency account, but even simpler.

Navigate to the <code class="wiki-source-code" id="source-code-5">Account</code> > <code class="wiki-source-code" id="source-code-6">Altcoin Accounts</code>, click <code class="wiki-source-code" id="source-code-7">Add New Account</code>, pick the altcoin you\'d like to trade in the drop-down, and fill out the form.

<span class="wiki-legacy-anchor" id="Special_requirements" aria-hidden="true">
</span>

### Special requirements {#special-requirements}

Some altcoins have specific requirements. Monero, for example, requires that sellers be able to provide a transaction key in case of a dispute, which is not available in all XMR wallets. L-BTC buyers must use a wallet that shows the blinding key. **Make sure to read any pop-ups carefully to make sure your trades go as smoothly as possible.**

<span class="wiki-legacy-anchor" id="Instant_accounts" aria-hidden="true">
</span>

### Instant accounts {#instant-accounts}

By default, all altcoins trades on Bisq have trade periods of 1 day, but you can set up an Altcoins Instant account on Bisq for 1-hour trade periods. Just check the box in the payment account creation process.

<figure class="wiki-source-image" id="source-image-4"><a href="../../media/wiki/3a6e08a4c4719b4e26b41ee020ef0ba76fa5eb5c0bd0cc953c53bd046ce74136.png"><img alt="Check this box to set up an Altcoins Instant account." decoding="async" height="710" loading="lazy" src="../../media/wiki/3a6e08a4c4719b4e26b41ee020ef0ba76fa5eb5c0bd0cc953c53bd046ce74136.png" width="1200"></a><figcaption>Check this box to set up an Altcoins Instant account.<br><small>Full-size historical file recovered from the 14 October 2026 archive. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

</div>
