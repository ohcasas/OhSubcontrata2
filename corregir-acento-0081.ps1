# Corrige el texto del menu "Comision por obra" (se veia con caracteres raros). Ejecutalo desde la RAIZ del repo.
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$ruta = 'docs\panel\index.html'
$t = [System.IO.File]::ReadAllText($ruta, $utf8)
$malo = 'Comisi' + [char]0x00C3 + [char]0x00B3 + 'n por obra'
$bueno = 'Comisi&oacute;n por obra'
if (-not $t.Contains($malo)) { Write-Host "No hay nada que corregir en $ruta" -ForegroundColor Yellow; return }
$t = $t.Replace($malo, $bueno)
[System.IO.File]::WriteAllText($ruta, $t, $utf8)
Write-Host "OK  $ruta" -ForegroundColor Green
