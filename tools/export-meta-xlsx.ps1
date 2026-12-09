# ============================================================
# SIR·TECH POS · Convertir los CSV de precios a Excel
#
# Genera:
#   export\Reparaciones_SIR_TECH.xlsx
#   export\Accesorios_SIR_TECH.xlsx
#
# Requiere Microsoft Excel instalado.
# ============================================================

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $Root "export"

function Write-CsvToSheet {
  param(
    [Parameter(Mandatory = $true)]$Sheet,
    [Parameter(Mandatory = $true)][string]$CsvPath
  )

  $rows = @(Import-Csv -Path $CsvPath -Encoding UTF8)
  if ($rows.Count -eq 0) { return }

  $headers = @($rows[0].PSObject.Properties.Name)
  $rowCount = $rows.Count + 1
  $colCount = $headers.Count
  $data = New-Object 'object[,]' $rowCount, $colCount

  for ($c = 0; $c -lt $colCount; $c++) {
    $data[0, $c] = $headers[$c]
  }

  for ($r = 0; $r -lt $rows.Count; $r++) {
    $row = $rows[$r]
    for ($c = 0; $c -lt $colCount; $c++) {
      $name = $headers[$c]
      $value = $row.$name

      if ($name -match 'precio|veces|cantidad|orden|venta') {
        $num = 0.0
        if ([double]::TryParse([string]$value, [System.Globalization.NumberStyles]::Any,
              [System.Globalization.CultureInfo]::InvariantCulture, [ref]$num)) {
          $data[($r + 1), $c] = $num
        } else {
          $data[($r + 1), $c] = $value
        }
      } else {
        $data[($r + 1), $c] = $value
      }
    }
  }

  $range = $Sheet.Range($Sheet.Cells.Item(1, 1), $Sheet.Cells.Item($rowCount, $colCount))
  $range.Value2 = $data

  $header = $Sheet.Range($Sheet.Cells.Item(1, 1), $Sheet.Cells.Item(1, $colCount))
  $header.Font.Bold = $true
  $header.Font.Color = 16777215
  $header.Interior.Color = 3355443
  $header.HorizontalAlignment = -4108
  $Sheet.Rows.Item(1).RowHeight = 24

  $range.AutoFilter() | Out-Null

  $Sheet.Columns.AutoFit() | Out-Null
  foreach ($col in $Sheet.Columns) {
    if ($col.ColumnWidth -gt 48) { $col.ColumnWidth = 48 }
  }

  for ($c = 0; $c -lt $colCount; $c++) {
    if ($headers[$c] -match 'precio') {
      $Sheet.Columns.Item($c + 1).NumberFormat = '#,##0'
    }
  }

  $Sheet.Activate()
  $Sheet.Application.ActiveWindow.SplitRow = 1
  $Sheet.Application.ActiveWindow.FreezePanes = $true
  $Sheet.Range("A1").Select() | Out-Null
}

function New-Book {
  param([string]$Name)
  $wb = $Excel.Workbooks.Add()
  while ($wb.Worksheets.Count -gt 1) {
    $wb.Worksheets.Item($wb.Worksheets.Count).Delete()
  }
  $wb.Worksheets.Item(1).Name = $Name
  return $wb
}

if (-not (Test-Path (Join-Path $OutDir "reparaciones_precios_meta.csv"))) {
  throw "Faltan los CSV. Ejecuta primero tools\export-meta.ps1."
}

$Excel = New-Object -ComObject Excel.Application
$Excel.Visible = $false
$Excel.DisplayAlerts = $false
$Excel.ScreenUpdating = $false

try {
  # Reparaciones
  $wb = New-Book -Name "Precios"
  Write-CsvToSheet -Sheet $wb.Worksheets.Item(1) -CsvPath (Join-Path $OutDir "reparaciones_precios_meta.csv")

  $ws2 = $wb.Worksheets.Add([System.Reflection.Missing]::Value, $wb.Worksheets.Item($wb.Worksheets.Count))
  $ws2.Name = "Detalle"
  Write-CsvToSheet -Sheet $ws2 -CsvPath (Join-Path $OutDir "reparaciones_detalle_meta.csv")

  $repPath = Join-Path $OutDir "Reparaciones_SIR_TECH.xlsx"
  if (Test-Path $repPath) { Remove-Item $repPath -Force }
  $wb.SaveAs($repPath, 51)
  $wb.Close($false)

  # Accesorios
  $wb = New-Book -Name "Precios"
  Write-CsvToSheet -Sheet $wb.Worksheets.Item(1) -CsvPath (Join-Path $OutDir "accesorios_precios_meta.csv")

  $ws2 = $wb.Worksheets.Add([System.Reflection.Missing]::Value, $wb.Worksheets.Item($wb.Worksheets.Count))
  $ws2.Name = "Detalle"
  Write-CsvToSheet -Sheet $ws2 -CsvPath (Join-Path $OutDir "accesorios_detalle_meta.csv")

  $accPath = Join-Path $OutDir "Accesorios_SIR_TECH.xlsx"
  if (Test-Path $accPath) { Remove-Item $accPath -Force }
  $wb.SaveAs($accPath, 51)
  $wb.Close($false)

  Write-Output "Excel generado:"
  Write-Output "  $repPath"
  Write-Output "  $accPath"
} finally {
  $Excel.ScreenUpdating = $true
  $Excel.Quit()
  [System.Runtime.Interopservices.Marshal]::ReleaseComObject($Excel) | Out-Null
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
