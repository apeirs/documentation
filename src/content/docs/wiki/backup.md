---
title: "Backup"
slug: "wiki/backup"
tableOfContents: false
---

<nav data-pagefind-ignore class="wiki-source-toc" aria-label="Article sections"><details open><summary>On this page</summary><ul><li><a href="#backup-strategies">Backup strategies</a></li><li><a href="#manual-backup">Manual backup</a></li><li><a href="#built-in-automatic-backup">Built-in automatic backup</a></li><li><a href="#custom-automatic-backup-scripts">Custom automatic backup scripts</a></li></ul></details></nav>

<div class="wiki-recovered-article" lang="en">

<span class="wiki-legacy-anchor" id="Backup_strategies" aria-hidden="true">
</span>

## Backup strategies{#backup-strategies}

<span class="wiki-legacy-anchor" id="Manual_backup" aria-hidden="true">
</span>

### Manual backup {#manual-backup}

Bisq1 has a manually triggered backup feature that saves a copy of the whole contents of the data directory to a selected location: [backing up application data](../backing-up-application-data/)

Bisq2 has a very similar feature that can be reached under Support > Resources > Backup, and works in a similar manner. The copy is not encrypted, as the backup screen says, so keep it where only you can reach it. It leaves out the log files and the Tor files that Bisq creates again, but it includes `external_tor.config`, which can hold the password of an external Tor in plain text: check that file before you give a backup to anyone.

<span class="wiki-legacy-anchor" id="Built-in_automatic_backup" aria-hidden="true">
</span>

### Built-in automatic backup {#built-in-automatic-backup}

Bisq2 also creates versioned backups by itself: [automatic backup](../automatic-backup/). This is a separate feature, not part of the manual backup. The snapshots stay on the same device, inside the data directory, and older ones are thinned out and removed once a size limit is reached, so they do not replace a manual backup kept on another device.

<span class="wiki-legacy-anchor" id="Custom_automatic_backup_scripts" aria-hidden="true">
</span>

### Custom automatic backup scripting {#custom-automatic-backup-scripts}

A standalone script is also available to create versioned backups on Windows, MacOS and Linux, of the essential database files of both Bisq1 and Bisq2: [automatic backup script](../automatic-backup-script/)

</div>
