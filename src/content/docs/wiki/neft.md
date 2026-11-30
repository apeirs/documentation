---
title: "NEFT"
slug: "wiki/neft"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details><summary>On this page</summary><ul><li><a href="#where-can-i-find-out-more-about-neft">Where can I find out more about NEFT?</a></li><li><a href="#what-countries-are-available-for-neft">What countries are available for NEFT?</a></li><li><a href="#what-currencies-are-available-for-neft">What currencies are available for NEFT?</a></li><li><a href="#what-is-the-maximum-trading-duration-for-neft">What is the maximum trading duration for NEFT?</a></li><li><a href="#what-is-the-maximum-btc-limit-for-an-neft-trade">What is the maximum BTC limit for an NEFT trade?</a></li><li><a href="#is-neft-a-payment-method-that-can-be-signed">Is NEFT a payment method that can be signed?</a></li><li><a href="#how-do-i-set-up-a-neft-account">How do I set up a NEFT account?</a></li><li><a href="#how-do-i-add-neft-as-a-payment-method-in-bisq">How do I add NEFT as a payment method in Bisq?</a></li><li><a href="#how-do-i-buy-btc-with-my-neft-account">How do I buy BTC with my NEFT account?</a></li><li><a href="#how-do-i-sell-btc-with-my-neft-account">How do I sell BTC with my NEFT account?</a></li><li><a href="#are-there-any-limits-for-me-to-be-aware-of-when-using-my-neft-account">Are there any limits for me to be aware of when using my NEFT account?</a></li><li><a href="#are-there-any-fees-for-me-to-be-aware-of-when-using-my-neft-account">Are there any fees for me to be aware of when using my NEFT account?</a></li><li><a href="#how-does-dispute-resolution-when-trading-with-neft">How does dispute resolution when trading with NEFT?</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

**NEFT** is a payment method added in Bisq v1.7.5.

National Electronic Funds Transfer (NEFT) is an electronic funds transfer system maintained by the Reserve Bank of India. NEFT enables bank customers in India to transfer funds for free between any two NEFT-enabled bank accounts.

<span class="wiki-legacy-anchor" id="Where_can_I_find_out_more_about_NEFT?" aria-hidden="true">
</span>

## Where can I find out more about NEFT? {#where-can-i-find-out-more-about-neft}

Here is a list of NEFT resources:

- [National Electronic Funds Transfer Wiki](https://en.wikipedia.org/wiki/National_Electronic_Funds_Transfer)

<span class="wiki-legacy-anchor" id="What_countries_are_available_for_NEFT?" aria-hidden="true">
</span>

## What countries are available for NEFT? {#what-countries-are-available-for-neft}

NEFT is available users in India.

<span class="wiki-legacy-anchor" id="What_currencies_are_available_for_NEFT?" aria-hidden="true">
</span>

## What currencies are available for NEFT? {#what-currencies-are-available-for-neft}

NEFT supports INR currency.

<span class="wiki-legacy-anchor" id="What_is_the_maximum_trading_duration_for_NEFT?" aria-hidden="true">
</span>

## What is the maximum trading duration for NEFT? {#what-is-the-maximum-trading-duration-for-neft}

Bisq 1 v1.10.11 sets the NEFT trade period to 1 day. This is the client deadline, not a guaranteed bank processing time.

<span class="wiki-legacy-anchor" id="What_is_the_maximum_BTC_limit_for_an_NEFT_trade?" aria-hidden="true">
</span>

## What is the maximum BTC limit for an NEFT trade? {#what-is-the-maximum-btc-limit-for-an-neft-trade}

0\.0050

<span class="wiki-legacy-anchor" id="Is_NEFT_a_payment_method_that_can_be_signed?" aria-hidden="true">
</span>

## Is NEFT a payment method that can be signed? {#is-neft-a-payment-method-that-can-be-signed}

No, NEFT accounts do not require signing.

<span class="wiki-legacy-anchor" id="How_do_I_set_up_a_NEFT_account?" aria-hidden="true">
</span>

## How do I set up a NEFT account? {#how-do-i-set-up-a-neft-account}

Pretty much all bank accounts in India can make NEFT payments.

<span class="wiki-legacy-anchor" id="How_do_I_add_NEFT_as_a_payment_method_in_Bisq?" aria-hidden="true">
</span>

## How do I add NEFT as a payment method in Bisq? {#how-do-i-add-neft-as-a-payment-method-in-bisq}

It is easy to add your NEFT account to Bisq.

1. Go to the top menu in Bisq and select Account.
2. Then select National Currency Accounts.
3. Click add new account
4. Select NEFT
5. Complete the details
6. Choose to use a custom account name this helps makes it easier for you to manage multiple payment methods in Bisq (this will be visible only to you, for example: NEFT - INR - Aam Aadmi)
7. Click save new account

If you have more than one NEFT account you wish to add to Bisq you can create different accounts for each.

<aside class="wiki-admonition" role="note">

**Warning**

Make sure all the details are correct when you add.

Please make sure to include your:

- Account owner full name
- Account number
- IFSC number
- These details should match your bank account that you will use for sending / receiving payments.

Please be aware there is a maximum of Rs. 50,000 that can be sent per transaction. If you are trading over this amount multiple transactions will be needed.

Please note some banks have different limits for their customers.

</aside>

<span class="wiki-legacy-anchor" id="How_do_I_buy_BTC_with_my_NEFT_account?" aria-hidden="true">
</span>

## How do I buy BTC with my NEFT account? {#how-do-i-buy-btc-with-my-neft-account}

You can buy BTC with NEFT on Bisq in 2 waysː

1. Make an offer to buy BTC on the INR market.
2. Take an offer to buy BTC on the INR market.

When the offer is confirmed Bisq will provide you with the BTC Sellers NEFT details for you to complete the payment. You should send payment immediately and confirm you have done so in Bisq by clicking \'payment started\'.

If you have the option to include a payment reference please leave it blank. If your bank requires one, please just use your name that matches your bank account.

Once the BTC Seller receives your payment they will confirm in Bisq and your security deposit and your purchased trade amount will be available in your wallet.

<aside class="wiki-admonition" role="note">

**Warning**

Please send payment only to the account details provided in Bisq.

The maximum trade size is Rs. 50,000 per transaction.

If your trade is over Rs. 50,000 you will have to make multiple transfers.

Please note some banks have different limits for their customers.

</aside>

<span class="wiki-legacy-anchor" id="How_do_I_sell_BTC_with_my_NEFT_account?" aria-hidden="true">
</span>

## How do I sell BTC with my NEFT account? {#how-do-i-sell-btc-with-my-neft-account}

You can sell BTC with NEFT on Bisq in 2 waysː

1. Make an offer to sell BTC on the INR market.
2. Take an offer to sell BTC on the INR market.

When the offer is confirmed Bisq will provide with the BTC Buyer with your XXXXXXX details for you to complete the payment. They should send payment at their first opportunity and confirm they have done so in Bisq by clicking \'payment started\'.

Once you receive payment from the BTC Buyer you should confirm payment has been received in Bisq. One you have done this the BTC Buyer will receive their funds and you will receive your security deposit back.

<aside class="wiki-admonition" role="note">

**Warning**

If you intend to receive over Rs. 50,000 per trade you should expect the buyer to have to make multiple transfers.

Please note some banks have different limits for their customers.

</aside>

<span class="wiki-legacy-anchor" id="Are_there_any_limits_for_me_to_be_aware_of_when_using_my_NEFT_account?" aria-hidden="true">
</span>

## Are there any limits for me to be aware of when using my NEFT account? {#are-there-any-limits-for-me-to-be-aware-of-when-using-my-neft-account}

RBI does not set a maximum for account-based NEFT transfers; a member bank may set its own limits.

The 50,000 INR per-transaction restriction in RBI\'s FAQ concerns cash remittances by people without a bank account, not every NEFT bank transfer.

No minimum limit.

<span class="wiki-legacy-anchor" id="Are_there_any_fees_for_me_to_be_aware_of_when_using_my_NEFT_account?" aria-hidden="true">
</span>

## Are there any fees for me to be aware of when using my NEFT account? {#are-there-any-fees-for-me-to-be-aware-of-when-using-my-neft-account}

It is free to send and receive.

<span class="wiki-legacy-anchor" id="How_does_dispute_resolution_when_trading_with_NEFT?" aria-hidden="true">
</span>

## How does dispute resolution when trading with NEFT? {#how-does-dispute-resolution-when-trading-with-neft}

If a dispute occurs the mediator may ask the buyer to send them information showing that they made the payment of the correct amount to the BTC Seller within the correct time frame.

The mediator may ask the seller to send them information to prove their account details are correct, or in the case of the BTC Buyer making a payment late, or of the wrong amount.

For more information see <span class="wiki-link-gap">dispute resolution <small>[unrecovered article: dispute resolution]</small></span>.

</div>
