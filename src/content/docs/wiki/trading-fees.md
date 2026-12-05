---
title: "Trading fees"
slug: "wiki/trading-fees"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#getting-a-discount">Getting a discount</a></li><li><a href="#current-rates">Current rates</a></li><li><a href="#selecting-how-to-pay">Selecting how to pay</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

**Trading fees** are paid to fund the <a href="../decentralized-autonomous-organization/"> Bisq DAO</a> when making or taking an offer. Fees can be paid in BSQ or BTC.

<span class="wiki-legacy-anchor" id="Getting_a_discount" aria-hidden="true">
</span>

## Getting a discount {#getting-a-discount}

Bisq encourages traders to use [BSQ](../bsq/) by offering a discount of approximately {{BsqFeeDiscount}}. This discount fluctuates as the BSQ/BTC rate fluctuates. To maintain the {{BsqFeeDiscount}} discount target, trading fees are <a href="../updating-bsq-trading-fees/"> updated</a> every cycle as necessary.

<aside class="wiki-admonition" role="note">

**Note**

If you\'re interested in using BSQ to pay trading fees, [see this article for instructions](../paying-trading-fees-with-bsq/#acquire-bsq).

</aside>

<span class="wiki-legacy-anchor" id="Current_rates" aria-hidden="true">
</span>

## Current rates {#current-rates}

<table>&#10;<caption>Trading Fees per 1 BTC</caption>&#10;<thead>&#10;<tr>&#10;<th></th>&#10;<th>BTC</th>&#10;<th>BSQ</th>&#10;</tr>&#10;</thead>&#10;<tbody>&#10;<tr>&#10;<td>Maker</td>&#10;<td>0.0015</td>&#10;<td>64.95</td>&#10;</tr>&#10;<tr>&#10;<td>Taker</td>&#10;<td>0.0115</td>&#10;<td>497.95</td>&#10;</tr>&#10;</tbody>&#10;</table>&#10;<details class="wiki-table-source" data-pagefind-ignore><summary>Original table source</summary><pre><code>{| class="wikitable" style="width: 250px;"&#10;|+ Trading Fees per 1 BTC&#10;|-&#10;!&#10;!BTC&#10;!BSQ&#10;|-&#10;!Maker&#10;|0.0015&#10;|64.95&#10;|-&#10;!Taker&#10;|0.0115&#10;|497.95&#10;|}</code></pre></details>

Combined BTC trading fee rate is {{TradeFeeBtcCombined}} ({{TradeFeeBtcMaker}} by maker and {{TradeFeeBtcTaker}} by taker). Absolute minimum fee to avoid dust is 0.000075 BTC.

Combined BSQ trading fee rate is targeted at {{TradeFeeBsqCombined}} ({{TradeFeeBsqMaker}} by maker and {{TradeFeeBsqTaker}} by taker). Absolute minimum fee to avoid dust is 0.03 BSQ.

Trading fee rates and absolute minimums are DAO parameters that [must be proposed](../proposals/) and approved through DAO voting in order to take effect. BTC fee rates tend to stay constant, but BSQ rates are [adjusted every cycle](../updating-bsq-trading-fees/) to account for BSQ rate fluctuation.

<span class="wiki-legacy-anchor" id="Selecting_how_to_pay" aria-hidden="true">
</span>

## Selecting how to pay {#selecting-how-to-pay}

Traders choose how they\'d prefer to pay trading fees while making or taking an offer. BSQ and BTC amounts (and fiat equivalents) are shown.

<figure class="wiki-source-image" id="source-image-1"><a href="../../media/wiki/47c712c2701a0c712b2c1edd8a22a906e9f47e560cf2d81c255774ae959ae50b.png"><img alt="Pick how to pay trade fees on this screen while making or taking an offer." decoding="async" height="710" loading="lazy" src="../../media/wiki/47c712c2701a0c712b2c1edd8a22a906e9f47e560cf2d81c255774ae959ae50b.png" width="1200"></a><figcaption>Pick how to pay trade fees on this screen while making or taking an offer.</figcaption></figure>&#10;<div>&#10;</div>

</div>
