---
title: "Trading costs"
slug: "wiki/trading-costs"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#trading-fees">Trading fees</a></li><li><a href="#mining-fees">Mining fees</a></li><li><a href="#premiums">Premiums</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

Traders incur **trading costs** to do trades using the Bisq trading protocol.

<span class="wiki-legacy-anchor" id="Trading_fees" aria-hidden="true">
</span>

## Trading fees {#trading-fees}

[Trading fees](../trading-fees/) are paid to the Bisq DAO to fund development of the Bisq software.

These fees are payable in BTC or BSQ, with BSQ fees targeted at offering a discount of {{BsqFeeDiscount}} over BTC fees.

<span class="wiki-legacy-anchor" id="Mining_fees" aria-hidden="true">
</span>

## Mining fees {#mining-fees}

Bitcoin [mining fees](../mining-fees/) must be paid to do on-chain bitcoin transactions, and each Bisq trade currently requires 4 on-chain transactions: maker fee tx, taker fee tx, deposit tx, and payout tx.

Offer makers only pay for the first one (maker fee tx) while offer takers pay for the other three (taker fee tx, deposit tx, and payout tx).

<span class="wiki-legacy-anchor" id="Premiums" aria-hidden="true">
</span>

## Premiums {#premiums}

Another potential \"cost\" is the difference between [spot price](../bisq-price-indices/) offer price (also known as spread). Spread is set by offer-makers and tends to go down as liquidity improves.

</div>
