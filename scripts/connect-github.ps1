$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$tokenFile = Join-Path $taskRoot 'work/github-token.txt'
$vault = Join-Path $taskRoot '.credentials'
$vaultFile = Join-Path $vault 'github-publisher.dpapi'
if (-not (Test-Path -LiteralPath $tokenFile)) { throw '请先将 GitHub 发布令牌保存到 work/github-token.txt。' }
$publisherToken = (Get-Content -LiteralPath $tokenFile -Raw).Trim()
if ($publisherToken -notmatch '^github_pat_[A-Za-z0-9_]+$') { throw '文件应只包含 Fine-grained token，不要添加引号或说明文字。' }
$headers = @{ Authorization = "Bearer $publisherToken"; Accept = 'application/vnd.github+json'; 'X-GitHub-Api-Version' = '2022-11-28'; 'User-Agent' = 'Daily-Tasks-Publisher' }
try {
    $account = Invoke-RestMethod -Uri 'https://api.github.com/user' -Headers $headers -TimeoutSec 25
    $repository = Invoke-RestMethod -Uri 'https://api.github.com/repos/L-Poriaen/Daily-Tasks' -Headers $headers -TimeoutSec 25
} catch {
    $failureCode = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'network' }
    throw "GitHub credential verification failed (HTTP $failureCode). Temporary token file retained; no credential was printed."
}
if ($account.login -ne 'L-Poriaen' -or -not $repository.permissions.push) { throw '需要 L-Poriaen 账号以及 Daily-Tasks 仓库的 Contents 读写权限。' }
New-Item -ItemType Directory -Path $vault -Force | Out-Null
ConvertTo-SecureString -String $publisherToken -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $vaultFile -Encoding UTF8
$savedSecure = (Get-Content -LiteralPath $vaultFile -Raw).Trim() | ConvertTo-SecureString
if ($savedSecure.Length -ne $publisherToken.Length) { throw '加密凭据保存校验失败，临时文件已保留。' }
Remove-Item -LiteralPath $tokenFile
$publisherToken = $null
$headers = $null
Write-Output 'GitHub account verified: L-Poriaen. Publisher credential encrypted for the current Windows account; temporary token file removed.'
