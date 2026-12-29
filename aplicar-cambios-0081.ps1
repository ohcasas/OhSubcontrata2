# Anade al panel la seccion "Comision por obra" (menu, ruta y script). No se cambia nada existente.
# Ejecutalo desde la RAIZ del repo:   powershell -ExecutionPolicy Bypass -File .\aplicar-cambios-0081.ps1
$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$crlf = [string][char]13 + [string][char]10
$lf = [string][char]10
function NL([string]$t) { if ($t.Contains($crlf)) { return $crlf } else { return $lf } }
function Insertar([string]$ruta, [string]$patron, [string]$nuevaLinea, [string]$marcador, [bool]$antes) {
  if (-not (Test-Path $ruta)) { Write-Host "ERROR  No encuentro $ruta (estas en la raiz del repo?)" -ForegroundColor Red; return }
  $t = [System.IO.File]::ReadAllText($ruta, $utf8)
  if ($t.Contains($marcador)) { Write-Host "YA ESTA  $ruta  ($marcador)" -ForegroundColor Yellow; return }
  $nl = NL $t
  $rx = New-Object System.Text.RegularExpressions.Regex('(?m)^[^\r\n]*' + $patron + '[^\r\n]*')
  $m = $rx.Matches($t)
  if ($m.Count -ne 1) { Write-Host "ERROR  $ruta : esperaba 1 coincidencia de [$patron] y hay $($m.Count). No he tocado el archivo." -ForegroundColor Red; return }
  $nueva = $nuevaLinea.Replace($crlf, $lf).Replace($lf, $nl)
  if ($antes) { $t = $t.Insert($m[0].Index, $nueva + $nl) }
  else { $t = $t.Insert($m[0].Index + $m[0].Length, $nl + $nueva) }
  [System.IO.File]::WriteAllText($ruta, $t, $utf8)
  Write-Host "OK  $ruta  (+ $marcador)" -ForegroundColor Green
}
$panel = 'docs\panel\index.html'
$p1 = [regex]::Escape('data-nav="comisiones"')
$n1 = '      <a href="#/comision-obra" data-nav="comision-obra"><svg viewBox="0 0 24 24"><path d="M19 5L5 19M7 7h.01M17 17h.01"/></svg>Comisión por obra</a>'
Insertar $panel $p1 $n1 'data-nav="comision-obra"' $false
$p2 = [regex]::Escape("ruta === 'comisiones') await vistaComisiones(v);")
$n2 = "    else if (ruta === 'comision-obra') await vistaComisionObra(v);"
Insertar $panel $p2 $n2 "ruta === 'comision-obra'" $false
$p3 = [regex]::Escape('<script src="bolsa.js"></script>')
$n3 = '<script src="comision_obra.js"></script>'
Insertar $panel $p3 $n3 'src="comision_obra.js"' $false
Write-Host ''
Write-Host 'Hecho. Comprueba con: git diff --stat   (solo docs/panel/index.html con 3 lineas anadidas)'
