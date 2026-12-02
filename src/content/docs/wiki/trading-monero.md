---
title: "Trading Monero"
slug: "wiki/trading-monero"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#instant-payment-accounts">Instant payment accounts</a></li><li><a href="#proving-payments">Proving payments</a></li><li><a href="#verifying-payments">Verifying payments</a></li><li><a href="#auto-confirming-trades">Auto-confirming trades</a></li><li><a href="#how-it-works">How it works</a></li><li><a href="#xmr-seller">XMR Seller</a></li><li><a href="#xmr-buyer">XMR Buyer</a></li><li><a href="#settings">Settings</a></li><li><a href="#monero-explorer-nodes">Monero Explorer nodes</a></li><li><a href="#set-up-your-own-node">Set up your own node</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

**Monero (XMR)** is one of the most active markets on Bisq. This article covers some things you should know when trading it.

<span class="wiki-legacy-anchor" id="Instant_payment_accounts" aria-hidden="true">
</span>

## Instant payment accounts {#instant-payment-accounts}

By default, all altcoins trades on Bisq have trade periods of 1 day. But you can set up an [Altcoins Instant account](../creating-a-payment-account/#instant-accounts) on Bisq for 1-hour trade periods.

<span class="wiki-legacy-anchor" id="Proving_payments" aria-hidden="true">
</span>

## Proving payments {#proving-payments}

Some details of XMR transactions are not publicly available on the blockchain. In order for a mediator or arbitrator to handle disputes, the XMR seller must make sure they send XMR using a wallet that provides the following 3 items to prove the payment was made:

1. transaction key (Tx Key, Tx Secret Key, or Tx Private Key)
2. transaction ID (Tx ID or Tx Hash)
3. recipient\'s address

This information can be found in the following wallets: official Monero GUI and CLI wallets, MyMonero, Exodus (desktop), Cake Wallet, and Monerujo (mobile):

- Monero GUI: on the Transactions tab.
- Monero CLI: use the command <code class="wiki-source-code" id="source-code-1">get_tx_key \<TXID></code>. The flag <code class="wiki-source-code" id="source-code-2">store-tx-info</code> must be enabled (it\'s enabled by default in new versions).
- Other wallets: go to transaction history and look for transaction key (sometimes called \"tx key\" or \"secret key\") and destination address in a sent transaction. For Cake Wallet, the \"Save recipient address\" option must be enabled in settings.

If you are using another wallet not mentioned above, be sure you can still access the 3 items mentioned above.

Since transaction keys and destination addresses are stored in Monero wallet software and not available anywhere else, be careful not to delete or restore your Monero wallet before a Bisq trade is complete.

**Failure to provide the required transaction data will result in losing disputes.**

<span class="wiki-legacy-anchor" id="Verifying_payments" aria-hidden="true">
</span>

## Verifying payments {#verifying-payments}

To verify that a certain sum of Monero was sent to a specific address:

- Monero GUI: change wallet to Advanced mode and go to <code class="wiki-source-code" id="source-code-3">Advanced</code> > <code class="wiki-source-code" id="source-code-4">Prove/check</code> > <code class="wiki-source-code" id="source-code-5">Check Transaction</code>
- Monero CLI: use the command <code class="wiki-source-code" id="source-code-6">check_tx_key \<TXID> \<TXKEY> \<ADDRESS></code>

* [Monero.com explorer](https://monero.com/explorer) - working checked 17.10.23
* [P2pool explorer](https://p2pool.io/explorer/) - working checked 17.10.23
* [XMR Chain](https://xmrchain.net/) - working checked 17.10.23
* [Explore Monero website](https://www.exploremonero.com/receipt) - working checked 26.11.23
* [XMR Check Transaction tool](https://xmr.llcoins.net/checktx.html) - not working checked 17.10.23

If you still have questions, see [this guide on the Monero home page](https://www.getmonero.org/resources/user-guides/prove-payment.html) or ask a question on the [Monero support subreddit](https://www.reddit.com/r/monerosupport/).

<span class="wiki-legacy-anchor" id="Auto-confirming_trades" aria-hidden="true">
</span>

## Auto-confirming trades {#auto-confirming-trades}

Auto-confirming trades verify receipt of XMR payment automatically. Typically, XMR buyers must check their wallet and manually mark a payment as received in Bisq. Auto-confirming trades do this automatically, making trades quicker and more efficient for both traders.

This feature is currently available for XMR trades where:

- the XMR seller provides a valid transaction key or viewkey
- the XMR buyer has auto-confirming trades turned on in Bisq settings

Auto confirming works very well most of the time. However on some occasions users might be manually required to confirm payment, for example then the incorrect data is supplied by the BTC buyer.

In Bisq 1 v1.10.11, XMR auto-confirmation is disabled by default. Check or change your saved setting in Settings > Preferences; an existing installation may retain different preferences.

<figure class="wiki-source-image" id="source-image-1"><a href="../../media/wiki/b75fd0e6e142b52742239c81d39b9cbd745acb10a54024fffcaf8480e971cdca.png"><img alt="XMR auto confirm" decoding="async" height="318" loading="lazy" src="../../media/wiki/b75fd0e6e142b52742239c81d39b9cbd745acb10a54024fffcaf8480e971cdca.png" width="1456"></a><figcaption>XMR auto confirm</figcaption></figure>

<span class="wiki-legacy-anchor" id="How_it_works" aria-hidden="true">
</span>

### How it works {#how-it-works}

<span class="wiki-legacy-anchor" id="XMR_Seller" aria-hidden="true">
</span>

#### XMR Seller {#xmr-seller}

The XMR seller will get a pop-up upon clicking <code class="wiki-source-code" id="source-code-7">Payment Sent</code> asking for the XMR tx ID and XMR tx key.

<figure class="wiki-source-image" id="source-image-2"><a href="../../media/wiki/4cf4058b304d93bc429a0e4aa49656339f02fb3f5d8604a7ba0deff1485d5db6.png"><img alt="The XMR seller can choose to enter this information, or not." decoding="async" height="710" loading="lazy" src="../../media/wiki/4cf4058b304d93bc429a0e4aa49656339f02fb3f5d8604a7ba0deff1485d5db6.png" width="1199"></a><figcaption>The XMR seller can choose to enter this information, or not.</figcaption></figure>
<div>
</div>

The trader can choose to enter this information, or not. **It is not mandatory**. If the trader chooses not to, they\'ll be informed that their trading peer will not be able to use auto-confirm.

<span class="wiki-legacy-anchor" id="XMR_Buyer" aria-hidden="true">
</span>

#### XMR Buyer {#xmr-buyer}

The XMR buyer must have auto-confirm turned on in Bisq settings.

<figure class="wiki-source-image" id="source-image-3"><a href="../../media/wiki/56f246754aec999f5cb6234b9754886b8c7ac8f42bd706f8af17fe1c569ceea5.png"><img alt="Auto-confirm status on the trade screen. In this particular instance, the XMR seller didn't specify the information needed for auto-confirm to work." decoding="async" height="204" loading="lazy" src="../../media/wiki/56f246754aec999f5cb6234b9754886b8c7ac8f42bd706f8af17fe1c569ceea5.png" width="796"></a><figcaption>Auto-confirm status on the trade screen. In this particular instance, the XMR seller didn't specify the information needed for auto-confirm to work.</figcaption></figure>
<div>
</div>

Explorer nodes are queried every 90 seconds for 12 hours. If 12 hours pass without success, auto-confirm fails for the trade. If Bisq receives just 1 failure of any kind (related to transaction, network issues, etc), auto-confirm is considered failed. **This does not mean the XMR transaction was invalid.** It just means the user should check the transaction manually.

The user can mark the transaction as received any time by clicking <code class="wiki-source-code" id="source-code-8">Confirm Payment Receipt</code> themselves, and auto-confirm will stop running for that trade and the trade will be completed normally.

<aside class="wiki-admonition" role="note">

**Note**

If mediation or arbitration is open for a trade, auto-confirm will not confirm the trade.

</aside>

<span class="wiki-legacy-anchor" id="Settings" aria-hidden="true">
</span>

### Settings {#settings}

On the Bisq settings screen, you can set:

- Maximum amount of BTC that can be confirmed per trade (Bisq 1 v1.10.11 default: 0.125 BTC)
- Monero Explorer node address (default: nodes run by Bisq contributors; see [below](../trading-monero/#set-up-your-own-node) for how to run your own)
- Number of required confirmations (default: 5)

Please note that changes to these settings are applied immediately only for trades for which payment hasn\'t been started yet. Restart Bisq for updated settings to apply to all trades.

**Changing the required number of confirmations is an exception: it takes effect immediately for all trades.**

Disabling the auto-confirm feature altogether also takes effect immediately. But re-enabling the feature will only take effect on trades for which payment hasn\'t been started yet; restart Bisq for the auto-update feature to apply to all trades.

<figure class="wiki-source-image" id="source-image-4"><a href="../../media/wiki/b97e0b293eaaa15e84b399dbe9a4a279010caccbd25ab133c323b0a21aef4d08.png"><img alt="Screenshot from 2020-09-03 12-41-19-touched.png" decoding="async" height="710" loading="lazy" src="../../media/wiki/b97e0b293eaaa15e84b399dbe9a4a279010caccbd25ab133c323b0a21aef4d08.png" width="1200"></a><figcaption>Screenshot from 2020-09-03 12-41-19-touched.png</figcaption></figure>
<div>
</div>

<span class="wiki-legacy-anchor" id="Monero_Explorer_nodes" aria-hidden="true">
</span>

### Monero Explorer nodes {#monero-explorer-nodes}

By default, the Bisq auto-confirm feature relies on [a few Monero Explorers operated by Bisq contributors](https://github.com/bisq-network/roles/issues/107), but we highly recommend you to run your own Monero Explorer node at home. Don\'t trust, verify!

<span class="wiki-legacy-anchor" id="Set_up_your_own_node" aria-hidden="true">
</span>

#### Set up your own node {#set-up-your-own-node}

For maximum privacy and security, users are recommended to run their own Monero Explorer node for verifying receipt of funds.

1. [Build Monero from source](https://github.com/monero-project/monero). Check out [this guide](https://github.com/moneroexamples/monero-compilation/blob/master/README.md) for further guidance. Ubuntu (18.04 in particular) tends to work better than plain Debian.
2. [Build the Monero explorer from source](https://github.com/moneroexamples/onion-monero-blockchain-explorer).
3. Run <code class="wiki-source-code" id="source-code-9">monerod</code>.
4. Once the Monero blockchain is synced, run the explorer with <code class="wiki-source-code" id="source-code-10">xmrblocks -\-enable-json-api</code>.
5. Specify your explorer\'s address on the Bisq settings screen.

</div>
