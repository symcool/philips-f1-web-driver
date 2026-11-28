# Evnia Web Driver - dependency-free local server for Windows (PowerShell 5.1+).
# Serves the project folder on http://127.0.0.1:8765 and opens Chrome/Edge in
# app mode so the driver looks like a native window. No Node, no Python, no admin.
#
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 [-NoOpen] [-Port 8765]

param(
    [switch]$NoOpen,
    [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path   # ...\tools
$Root = Split-Path -Parent $Root                          # project root
$Root = [System.IO.Path]::GetFullPath($Root)

$StartPort = $Port
$MaxTries = 20

function Get-ContentType([string]$Path) {
    switch ([System.IO.Path]::GetExtension($Path).ToLowerInvariant()) {
        '.html' { 'text/html; charset=utf-8'; break }
        '.htm'  { 'text/html; charset=utf-8'; break }
        '.js'   { 'text/javascript; charset=utf-8'; break }
        '.css'  { 'text/css; charset=utf-8'; break }
        '.json' { 'application/json; charset=utf-8'; break }
        '.svg'  { 'image/svg+xml'; break }
        '.png'  { 'image/png'; break }
        '.jpg'  { 'image/jpeg'; break }
        '.jpeg' { 'image/jpeg'; break }
        '.webp' { 'image/webp'; break }
        '.ico'  { 'image/x-icon'; break }
        '.woff2'{ 'font/woff2'; break }
        '.md'   { 'text/markdown; charset=utf-8'; break }
        '.txt'  { 'text/plain; charset=utf-8'; break }
        default { 'application/octet-stream' }
    }
}

function Send-Response($Stream, [string]$Status, [string]$Type, [byte[]]$Body, [bool]$HeadOnly) {
    $len = 0
    if ($null -ne $Body) { $len = $Body.Length }
    $head = "HTTP/1.1 $Status`r`nContent-Type: $Type`r`nContent-Length: $len`r`nCache-Control: no-cache`r`nX-Content-Type-Options: nosniff`r`nConnection: close`r`n`r`n"
    $headBytes = [System.Text.Encoding]::ASCII.GetBytes($head)
    $Stream.Write($headBytes, 0, $headBytes.Length)
    if (-not $HeadOnly -and $len -gt 0) { $Stream.Write($Body, 0, $len) }
    $Stream.Flush()
}

function Get-BrowserPath {
    $candidates = @(
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    return $null
}

function Open-Driver([string]$Url) {
    $exe = Get-BrowserPath
    try {
        if ($exe) {
            Start-Process -FilePath $exe -ArgumentList "--app=$Url", '--window-size=1200,900' | Out-Null
        } else {
            Start-Process $Url | Out-Null
        }
    } catch {
        # fall back to the default handler
        try { Start-Process $Url | Out-Null } catch { }
    }
}

# --- pick a free port -------------------------------------------------------
$listener = $null
$port = 0
for ($p = $StartPort; $p -lt ($StartPort + $MaxTries); $p++) {
    try {
        $candidate = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
        $candidate.Start()
        $listener = $candidate
        $port = $p
        break
    } catch {
        $listener = $null
    }
}

if (-not $listener) {
    Write-Host ''
    Write-Host "  No free port between $StartPort and $($StartPort + $MaxTries - 1)." -ForegroundColor Red
    Write-Host '  Close whatever is using them and try again.'
    Write-Host ''
    Read-Host 'Press Enter to exit'
    exit 1
}

$url = "http://127.0.0.1:$port/"

Write-Host ''
Write-Host '  Evnia Web Driver  .  SPK9418' -ForegroundColor Green
Write-Host "  $url"
Write-Host '  Keep this window open. Press Ctrl+C to stop.'
Write-Host ''

if (-not $NoOpen) { Open-Driver $url }

# --- serve ------------------------------------------------------------------
while ($true) {
    $client = $null
    try {
        $client = $listener.AcceptTcpClient()
        $client.ReceiveTimeout = 5000
        $stream = $client.GetStream()
        $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)

        $requestLine = $reader.ReadLine()
        if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }

        # drain request headers
        while ($true) {
            $line = $reader.ReadLine()
            if ([string]::IsNullOrEmpty($line)) { break }
        }

        $parts = $requestLine.Split(' ')
        if ($parts.Length -lt 2) { continue }
        $method = $parts[0].ToUpperInvariant()
        $rawPath = $parts[1]
        $headOnly = ($method -eq 'HEAD')

        if ($method -ne 'GET' -and -not $headOnly) {
            Send-Response $stream '405 Method Not Allowed' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('405')) $false
            continue
        }

        $pathPart = $rawPath.Split('?')[0]
        $pathPart = [System.Uri]::UnescapeDataString($pathPart)
        if ($pathPart -eq '/' -or $pathPart -eq '') { $pathPart = '/index.html' }

        $full = [System.IO.Path]::GetFullPath((Join-Path $Root $pathPart.TrimStart('/').Replace('/', '\')))
        if (-not $full.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
            Send-Response $stream '403 Forbidden' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('403')) $headOnly
            continue
        }

        if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
            Send-Response $stream '404 Not Found' 'text/plain; charset=utf-8' ([System.Text.Encoding]::UTF8.GetBytes('404 ' + $pathPart)) $headOnly
            continue
        }

        $body = [System.IO.File]::ReadAllBytes($full)
        Send-Response $stream '200 OK' (Get-ContentType $full) $body $headOnly
    } catch {
        # browsers open speculative connections that send nothing - ignore them
    } finally {
        if ($client) { $client.Close() }
    }
}
