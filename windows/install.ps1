# ELKA AI - Windows installation (free software only)
$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot
Write-Host ''
Write-Host 'ELKA AI - showroom installation' -ForegroundColor Yellow

# 1. Python 3.10+ (free from python.org)
$py = $null
foreach ($c in @('py', 'python')) { if (Get-Command $c -ErrorAction SilentlyContinue) { $py = $c; break } }
if (-not $py) {
  Write-Host 'Python 3.10 or newer is needed (free): https://www.python.org/downloads/windows/' -ForegroundColor Red
  Write-Host 'During setup tick "Add python.exe to PATH", then run install.bat again.' -ForegroundColor Red
  exit 1
}
$ver = & $py -c "import sys; print('%d.%d' % sys.version_info[:2])"
if ([version]$ver -lt [version]'3.10') { Write-Host "Python $ver found; 3.10 or newer is required." -ForegroundColor Red; exit 1 }
Write-Host "Python $ver found." -ForegroundColor Green

# 2. Self-tests (standard library only, nothing is downloaded)
& $py build_web.py
if ($LASTEXITCODE -ne 0) { throw "Website staging failed" }
& $py -m unittest discover -s tests -q
if ($LASTEXITCODE -ne 0) { Write-Host 'Self-tests failed. See docs\TROUBLESHOOTING.md.' -ForegroundColor Red; exit 1 }
Write-Host 'Self-tests passed.' -ForegroundColor Green

# 3. Database and the first administrator account (password is stored only as a salted hash)
& $py server\elka_server.py --init

# 4. Local AI (optional): Ollama is free; without it the guided assistant still works
$cfg = Get-Content config.json -Raw | ConvertFrom-Json
if (Get-Command ollama -ErrorAction SilentlyContinue) {
  Write-Host "Downloading the AI model $($cfg.ollama.model). This happens once and takes a while." -ForegroundColor Yellow
  ollama pull $cfg.ollama.model
} else {
  Write-Host 'Ollama is not installed. For the local AI, install it free from https://ollama.com/download and run install.bat again.' -ForegroundColor Yellow
}

# 5. Desktop shortcuts
$ws = New-Object -ComObject WScript.Shell
$desk = [Environment]::GetFolderPath('Desktop')
foreach ($s in @(@('ELKA AI Showroom', 'start-elka.bat'), @('ELKA AI Staff', 'start-staff.bat'))) {
  $lnk = $ws.CreateShortcut((Join-Path $desk ($s[0] + '.lnk')))
  $lnk.TargetPath = (Join-Path $PSScriptRoot $s[1]); $lnk.WorkingDirectory = $PSScriptRoot; $lnk.Save()
}
Write-Host 'Done. Use the "ELKA AI Showroom" shortcut on the desktop.' -ForegroundColor Green
