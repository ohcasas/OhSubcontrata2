# Añade el botón «Compartir enlace de seguimiento» a cada petición de MisPeticionesScreen.tsx.
# Ejecutar desde la RAÍZ del proyecto (la carpeta que contiene apps\ y supabase\). Se puede repetir sin problema.
$f = "apps\mobile\src\screens\peticiones\MisPeticionesScreen.tsx"
if (-not (Test-Path $f)) { Write-Host "No encuentro $f. Entra en la carpeta raíz del proyecto." -ForegroundColor Red; return }
$t = [System.IO.File]::ReadAllText((Resolve-Path $f))
if ($t.Contains("CompartirSeguimiento")) { Write-Host "Ya estaba aplicado. No toco nada." -ForegroundColor Yellow; return }
$nl = if ($t.Contains("`r`n")) { "`r`n" } else { "`n" }
# 1) import
$ancla1 = "import SeguimientoObra, { BarraProgreso, pasoDeEstado } from '../../components/SeguimientoObra';"
if (-not $t.Contains($ancla1)) { Write-Host "No encuentro la línea de import de SeguimientoObra: no toco nada." -ForegroundColor Red; return }
$t = $t.Replace($ancla1, $ancla1 + $nl + "import CompartirSeguimiento from '../../components/CompartirSeguimiento';")
# 2) botón al final de cada tarjeta de la lista (antes de cerrar el Pressable de la tarjeta)
$patron = '(\{linea !== null && \(\s*<View className=\{`mt-2 pt-2 border-t border-border flex-row items-start gap-1\.5`\}>[\s\S]*?</View>\s*\)\})(\s*)(</Pressable>)'
$re = New-Object System.Text.RegularExpressions.Regex($patron)
if (-not $re.IsMatch($t)) { Write-Host "No encuentro el sitio de la tarjeta: no toco nada (avísame)." -ForegroundColor Red; return }
$t = $re.Replace($t, { param($m) $m.Groups[1].Value + $m.Groups[2].Value + "<CompartirSeguimiento obraId={p.id} />" + $m.Groups[2].Value + $m.Groups[3].Value }, 1)
[System.IO.File]::WriteAllText((Resolve-Path $f), $t, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Listo: botón añadido en MisPeticionesScreen.tsx. Ahora: cd apps\mobile ; npx tsc --noEmit" -ForegroundColor Green
