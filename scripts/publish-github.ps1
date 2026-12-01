param([string]$Apk = '', [string]$Notes = '', [switch]$Replace, [switch]$SourceOnly)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$vaultFile = Join-Path $taskRoot '.credentials/github-publisher.dpapi'
if (-not (Test-Path -LiteralPath $vaultFile)) { throw '请先运行 scripts/connect-github.ps1 连接 GitHub。' }
$secure = (Get-Content -LiteralPath $vaultFile -Raw).Trim() | ConvertTo-SecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:DAILY_TASKS_GITHUB_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $python = 'C:/Users/DELL/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
    if (-not (Test-Path -LiteralPath $python)) { $python = 'python' }
    $arguments = @((Join-Path $PSScriptRoot 'publish_github.py'))
    if ($Apk) { $arguments += @('--apk', $Apk) }
    if ($Notes) { $arguments += @('--notes', $Notes) }
    if ($Replace) { $arguments += '--replace' }
    if ($SourceOnly) { $arguments += '--source-only' }
    & $python @arguments
    if ($LASTEXITCODE -ne 0) { throw '发布尚未完成；草稿和已上传资源会保留，可以重试。' }
} finally {
    $env:DAILY_TASKS_GITHUB_TOKEN = $null
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
}
