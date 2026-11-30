---
title: "Watch keys"
slug: "wiki/watch-keys"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#importing-watch-key-to-external-wallet">Importing watch key to external wallet.</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

**Watch keys** or xpubs are useful to display your balance in case of Bisq wallet corruption **without exposing private keys** to an external wallet estimated by the Bisq [wallet](../wallet/). Go to <code class="wiki-source-code" id="source-code-1">Account - Wallet Info</code> to find your watch keys. *Xpub* is used to watch segwit (P2WPKH) addresses, and *P2PKH* or *zpub* is for legacy and BSQ addresses.

<figure class="wiki-source-image" id="source-image-1"><a href="../../media/wiki/ccd6786bdc77d9d32256ea707d82676340c7aa28482bcec6931cde57f96c9581.png"><img alt="Wallet - watchkeys.png" decoding="async" height="535" loading="lazy" src="../../media/wiki/ccd6786bdc77d9d32256ea707d82676340c7aa28482bcec6931cde57f96c9581.png" width="1004"></a><figcaption>Wallet - watchkeys.png<br><small>Full-size historical file recovered from the 14 October 2026 archive. <a href="../../recovered-media/">Provenance catalogue</a>.</small></figcaption></figure>

<aside class="wiki-admonition" role="note">

**Note**

**Don\'t import private keys to an external wallet.** Use the [emergency wallet](../emergency-wallet/) instead.

</aside>

<span class="wiki-legacy-anchor" id="Importing_watch_key_to_external_wallet." aria-hidden="true">
</span>

## Importing watch key to external wallet. {#importing-watch-key-to-external-wallet}

Import the watch keys one by one to [Electrum](http://electrum.org/) or [Sentinel](https://samouraiwallet.com/sentinel) to display your balance safely. At Electrum, create a new <code class="wiki-source-code" id="source-code-2">Standard wallet</code> through <code class="wiki-source-code" id="source-code-3">Use Master Key</code> and paste the xpub or zpub, which is a string similar to *xpub6CUGRUonZSQ4TWtTMmzXdrXDtypWKiKrhko4egpiMZbpiaQL2jkwSB1icqYh2cfDfVxdx4df189oLKnC5fSwqPfgyP3hooxujYzAu3fDVmz*. Similar steps are required for Sentinel.

</div>
