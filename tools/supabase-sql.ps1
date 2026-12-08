# ============================================================
# SIR·TECH POS · Ejecutar SQL en Supabase desde PowerShell
#
# Uso:
#   powershell -ExecutionPolicy Bypass -File tools\supabase-sql.ps1 -File sql\28_cierre_ordenes.sql
#   powershell -ExecutionPolicy Bypass -File tools\supabase-sql.ps1 -Query "select now();"
#
# Token:
#   - Variable de entorno SUPABASE_ACCESS_TOKEN, o
#   - Archivo C:\Users\SIRtech\.sirtech\supabase_token.txt
#
# El token debe tener permiso Database (lectura y escritura)
# para el proyecto fdhehsylvogkrutzlood.
# ============================================================

param(
  [Parameter(Mandatory = $true, ParameterSetName = "File")]
  [string]$File,

  [Parameter(Mandatory = $true, ParameterSetName = "Query")]
  [string]$Query,

  [string]$ProjectRef = "fdhehsylvogkrutzlood",
  [string]$TokenFile = "$HOME\.sirtech\supabase_token.txt"
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

function Obtener-Token {
  if ($env:SUPABASE_ACCESS_TOKEN) {
    return $env:SUPABASE_ACCESS_TOKEN.Trim()
  }
  if (Test-Path $TokenFile) {
    $t = [System.IO.File]::ReadAllText($TokenFile).Trim()
    if ($t) { return $t }
  }
  throw "Falta el token de Supabase. Guardalo en $TokenFile o define SUPABASE_ACCESS_TOKEN."
}

$token = Obtener-Token
if (-not $token) {
  throw "El token de Supabase está vacío."
}

if ($PSCmdlet.ParameterSetName -eq "File") {
  $ruta = (Resolve-Path $File).Path
  $sql = [System.IO.File]::ReadAllText($ruta)
} else {
  $sql = $Query
}

# ConvertTo-Json serializa las propiedades extendidas que PowerShell le pone
# a los strings de Get-Content; forzamos un string plano.
$sql = [string]$sql

if (-not $sql -or -not $sql.Trim()) {
  throw "El SQL está vacío."
}

$body = @{ query = $sql } | ConvertTo-Json -Depth 5
$bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($body)
$headers = @{
  Authorization = "Bearer $token"
  "Content-Type" = "application/json; charset=utf-8"
}
$uri = "https://api.supabase.com/v1/projects/$ProjectRef/database/query"

try {
  $web = Invoke-WebRequest -Method Post -Uri $uri -Headers $headers -Body $bodyBytes -UseBasicParsing
  if ($web.RawContentStream) {
    $textoResp = [System.Text.Encoding]::UTF8.GetString($web.RawContentStream.ToArray()).Trim()
  } else {
    $textoResp = [string]$web.Content
  }
  if (-not $textoResp) {
    Write-Output "OK"
  } else {
    try {
      $resp = $textoResp | ConvertFrom-Json
      $resp | ConvertTo-Json -Depth 20
    } catch {
      Write-Output $textoResp
    }
  }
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
