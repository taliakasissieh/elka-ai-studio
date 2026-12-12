<#
  ELKA CV Bridge — CABINET VISION compatibility diagnostic (read-only).
  Run on the factory or showroom PC where CABINET VISION is installed:
      powershell -ExecutionPolicy Bypass -File tools\cv-diagnostic.ps1
  What it does, after a staff member types YES:
    - reads the Windows list of installed programs for CABINET VISION / Hexagon / Planit entries (name, version, publisher, folder);
    - lists program FILE NAMES (not contents) in the CABINET VISION program folder, to spot import, S2M and automation components;
    - looks for the local Help topics "ORD File Format" and "Custom Order Import" and records where they are, so the factory can
      send ELKA the official ORD field list from its own licensed Help;
    - records Windows, CPU, memory, graphics, free disk space, and whether Blender and Ollama are installed.
  What it never does: open, copy or read job databases or customer projects (*.mdb, *.sdf, job folders); read licence keys;
  change anything; use the network. The report is written to your Documents folder; nothing is sent anywhere.
  Not run on Windows by the build machine (no Windows there). Check the report before sharing it.
#>
$ErrorActionPreference = 'Continue'
Write-Host "ELKA CV Bridge diagnostic (read-only). It does not open jobs or customer projects and does not use the network."
$ok = Read-Host "Type YES to run it with your permission"
if ($ok -ne 'YES') { Write-Host 'Cancelled.'; exit 0 }
$stamp = Get-Date -Format 'yyyyMMdd-HHmm'
$docs = [Environment]::GetFolderPath('MyDocuments')
$out = Join-Path $docs "ELKA-CV-Diagnostic-$stamp.txt"; $json = Join-Path $docs "ELKA-CV-Diagnostic-$stamp.json"
$r = [ordered]@{ tool = 'ELKA CV Bridge diagnostic'; version = '1.0'; at = (Get-Date).ToString('s'); computer = $env:COMPUTERNAME }

# 1. installed programs (both registry views)
$keys = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*'
$apps = Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match 'CABINET VISION|Cabinet Vision|Hexagon|Planit|S2M|Screen-to-Machine|ALPHACAM' } |
  Select-Object DisplayName, DisplayVersion, Publisher, InstallLocation, InstallDate
$r.installed = @($apps | ForEach-Object { [ordered]@{ name = $_.DisplayName; version = $_.DisplayVersion; publisher = $_.Publisher; folder = $_.InstallLocation; installed = $_.InstallDate } })

# 2. program folder: file names only, looking for import / automation / S2M components
$folders = @($apps | Where-Object { $_.InstallLocation -and (Test-Path $_.InstallLocation) } | ForEach-Object { $_.InstallLocation }) +
  @('C:\Program Files\Hexagon', 'C:\Program Files (x86)\Hexagon', 'C:\Program Files\Planit', 'C:\Program Files (x86)\Planit', 'C:\CV', 'C:\Cabinet Vision') | Where-Object { Test-Path $_ } | Select-Object -Unique
$skip = '\.(mdb|accdb|sdf|bak|job|cvj|ord|ordx|csv|xls|xlsx|pdf|jpg|png)$'
$r.programFolders = @(); $r.components = @(); $r.helpTopics = @()
foreach ($f in $folders) {
  $r.programFolders += $f
  $files = Get-ChildItem -Path $f -Recurse -File -Depth 3 -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch $skip }
  $r.components += @($files | Where-Object { $_.Name -match '(?i)import|export|ord|s2m|ucs|standards|automation|api|interop|script|batch|nest|vision' -and $_.Extension -match '(?i)\.(exe|dll|chm|htm|html|js|xml)$' } |
    Select-Object -First 150 | ForEach-Object { [ordered]@{ name = $_.Name; version = $_.VersionInfo.FileVersion; folder = $_.DirectoryName } })
  $r.helpTopics += @(Get-ChildItem -Path $f -Recurse -File -Depth 8 -ErrorAction SilentlyContinue -Include 'ORD_File_Format*', 'Custom_Order_Import*', '*.chm' | Select-Object -First 30 | ForEach-Object { $_.FullName })
}

# 3. this computer
$os = Get-CimInstance Win32_OperatingSystem; $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$gpu = @(Get-CimInstance Win32_VideoController | ForEach-Object { [ordered]@{ name = $_.Name; driver = $_.DriverVersion; memoryMB = [math]::Round($_.AdapterRAM / 1MB) } })
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object { [ordered]@{ drive = $_.DeviceID; freeGB = [math]::Round($_.FreeSpace / 1GB, 1); sizeGB = [math]::Round($_.Size / 1GB, 1) } }
$r.system = [ordered]@{ windows = $os.Caption + ' ' + $os.Version; cpu = $cpu.Name; cores = $cpu.NumberOfCores; memoryGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1); graphics = $gpu; disks = @($disk) }
$bl = Get-ChildItem 'C:\Program Files\Blender Foundation' -Recurse -Filter blender.exe -ErrorAction SilentlyContinue | Select-Object -First 1
$r.blender = if ($bl) { $bl.FullName } else { 'not found' }
$r.ollama = if (Get-Command ollama -ErrorAction SilentlyContinue) { 'installed' } else { 'not found' }

# 4. readable report
$L = @("ELKA CV Bridge — CABINET VISION compatibility report", "Computer: $($r.computer)   Date: $($r.at)", "")
if ($r.installed.Count) { $L += 'Installed:'; $r.installed | ForEach-Object { $L += "  $($_.name)  version $($_.version)  ($($_.publisher))  $($_.folder)" } } else { $L += 'CABINET VISION was not found in the list of installed programs.' }
$L += ''; $L += "Import / automation components found (file names only): $($r.components.Count)"; $r.components | Select-Object -First 40 | ForEach-Object { $L += "  $($_.name)  $($_.version)" }
$L += ''; $L += 'Help topics for ORD and Custom Order Import:'; if ($r.helpTopics.Count) { $r.helpTopics | ForEach-Object { $L += "  $_" } } else { $L += '  not found as files (the Help may be online or inside a .chm file).' }
$L += ''; $L += "Windows: $($r.system.windows)"; $L += "CPU: $($r.system.cpu) ($($r.system.cores) cores)   Memory: $($r.system.memoryGB) GB"
$r.system.graphics | ForEach-Object { $L += "Graphics: $($_.name) (driver $($_.driver))" }
$L += "Blender: $($r.blender)   Ollama: $($r.ollama)"
$L += ''; $L += 'Next steps for ELKA:'; $L += '  1. Send this report to ELKA.'
$L += '  2. From CABINET VISION Help, send the "ORD File Format" topic (or export one small job as ORD) so ELKA can build a verified ORD export.'
$L += '  3. Import cabinet-vision\stage-1.csv from an ELKA project package with Custom Order Import and compare it with the ELKA drawing.'
$L += ''; $L += 'This report lists program file names only. It did not open any job or customer project and used no network.'
$L | Out-File -FilePath $out -Encoding utf8
$r | ConvertTo-Json -Depth 6 | Out-File -FilePath $json -Encoding utf8
Write-Host "`nReport written to:`n  $out`n  $json"
