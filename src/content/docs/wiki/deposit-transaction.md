---
title: "Deposit transaction"
slug: "wiki/deposit-transaction"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#verifying-a-deposit-transaction">Verifying a deposit transaction</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

A **deposit transaction** is created when an offer is taken—this transaction is a core element of Bisq\'s 2-of-2 multisignature escrow mechanism for securing trades.

<span class="wiki-legacy-anchor" id="Verifying_a_deposit_transaction" aria-hidden="true">
</span>

## Verifying a deposit transaction {#verifying-a-deposit-transaction}

1\. Go to the <code class="wiki-source-code" id="source-code-1">Open Trades</code> or <code class="wiki-source-code" id="source-code-2">Failed</code> tab and click on the <code class="wiki-source-code" id="source-code-3">i</code> icon next to trade ID.

<figure class="wiki-source-image" id="source-image-1"><a href="../../media/wiki/df374fe70d3255827aad21ac772314b702f5c8147ba089f2f50b6e28b9c84d40.png"><img alt="failed_trade_tab.png" decoding="async" height="347" loading="lazy" src="../../media/wiki/df374fe70d3255827aad21ac772314b702f5c8147ba089f2f50b6e28b9c84d40.png" width="1196"></a><figcaption>failed_trade_tab.png<br><small>Full-size historical file recovered from the 14 October 2026 archive. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

\
2\. Find the <code class="wiki-source-code" id="source-code-4">Deposit transaction ID</code>

<figure class="wiki-source-image" id="source-image-2"><a href="../../media/wiki/bb6ac4d1c8f82f7031fa5686f59d3a7664b04f4052b20fe72e64dcd90b018755.png"><img alt="Trade_details.png" decoding="async" height="700" loading="lazy" src="../../media/wiki/bb6ac4d1c8f82f7031fa5686f59d3a7664b04f4052b20fe72e64dcd90b018755.png" width="906"></a><figcaption>Trade_details.png<br><small>Historical full-size recovered source. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

\
3\. Search for the ID using any Bitcoin block explorer such as [blockstream.info](https://blockstream.info/). If the <code class="wiki-source-code" id="source-code-5">Deposit transaction</code> is valid you\'ll see the following result:

<code>  2 outputs - the first is the deposit to the multi signature bitcoin address and the second is an <code class="wiki-source-code" id="source-code-6">OP_RETURN</code> code.</code>

<figure class="wiki-source-image" id="source-image-3"><a href="../../media/wiki/35ef33efa5b30c5333068444a64eeeb1d6075410f6dc0b4f3e14efdb4b14bf6e.png"><img alt="Deposittx.png" decoding="async" height="301" loading="lazy" src="../../media/wiki/35ef33efa5b30c5333068444a64eeeb1d6075410f6dc0b4f3e14efdb4b14bf6e.png" width="973"></a><figcaption>Deposittx.png<br><small>Historical full-size recovered source. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>&#10;<p><br>&#10;</p>

</div>
