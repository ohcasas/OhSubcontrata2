# Anade "Contactos web" al panel: enlace en el menu, el script y la ruta. Se puede ejecutar mas de una vez sin duplicar nada.
# Ejecutalo desde la carpeta raiz del proyecto (oh-casas-subcontratas), la que contiene la carpeta docs.
$f = Join-Path (Get-Location) "docs\panel\index.html"
if (-not (Test-Path $f)) { Write-Host "No encuentro docs\panel\index.html. Ejecuta esto desde la carpeta raiz del proyecto." -ForegroundColor Red; exit 1 }
$t = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
$cambios = 0

if ($t.Contains('src="contactos_web.js"')) { Write-Host "Script: ya estaba" } else {
  $a = '<script src="diario.js"></script>'
  if ($t.Contains($a)) { $t = $t.Replace($a, $a + "`n" + '<script src="contactos_web.js"></script>'); $cambios++; Write-Host "Script: anadido" } else { Write-Host "Script: NO encuentro diario.js (primero aplica el diario)" -ForegroundColor Red }
}
if ($t.Contains('data-nav="contactos-web"')) { Write-Host "Menu: ya estaba" } else {
  $a = '<a href="#/diario" data-nav="diario">'
  $nuevo = '<a href="#/contactos-web" data-nav="contactos-web"><svg viewBox="0 0 24 24"><path d="M3 7l9 6 9-6M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>Contactos web</a>' + "`n      "
  if ($t.Contains($a)) { $t = $t.Replace($a, $nuevo + $a); $cambios++; Write-Host "Menu: anadido" } else { Write-Host "Menu: NO encuentro el enlace Diario" -ForegroundColor Red }
}
if ($t.Contains("ruta === 'contactos-web'")) { Write-Host "Ruta: ya estaba" } else {
  $a = "else if (ruta === 'diario') await vistaDiario(v);"
  if ($t.Contains($a)) { $t = $t.Replace($a, "else if (ruta === 'contactos-web') await vistaContactosWeb(v);`n    " + $a); $cambios++; Write-Host "Ruta: anadida" } else { Write-Host "Ruta: NO encuentro la ruta diario" -ForegroundColor Red }
}
if ($cambios -gt 0) { [System.IO.File]::WriteAllText($f, $t, (New-Object System.Text.UTF8Encoding $false)); Write-Host "Hecho: $cambios cambio(s) guardados en docs\panel\index.html" -ForegroundColor Green } else { Write-Host "Sin cambios." }
