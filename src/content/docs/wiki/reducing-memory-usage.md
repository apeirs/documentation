---
title: "Reducing memory usage"
slug: "wiki/reducing-memory-usage"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#persistent-setting-and-windows-work-around">Persistent setting and Windows work-around</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

<p>Bisq is known to be a resource-hungry application, so some users may want to <strong>reduce memory usage</strong>.</p>
<div class="wiki-template-expanded"><h2 id="tpl-472-1"> Command-line fix </h2>
<p>Reduce Bisq's memory usage by setting a ceiling of 4GB:</p>
<p><code>JAVA_TOOL_OPTIONS="-XX:MaxRAM=4g" /opt/bisq/bin/Bisq</code></p>
<p><code class="wiki-source-code" id="tpl-472-source-code-2">/opt/bisq/bin/Bisq</code> is the default application directory on Linux. If you run another operating system, you'll need to replace that path with <a href="../running-from-the-command-line/">the one for your OS</a>.</p>
<p>You can adjust the scaling factor as you wish, of course, and add any <a href="../command-line-options/">runtime options for Bisq</a> as well.</p>
<h2 id="tpl-472-2"> GUI fix </h2>
<p>To be able to launch the fix by double clicking an icon, rather than running a command in CLI, you can edit the launcher file to run, instead of the Bisq app directly, a shell script which injects said fix.</p>
<p>1. Create a text file (for example <code class="wiki-source-code" id="tpl-472-source-code-3">/opt/bisq/Bisq-runner.sh</code>) containing the following code:</p>
<p><code>#!/bin/bash</code><br/>
<code>JAVA_TOOL_OPTIONS="-XX:MaxRAM=4g" /opt/bisq/bin/Bisq</code></p>
<p>2. Make it executable:</p>
<p><code>chmod +x /opt/bisq/Bisq-runner.sh</code></p>
<p>3. Edit the launcher file (<code class="wiki-source-code" id="tpl-472-source-code-5">/opt/bisq/Bisq.desktop</code> and/or <code class="wiki-source-code" id="tpl-472-source-code-6">/usr/share/applications/Bisq.desktop</code>) by opening it in a text editor and modifying the <code class="wiki-source-code" id="tpl-472-source-code-7">Exec</code> line like follows:</p>
<p><code>Exec=/opt/bisq/Bisq-runner.sh</code></p>
<p><small>Historical template from the 14 October 2026 archive · <a href="../../wiki-source/archive-templates/472.wiki.txt">source</a></small></p></div>

<span class="wiki-legacy-anchor" id="Persistent_setting_and_Windows_work-around" aria-hidden="true">
</span>

## Persistent setting and Windows work-around {#persistent-setting-and-windows-work-around}

If you\'d rather not specify the RAM parameter every time you start Bisq, you can specify it in <code class="wiki-source-code" id="source-code-2">Bisq.cfg</code> so it automatically takes effect every time.

First, make sure Bisq is closed.

Your <code class="wiki-source-code" id="source-code-3">Bisq.cfg</code> file is in the directory with your Bisq binary (this is different from your [data directory location](../data-directory/)). See [locations for each OS here](../running-from-the-command-line/).

Navigate to the directory with your Bisq binary. Using Windows as an example, this would be <code class="wiki-source-code" id="source-code-4">$home\\AppData\\Roaming\\Bisq\\</code>.

<code class="wiki-source-code" id="source-code-5">Bisq.cfg</code> should be in the <code class="wiki-source-code" id="source-code-6">app</code> directory.

Open that file in a text editor. Look for the <code class="wiki-source-code" id="source-code-7">\[JavaOptions\]</code> section, and a line in that section that look something like <code class="wiki-source-code" id="source-code-8">java-options=-XX:MaxRAM=8g</code>. Change it to <code class="wiki-source-code" id="source-code-9">java-options=-XX:MaxRAM=4g</code>, or add it if it\'s not already there.

`[JavaOptions]`\
`java-options=-XX:MaxRAM=4g`

You can also try disabling the hardware graphics acceleration by adding the following line at the end of the <code class="wiki-source-code" id="source-code-10">Bisq.cfg</code>

`[JVMOptions]`\
`-Dprism.order=sw`

Save the file, close it, and then open Bisq.

</div>
