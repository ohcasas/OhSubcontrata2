# Aplica pequenos cambios dentro de archivos que ya tienes (no se sobrescriben enteros):
#   Conecta la pantalla de "actualiza la app" en RootNavigator.tsx (solo se ANADEN lineas).
# Ejecutalo desde la RAIZ del repo:   powershell -ExecutionPolicy Bypass -File .\aplicar-cambios-0080.ps1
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

$nav = 'apps\mobile\src\navigation\RootNavigator.tsx'

$a1 = @'
import { ActualizarAppScreen, AvisoActualizacion } from '../screens/ActualizarAppScreen';
import { comprobarVersionApp, type EstadoVersion } from '../services/versionApp';
'@
Insertar $nav ([regex]::Escape('import CandidatoPendienteScreen')) $a1.TrimEnd() 'import { ActualizarAppScreen' $true

$a2 = @'
  const [version, setVersion] = useState<EstadoVersion>({ nivel: 'ok', urlTienda: null, mensaje: null });
  const [avisoCerrado, setAvisoCerrado] = useState(false);
  useEffect(() => {
    comprobarVersionApp().then(setVersion);
  }, []);
'@
Insertar $nav ([regex]::Escape('const [candidatoNota, setCandidatoNota]')) $a2.TrimEnd() 'comprobarVersionApp().then' $true

$a3 = @'
  // Version de la app demasiado antigua: nada de lo demas se ensena hasta actualizar.
  if (version.nivel === 'obligatoria') {
    return <ActualizarAppScreen urlTienda={version.urlTienda} mensaje={version.mensaje} />;
  }

'@
Insertar $nav ([regex]::Escape('if (cargando || (session !== null && estadoCuenta === null)) {')) $a3.TrimEnd() "version.nivel === 'obligatoria'" $true

$a4 = @'
      {version.nivel === 'recomendada' && !avisoCerrado && (
        <AvisoActualizacion urlTienda={version.urlTienda} mensaje={version.mensaje} onCerrar={() => setAvisoCerrado(true)} />
      )}
'@
Insertar $nav ([regex]::Escape('</NavigationContainer>')) $a4.TrimEnd() 'AvisoActualizacion urlTienda' $true

Write-Host ''
Write-Host 'Hecho. Ahora: git diff --stat   (debe salir RootNavigator.tsx con pocas lineas)'
