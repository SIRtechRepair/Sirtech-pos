# ============================================================
# SIR·TECH POS · Exportar base de precios para Meta Business Agent
#
# Genera en /export:
#   reparaciones_detalle_meta.csv
#   reparaciones_precios_meta.csv
#   accesorios_detalle_meta.csv
#   accesorios_precios_meta.csv
#   LEEME_Meta_Business_Agent.txt
#   Base_Precios_SIR_TECH.zip
#
# Uso:
#   powershell -ExecutionPolicy Bypass -File tools\export-meta.ps1
# ============================================================

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$Root = Split-Path -Parent $PSScriptRoot
$SqlDir = Join-Path $PSScriptRoot "sql"
$OutDir = Join-Path $Root "export"
$ProjectRef = "fdhehsylvogkrutzlood"
$TokenFile = "$HOME\.sirtech\supabase_token.txt"

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$token = $env:SUPABASE_ACCESS_TOKEN
if (-not $token -and (Test-Path $TokenFile)) {
  $token = [System.IO.File]::ReadAllText($TokenFile).Trim()
}
if (-not $token) {
  throw "Falta el token de Supabase. Guardalo en $TokenFile o define SUPABASE_ACCESS_TOKEN."
}

$uri = "https://api.supabase.com/v1/projects/$ProjectRef/database/query"
$headers = @{
  Authorization = "Bearer $token"
  "Content-Type" = "application/json; charset=utf-8"
}

function Invoke-SupabaseQuery {
  param([Parameter(Mandatory = $true)][string]$Sql)

  $body = @{ query = $Sql } | ConvertTo-Json -Depth 5
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)

  try {
    $web = Invoke-WebRequest -Method Post -Uri $uri -Headers $headers -Body $bytes -UseBasicParsing
    if ($web.RawContentStream) {
      $texto = [System.Text.Encoding]::UTF8.GetString($web.RawContentStream.ToArray()).Trim()
    } else {
      $texto = [string]$web.Content
    }
    if (-not $texto) { return @() }
    return @($texto | ConvertFrom-Json)
  } catch {
    $detalle = $_.Exception.Message
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
      $detalle = $_.ErrorDetails.Message
    } elseif ($_.Exception.Response) {
      try {
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $detalle = $reader.ReadToEnd()
      } catch { }
    }
    throw "Error de Supabase: $detalle"
  }
}

function Exportar-Csv {
  param(
    [Parameter(Mandatory = $true)][string]$SqlFile,
    [Parameter(Mandatory = $true)][string]$CsvFile
  )

  $sql = [System.IO.File]::ReadAllText($SqlFile)
  $rows = Invoke-SupabaseQuery -Sql $sql
  $path = Join-Path $OutDir $CsvFile

  if (-not $rows -or $rows.Count -eq 0) {
    "sin_datos" | Set-Content -Path $path -Encoding UTF8
    return 0
  }

  $rows | Export-Csv -Path $path -NoTypeInformation -Encoding UTF8
  return $rows.Count
}

Write-Output "Generando archivos..."

$nRepDetalle = Exportar-Csv `
  -SqlFile (Join-Path $SqlDir "export_reparaciones_detalle.sql") `
  -CsvFile "reparaciones_detalle_meta.csv"

$nRepPrecios = Exportar-Csv `
  -SqlFile (Join-Path $SqlDir "export_reparaciones_consolidado.sql") `
  -CsvFile "reparaciones_precios_meta.csv"

$nAccDetalle = Exportar-Csv `
  -SqlFile (Join-Path $SqlDir "export_accesorios_detalle.sql") `
  -CsvFile "accesorios_detalle_meta.csv"

$nAccPrecios = Exportar-Csv `
  -SqlFile (Join-Path $SqlDir "export_accesorios_consolidado.sql") `
  -CsvFile "accesorios_precios_meta.csv"

$leeme = @'
BASE DE PRECIOS SIR·TECH PARA META BUSINESS AGENT
=================================================

Moneda: COP (pesos colombianos).
Los precios son valores sin separadores de miles para que la IA y la hoja de cálculo los lean como números.

ARCHIVOS
--------
1. reparaciones_precios_meta.csv
   Es la base recomendada para que el agente responda precios de reparaciones.
   Una fila por combinación de equipo + reparación.
   Incluye veces cobradas, precio mínimo, máximo, promedio y último precio.

2. reparaciones_detalle_meta.csv
   Es el detalle completo de las reparaciones entregadas.
   Una fila por servicio cobrado, con orden, fecha, equipo, reparación y precio.
   Sirve para revisar casos puntuales o para entrenar con ejemplos reales.

3. accesorios_precios_meta.csv
   Es la base recomendada para que el agente responda precios de accesorios.
   Una fila por producto, con veces vendidas, precio mínimo, máximo, promedio y último precio.

4. accesorios_detalle_meta.csv
   Es el detalle completo de los accesorios vendidos.
   Una fila por producto vendido, con venta, fecha, producto, categoría y precio.

5. Reparaciones_SIR_TECH.xlsx
   Versión Excel con dos hojas: Precios y Detalle.
   Es la presentación más cómoda para subir a Meta Business Agent.

6. Accesorios_SIR_TECH.xlsx
   Versión Excel con dos hojas: Precios y Detalle.

CRITERIOS DE LIMPIEZA
---------------------
- Reparaciones: solo órdenes ENTREGADAS y líneas con precio mayor a 0.
- Accesorios: solo ventas no canceladas y líneas con precio mayor a 0.
- No se incluyen nombres, teléfonos ni datos personales de clientes.
- Se excluyeron líneas de garantía, cortesías, préstamos, empeños, ventas de accesorios dentro de reparaciones y registros genéricos sin descripción de reparación.
- Los equipos genéricos se marcan como "GENERICO" cuando el registro original no traía modelo.
- Si un precio tiene un rango amplio, es porque depende del modelo, la calidad del repuesto o el diagnóstico. La IA debe usar el mínimo, el máximo y el promedio, y pedir el modelo exacto antes de cotizar.

CÓMO SUBIRLO A META BUSINESS AGENT
----------------------------------
- Sube preferentemente Reparaciones_SIR_TECH.xlsx y Accesorios_SIR_TECH.xlsx: cada uno tiene la hoja Precios y la hoja Detalle.
- Si Meta solo acepta CSV, sube reparaciones_precios_meta.csv y accesorios_precios_meta.csv.
- Si Meta permite varios archivos, agrega también los dos archivos de detalle.
- Si Meta pide un solo documento, sube el ZIP completo.
- Después de subirlos, pregúntale al agente por un equipo y una reparación para comprobar que está leyendo la tabla correcta.

Generado automáticamente por SIR·TECH POS.
'@

$leemePath = Join-Path $OutDir "LEEME_Meta_Business_Agent.txt"
$leeme | Set-Content -Path $leemePath -Encoding UTF8

# Generar los Excel con las hojas Precios y Detalle.
$xlsxScript = Join-Path $PSScriptRoot "export-meta-xlsx.ps1"
try {
  & $xlsxScript
} catch {
  Write-Output "No se pudo generar Excel: $($_.Exception.Message)"
}

$zipPath = Join-Path $OutDir "Base_Precios_SIR_TECH.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
$files = Get-ChildItem $OutDir -File |
  Where-Object { $_.Name -ne "Base_Precios_SIR_TECH.zip" } |
  Select-Object -ExpandProperty FullName
Compress-Archive -Path $files -DestinationPath $zipPath -Force

Write-Output ""
Write-Output "Reparaciones detalle: $nRepDetalle filas"
Write-Output "Reparaciones precios: $nRepPrecios filas"
Write-Output "Accesorios detalle:   $nAccDetalle filas"
Write-Output "Accesorios precios:   $nAccPrecios filas"
Write-Output ""
Write-Output "Carpeta: $OutDir"
Write-Output "ZIP:     $zipPath"
