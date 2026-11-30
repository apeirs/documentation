---
title: "Dumping delayed payout transactions"
slug: "wiki/dumping-delayed-payout-transactions"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#commands-to-dump-delayed-payout-transactions">Commands to dump delayed payout transactions</a></li><li><a href="#where-to-find-the-delayed-payout-files">Where to find the delayed payout files</a></li><li><a href="#next-steps">Next steps</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

If you or a mediator require additional information on failed, pending, or closed transactions, run Bisq with the <code class="wiki-source-code" id="source-code-1">-\-dumpDelayedPayoutTxs=true</code> command line argument.

The instructions below contain specific commands for each of the major desktop operating systems you can copy and paste into a terminal.

<span class="wiki-legacy-anchor" id="Commands_to_dump_delayed_payout_transactions" aria-hidden="true">
</span><h2 id="commands-to-dump-delayed-payout-transactions"> Commands to dump delayed payout transactions </h2>
<div class="wiki-template-expanded"><h3 id="tpl-314-1"> Windows </h3>
<p>Open PowerShell (search the Start menu for <code class="wiki-source-code" id="tpl-314-source-code-1">PowerShell</code>).</p>
<p>Then from PowerShell, run the following command to switch to your Bisq application directory:</p>
<p><code>cd  $home\AppData\Local\Bisq</code></p>
<p>Then run the following command to run Bisq:</p>
<p><code>start Bisq.exe --dumpDelayedPayoutTxs=true</code></p>
<h3 id="tpl-314-2"> macOS </h3>
<p>Open a terminal window by searching for Terminal with Spotlight, and then press <code class="wiki-source-code" id="tpl-314-source-code-3">Enter</code>.</p>
<p>Then run the following command:</p>
<p><code>/Applications/Bisq.app/Contents/MacOS/Bisq --dumpDelayedPayoutTxs=true</code></p>
<h3 id="tpl-314-3"> Linux </h3>
<p>In a new terminal window, run the following command:</p>
<p><code>/opt/bisq/bin/Bisq --dumpDelayedPayoutTxs=true</code></p>
<p><small>Historical template from the 14 October 2026 archive · <a href="../../wiki-source/archive-templates/314.wiki.txt">source</a></small></p></div>

<span class="wiki-legacy-anchor" id="Where_to_find_the_delayed_payout_files" aria-hidden="true">
</span>

## Where to find the delayed payout files {#where-to-find-the-delayed-payout-files}

Shortly after running one of the commands above, you will find 3 newly-created files in your Bisq data directory:

1. <code class="wiki-source-code" id="source-code-3">delayed_payout_txs_closed.json</code>
2. <code class="wiki-source-code" id="source-code-4">delayed_payout_txs_pending.json</code>
3. <code class="wiki-source-code" id="source-code-5">delayed_payout_txs_failed.json</code>

<p>The location of your data directory depends on what operating system you're using:</p>
<div class="wiki-template-expanded"><h3 id="tpl-313-1"> Windows </h3>
<p>Using PowerShell:</p>
<p><code>$home\AppData\Roaming\Bisq\</code></p>
<p>Using <code class="wiki-source-code" id="tpl-313-source-code-1">cmd</code>:</p>
<p><code>%USERPROFILE%\AppData\Roaming\Bisq\</code></p>
<h3 id="tpl-313-2"> macOS </h3>
<p><code>/Users/&lt;username&gt;/Library/Application Support/Bisq/</code></p>
<p>This folder could be hidden and not normally accessible on Macs, check the documentation by Apple to see how to be able to work with it.</p>
<h3 id="tpl-313-3"> Linux </h3>
<p><code>/home/&lt;username&gt;/.local/share/Bisq/</code></p>
<p><small>Historical template from the 14 October 2026 archive · <a href="../../wiki-source/archive-templates/313.wiki.txt">source</a></small></p></div>

<span class="wiki-legacy-anchor" id="Next_steps" aria-hidden="true">
</span>

## Next steps {#next-steps}

You can broadcast the DPT through any online tx broadcaster service, like that of [mempool.space](https://mempool.space/tx/push).

Publishing the DPT will enable the arbitration process, where communication with RefundAgent will be necessary in order to manage the dispute. Chances are that if you need to manually broadcast the DPT, you cannot communicate with RefundAgent through the normal arbitration chat, so you will have to contact him through matrix, [Finding your arbitrator](../finding-your-arbitrator/)

</div>
