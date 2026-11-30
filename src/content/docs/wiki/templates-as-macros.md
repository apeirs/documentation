---
title: "Templates as macros"
slug: "wiki/templates-as-macros"
tableOfContents: false
---

<div class="wiki-recovered-article" lang="en">

MediaWiki, the software platform that powers the Bisq Wiki, includes a built-in feature that allows the content of a template page to be displayed inline on any other page using a markup command. This can be very useful, for example, when mentioning a maximum trade amount that might change over time on multiple pages. You won\'t have to worry about those pages becoming outdated if the amount changes.

To create a template page, you can do so like any other wiki page, but you need to add the prefix \"Template:\" at the beginning. It\'s recommended that template pages used as macros have a more simplified name for ease of recall. The newly created template page should only contain the content that will be displayed inline when referenced.

To display the content of a template page inline, use the following command: \"<code class="wiki-source-code" id="source-code-1">{{name_of_template}}</code>\". For instance, to display the content of the template page \"<code class="wiki-source-code" id="source-code-2">Template:MaxTradeSizeUnsigned</code>\", you would use \"<code class="wiki-source-code" id="source-code-3">{{MaxTradeSizeUnsigned}}</code>\".

List of current Templates being used as macros, for reference and quick access:

| Page | Description | Current value |
| --- | --- | --- |
| <a href="../../wiki-source/archive-templates/646.wiki.txt">Template:MinTradeSizeToBeSigned</a> | Displays the min trade amount for an account to be signed | <span class="wiki-template-expanded">.0005<sup><a href="../../wiki-source/archive-templates/646.wiki.txt" aria-label="Historical template source for MinTradeSizeToBeSigned, 14 October 2026">2026 source</a></sup></span> |
| <a href="../../wiki-source/archive-templates/641.wiki.txt">Template:MaxTradeSizeUnsigned</a> | Displays the max trade amount for an unsigned buyer. | <span class="wiki-template-expanded">.002 BTC<sup><a href="../../wiki-source/archive-templates/641.wiki.txt" aria-label="Historical template source for MaxTradeSizeUnsigned, 14 October 2026">2026 source</a></sup></span> |
| <a href="../../wiki-source/archive-templates/644.wiki.txt">Template:MaxTradeSizeBisq1</a> | Displays the max trade size for Bisq 1 trade (keeping separate for more flexibility with Bisq 2 protocols) | <span class="wiki-template-expanded">0.0624 BTC<sup><a href="../../wiki-source/archive-templates/644.wiki.txt" aria-label="Historical template source for MaxTradeSizeBisq1, 14 October 2026">2026 source</a></sup></span> |
| <a href="../../wiki-source/archive-templates/645.wiki.txt">Template:MaxTradeSizeAltcoin</a> | Displays the max trade size for altcoin trades in Bisq 1 | <span class="wiki-template-expanded">0.50 BTC<sup><a href="../../wiki-source/archive-templates/645.wiki.txt" aria-label="Historical template source for MaxTradeSizeAltcoin, 14 October 2026">2026 source</a></sup></span> |
| <a href="../../wiki-source/archive-templates/643.wiki.txt">Template:MaxBisqEasyTrade</a> | Displays the max trade amount for a Bisq Easy trade | \| <span class="wiki-template-expanded">the equivalent of 600 USD<sup><a href="../../wiki-source/archive-templates/643.wiki.txt" aria-label="Historical template source for MaxBisqEasyTrade, 14 October 2026">2026 source</a></sup></span> |

<details class="wiki-table-source" data-pagefind-ignore><summary>Original table source</summary><pre><code>{| class="wikitable"&#10;|-&#10;! Page !! Description !! Current value&#10;|-&#10;| [[Template:MinTradeSizeToBeSigned]] || Displays the min trade amount for an account to be signed || {{MinTradeSizeToBeSigned}}&#10;|-&#10;| [[Template:MaxTradeSizeUnsigned]] || Displays the max trade amount for an unsigned buyer. || {{MaxTradeSizeUnsigned}}&#10;|-&#10;| [[Template:MaxTradeSizeBisq1]] || Displays the max trade size for Bisq 1 trade (keeping separate for more flexibility with Bisq 2 protocols) || {{MaxTradeSizeBisq1}}&#10;|-&#10;| [[Template:MaxTradeSizeAltcoin]] || Displays the max trade size for altcoin trades in Bisq 1 || {{MaxTradeSizeAltcoin}}&#10;|-&#10;| [[Template:MaxBisqEasyTrade]] || Displays the max trade amount for a Bisq Easy trade&#10; || {{MaxBisqEasyTrade}}&#10;|}</code></pre></details>

</div>
