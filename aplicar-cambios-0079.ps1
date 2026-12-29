# Aplica pequenos cambios dentro de archivos que ya tienes (no se sobrescriben enteros):
#   1) App: pantalla de "documentacion pendiente" para candidatos sin verificar (RootNavigator, types, enlaces)
#   2) Panel de administracion: ANADE la seccion "Bolsa de empleo" (menu, ruta y script). No se cambia nada existente.
# Ejecutalo desde la RAIZ del repo:   powershell -ExecutionPolicy Bypass -File .\aplicar-cambios-0079.ps1
# Si algo no encaja, no toca el archivo y te lo dice. Se puede ejecutar mas de una vez.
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

# Sustituye un texto exacto (debe aparecer una sola vez) por otro
function Reemplazar([string]$ruta, [string]$viejo, [string]$nuevo, [string]$marcador) {
  if (-not (Test-Path $ruta)) { Write-Host "ERROR  No encuentro $ruta (estas en la raiz del repo?)" -ForegroundColor Red; return }
  $t = [System.IO.File]::ReadAllText($ruta, $utf8)
  if ($t.Contains($marcador)) { Write-Host "YA ESTA  $ruta  ($marcador)" -ForegroundColor Yellow; return }
  $n = ([regex]::Matches($t, [regex]::Escape($viejo))).Count
  if ($n -ne 1) { Write-Host "ERROR  $ruta : esperaba 1 coincidencia de [$viejo] y hay $n. No he tocado el archivo." -ForegroundColor Red; return }
  $nl = NL $t
  $nuevoNl = $nuevo.Replace($crlf, $lf).Replace($lf, $nl)
  $t = $t.Replace($viejo, $nuevoNl)
  [System.IO.File]::WriteAllText($ruta, $t, $utf8)
  Write-Host "OK  $ruta  (+ $marcador)" -ForegroundColor Green
}

# 1) App
$nav = 'apps\mobile\src\navigation\RootNavigator.tsx'
Insertar $nav ([regex]::Escape("import CandidatoAltaScreen")) "import CandidatoPendienteScreen from '../screens/seleccion/CandidatoPendienteScreen';" 'import CandidatoPendienteScreen' $true
$v1 = "  const [candidato, setCandidato] = useState<'si' | 'alta' | null>(null);"
$n1 = @'
  const [candidatoNota, setCandidatoNota] = useState<string | null>(null);
  const [candidato, setCandidato] = useState<'si' | 'pendiente' | 'alta' | null>(null);
'@
Reemplazar $nav $v1 $n1.TrimEnd() 'setCandidatoNota] = useState'

$v2 = "            setCandidato('si');"
$n2 = @'
            setCandidato(cand.verificacion === 'verificado' ? 'si' : 'pendiente');
            setCandidatoNota(cand.verificacion === 'rechazado' ? cand.verificacion_nota : null);
'@
Reemplazar $nav $v2 $n2.TrimEnd() "cand.verificacion === 'verificado'"

$v3 = "        ) : candidato === 'si' ? ("
$n3 = @'
        ) : candidato === 'pendiente' ? (
          <Stack.Screen name="CandidatoPendiente">
            {() => <CandidatoPendienteScreen nota={candidatoNota} onComprobar={() => setRecargas((n) => n + 1)} />}
          </Stack.Screen>
        ) : candidato === 'si' ? (
'@
Reemplazar $nav $v3 $n3.TrimEnd() 'name="CandidatoPendiente"'

Insertar 'apps\mobile\src\navigation\types.ts' ([regex]::Escape('CandidatoAlta: undefined;')) '  CandidatoPendiente: undefined;' 'CandidatoPendiente: undefined' $false

$enl = 'apps\mobile\src\constants\enlaces.ts'
if (Test-Path $enl) {
  $te = [System.IO.File]::ReadAllText($enl, $utf8)
  if ($te.Contains('EMAIL_DOCUMENTACION')) { Write-Host "YA ESTA  $enl  (EMAIL_DOCUMENTACION)" -ForegroundColor Yellow }
  else {
    $nle = NL $te
    $add = $nle + '/** Correo al que los candidatos envian su documentacion en PDF para verificarla (un unico sitio por si cambia). */' + $nle + "export const EMAIL_DOCUMENTACION = 'contacto3b@3bconecta.com';" + $nle
    [System.IO.File]::WriteAllText($enl, $te.TrimEnd() + $nle + $add, $utf8)
    Write-Host "OK  $enl  (+ EMAIL_DOCUMENTACION)" -ForegroundColor Green
  }
} else { Write-Host "ERROR  No encuentro $enl" -ForegroundColor Red }

# 2) Panel de administracion (solo se ANADE; no se cambia nada existente)
$panel = 'docs\panel\index.html'
$p3 = [regex]::Escape('data-nav="contratos"')
$n3 = '      <a href="#/bolsa" data-nav="bolsa"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>Bolsa de empleo</a>'
Insertar $panel $p3 $n3 'data-nav="bolsa"' $false

$p4 = [regex]::Escape("ruta === 'contratos') await vistaContratos(v);")
$n4 = "    else if (ruta === 'bolsa') await vistaBolsa(v);"
Insertar $panel $p4 $n4 "ruta === 'bolsa'" $false

$p5 = [regex]::Escape('<script src="contratos.js"></script>')
$n5 = '<script src="bolsa.js"></script>'
Insertar $panel $p5 $n5 'src="bolsa.js"' $false

Write-Host ''
Write-Host 'Hecho. Ahora: git diff --stat   (deben salir RootNavigator.tsx, types.ts, enlaces.ts y docs/panel/index.html con pocas lineas)'
