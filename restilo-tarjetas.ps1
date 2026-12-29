# Restilo de tarjetas: las tarjetas blancas con borde (bg-surface + rounded-2xl + border-border)
# pasan a blanco translucido con borde blanco y sombra azul suave, como en el prediseno.
# Ejecutar desde la RAIZ del repo. No toca la base de datos ni nada fuera de apps/mobile/src.
# Es seguro repetirlo (si ya esta cambiado, no hace nada) y se puede deshacer con: git checkout -- apps/mobile/src
$ErrorActionPreference = 'Stop'
$raiz = Join-Path (Get-Location) 'apps/mobile/src'
if (-not (Test-Path $raiz)) { Write-Host 'Ejecuta este script desde la raiz del repo.'; exit 1 }

$evaluador = {
  param($m)
  $clases = $m.Groups[1].Value
  if ($clases -notmatch '(^|\s)bg-surface(\s|$)') { return $m.Value }
  if ($clases -notmatch '(^|\s)rounded-2xl(\s|$)') { return $m.Value }
  if ($clases -notmatch '(^|\s)border-border(\s|$)') { return $m.Value }
  $n = $clases -replace '(^|\s)bg-surface(\s|$)', '$1bg-white/90$2'
  $n = $n -replace '(^|\s)border-border(\s|$)', '$1border-white$2'
  if ($n -notmatch 'shadow-lg') { $n = $n + ' shadow-lg shadow-blue-700/20' }
  return 'className="' + $n + '"'
}

$cambiados = 0
Get-ChildItem -Path $raiz -Recurse -Include *.tsx | ForEach-Object {
  $texto = [System.IO.File]::ReadAllText($_.FullName)
  $nuevo = [regex]::Replace($texto, 'className="([^"]*)"', $evaluador)
  if ($nuevo -ne $texto) {
    [System.IO.File]::WriteAllText($_.FullName, $nuevo, (New-Object System.Text.UTF8Encoding($false)))
    $cambiados++
    Write-Host ('Cambiado: ' + $_.FullName.Substring($raiz.Length + 1))
  }
}
Write-Host ('Archivos cambiados: ' + $cambiados)
