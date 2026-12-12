<#
  ELKA AI - replace the generated 3D textures with real scanned CC0 materials from ambientCG.
  Licence: every ambientCG asset is CC0 1.0 (public domain, commercial use allowed, no attribution required).
  Run on the showroom computer (it needs internet):  powershell -ExecutionPolicy Bypass -File tools\fetch-cc0-textures.ps1
  For each ELKA material it searches ambientCG, shows the candidates, and downloads ONLY the one a manager confirms.
  The colour map is resized to 1024 px and saved over web\tex\<name>.jpg; the normal (OpenGL) and roughness maps go to
  <name>_n.jpg and <name>_r.jpg, and web\tex\maps.json tells the 3D view which maps exist. Originals are backed up first.
  Optional last step: one CC0 HDRI for reflections (env.jpg for the live view, env.hdr for Blender).
  A manifest (tools\textures-manifest.csv) records asset ID, source URL, licence and date for the licence register.
  Not tested on Windows yet: the build machine had no internet access. Check the first download visually.
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot; $tex = Join-Path $root 'web\tex'; $bak = Join-Path $root ('backups\tex-' + (Get-Date -Format 'yyyyMMdd-HHmm'))
$manifest = Join-Path $PSScriptRoot 'textures-manifest.csv'
New-Item -ItemType Directory -Force -Path $bak | Out-Null; Copy-Item (Join-Path $tex '*.jpg') $bak
# app texture file  ->  ambientCG search words
$slots = [ordered]@{ 'walnut'='walnut wood veneer'; 'oak'='oak wood'; 'ash'='ash wood'; 'fumed'='dark oak wood'; 'teak'='teak wood';
  'marble'='marble white'; 'quartz'='terrazzo fine'; 'granite'='granite dark'; 'travertine'='travertine'; 'porcelain'='concrete smooth';
  'floor'='wood floor'; 'plaster'='plaster wall'; 'linen'='fabric linen'; 'boucle'='fabric wool'; 'leather'='leather'; 'velvet'='fabric velvet' }
if (-not (Test-Path $manifest)) { 'slot,assetId,source,licence,date' | Out-File $manifest -Encoding utf8 }
foreach ($slot in $slots.Keys) {
  $q = [uri]::EscapeDataString($slots[$slot])
  try { $r = Invoke-RestMethod "https://ambientcg.com/api/v2/full_json?type=Material&q=$q&limit=5&include=downloadData" } catch { Write-Warning "Search failed for $slot : $_"; continue }
  $list = @($r.foundAssets); if (-not $list.Count) { Write-Host "No result for $slot"; continue }
  Write-Host "`n== $slot ==" ; for ($i = 0; $i -lt $list.Count; $i++) { Write-Host ("  [{0}] {1}  https://ambientcg.com/view?id={1}" -f $i, $list[$i].assetId) }
  $pick = Read-Host "Number to use for '$slot' (Enter = skip; open the link to look first)"; if ($pick -eq '') { continue }
  $a = $list[[int]$pick]; $dl = $a.downloadFolders.default.downloadFiletypeCategories.zip.downloads | Where-Object { $_.attribute -eq '1K-JPG' } | Select-Object -First 1
  if (-not $dl) { Write-Warning "No 1K-JPG download for $($a.assetId)"; continue }
  $zip = Join-Path $env:TEMP "$($a.assetId).zip"; Invoke-WebRequest $dl.fullDownloadPath -OutFile $zip
  $dir = Join-Path $env:TEMP $a.assetId; Expand-Archive $zip $dir -Force
  $col = Get-ChildItem $dir -Filter '*_Color.jpg' | Select-Object -First 1; if (-not $col) { Write-Warning "No colour map in $($a.assetId)"; continue }
  $img = [System.Drawing.Image]::FromFile($col.FullName); $bmp = New-Object System.Drawing.Bitmap 1024, 1024; $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($img, 0, 0, 1024, 1024); $img.Dispose()
  $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }; $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
  $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 85L
  $bmp.Save((Join-Path $tex "$slot.jpg"), $enc, $ep); $g.Dispose(); $bmp.Dispose()
  foreach ($pair in @(@('*_NormalGL.jpg', '_n'), @('*_Roughness.jpg', '_r'))) {
    $mf = Get-ChildItem $dir -Filter $pair[0] | Select-Object -First 1; if (-not $mf) { Write-Host "  (no $($pair[0]) in $($a.assetId))"; continue }
    $mi = [System.Drawing.Image]::FromFile($mf.FullName); $mb = New-Object System.Drawing.Bitmap 1024, 1024; $mg = [System.Drawing.Graphics]::FromImage($mb)
    $mg.InterpolationMode = 'HighQualityBicubic'; $mg.DrawImage($mi, 0, 0, 1024, 1024); $mi.Dispose(); $mb.Save((Join-Path $tex ($slot + $pair[1] + '.jpg')), $enc, $ep); $mg.Dispose(); $mb.Dispose()
  }
  "$slot,$($a.assetId),https://ambientcg.com/view?id=$($a.assetId),CC0 1.0,$(Get-Date -Format yyyy-MM-dd)" | Out-File $manifest -Append -Encoding utf8
  Write-Host "Saved $slot from $($a.assetId)"
}
# Optional HDRI (CC0, ambientCG). Not verified: the download attribute names below are assumptions; check the folder afterwards.
$h = Read-Host "`nAlso fetch one indoor HDRI for reflections? (y/N)"
if ($h -eq 'y') { try {
  $r = Invoke-RestMethod "https://ambientcg.com/api/v2/full_json?type=HDRI&q=indoor&limit=5&include=downloadData"; $list = @($r.foundAssets)
  for ($i = 0; $i -lt $list.Count; $i++) { Write-Host ("  [{0}] {1}  https://ambientcg.com/view?id={1}" -f $i, $list[$i].assetId) }
  $pick = Read-Host "Number (Enter = skip)"; if ($pick -ne '') { $a = $list[[int]$pick]; $cats = $a.downloadFolders.default.downloadFiletypeCategories
    $hdr = $cats.exr.downloads + $cats.hdr.downloads | Where-Object { $_.attribute -like '1K*' } | Select-Object -First 1
    $jpg = $cats.jpg.downloads + $cats.zip.downloads | Where-Object { $_.attribute -like '*TONEMAPPED*' } | Select-Object -First 1
    if ($hdr) { Invoke-WebRequest $hdr.fullDownloadPath -OutFile (Join-Path $tex 'env.hdr') }
    if ($jpg) { $tmpj = Join-Path $env:TEMP 'elka-env.jpg'; Invoke-WebRequest $jpg.fullDownloadPath -OutFile $tmpj; Copy-Item $tmpj (Join-Path $tex 'env.jpg') -Force }
    "env,$($a.assetId),https://ambientcg.com/view?id=$($a.assetId),CC0 1.0,$(Get-Date -Format yyyy-MM-dd)" | Out-File $manifest -Append -Encoding utf8 } } catch { Write-Warning "HDRI step failed: $_" } }
# maps.json: which scanned maps exist (the 3D view requests nothing that is not listed)
$m = [ordered]@{}; foreach ($slot in $slots.Keys) { $e = [ordered]@{}; if (Test-Path (Join-Path $tex "${slot}_n.jpg")) { $e.n = "tex/${slot}_n.jpg" }; if (Test-Path (Join-Path $tex "${slot}_r.jpg")) { $e.r = "tex/${slot}_r.jpg" }; if ($e.Count) { $m[$slot] = $e } }
if (Test-Path (Join-Path $tex 'env.jpg')) { $m.env = 'tex/env.jpg'; $m.envI = 1.0 }
$m | ConvertTo-Json -Depth 3 | Out-File (Join-Path $tex 'maps.json') -Encoding utf8
Write-Host "`nDone. Restart ELKA AI and open the 3D view. Originals are in $bak"
