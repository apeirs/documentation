---
title: "Running on HiDPI screen"
slug: "wiki/running-on-hidpi-screen"
tableOfContents: false
---

<div class="wiki-recovered-article" lang="en">

**Running Bisq on a HiDPI screen** (2k, 4k, etc) with default settings often leads to small text.

<p>This article covers how to fix this issue on Linux.</p>&#10;<div class="wiki-template-expanded"><h2 id="tpl-472-1"> Command-line fix </h2>
<p>Adjust scaling with the following prefix:</p>
<p><code>JAVA_TOOL_OPTIONS="-Dglass.gtk.uiScale=1.4" /opt/bisq/bin/Bisq</code></p>
<p><code class="wiki-source-code" id="tpl-472-source-code-2">/opt/bisq/bin/Bisq</code> is the default application directory on Linux. If you run another operating system, you'll need to replace that path with <a href="../running-from-the-command-line/">the one for your OS</a>.</p>
<p>You can adjust the scaling factor as you wish, of course, and add any <a href="../command-line-options/">runtime options for Bisq</a> as well.</p>
<h2 id="tpl-472-2"> GUI fix </h2>
<p>To be able to launch the fix by double clicking an icon, rather than running a command in CLI, you can edit the launcher file to run, instead of the Bisq app directly, a shell script which injects said fix.</p>
<p>1. Create a text file (for example <code class="wiki-source-code" id="tpl-472-source-code-3">/opt/bisq/Bisq-runner.sh</code>) containing the following code:</p>
<p><code>#!/bin/bash</code><br/>
<code>JAVA_TOOL_OPTIONS="-Dglass.gtk.uiScale=1.4" /opt/bisq/bin/Bisq</code></p>
<p>2. Make it executable:</p>
<p><code>chmod +x /opt/bisq/Bisq-runner.sh</code></p>
<p>3. Edit the launcher file (<code class="wiki-source-code" id="tpl-472-source-code-5">/opt/bisq/Bisq.desktop</code> and/or <code class="wiki-source-code" id="tpl-472-source-code-6">/usr/share/applications/Bisq.desktop</code>) by opening it in a text editor and modifying the <code class="wiki-source-code" id="tpl-472-source-code-7">Exec</code> line like follows:</p>
<p><code>Exec=/opt/bisq/Bisq-runner.sh</code></p>
<p><small>Historical template from the 14 October 2026 archive · <a href="../../wiki-source/archive-templates/472.wiki.txt">source</a></small></p></div>

</div>
