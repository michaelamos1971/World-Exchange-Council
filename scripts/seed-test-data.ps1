$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$node = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'

if (-not (Test-Path $node)) {
  $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCommand) { throw 'Node.js could not be found.' }
  $node = $nodeCommand.Source
}

$secureKey = Read-Host 'Paste the Supabase Secret key (input will be hidden)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
try {
  $env:SUPABASE_SERVICE_ROLE_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  Set-Location $project
  & $node 'scripts\seed-test-data.mjs'
  if ($LASTEXITCODE -ne 0) { throw 'The test data could not be created.' }
  Write-Host ''
  Write-Host 'Test data is ready.' -ForegroundColor Green
  Write-Host 'Emails: wec.test1@example.com through wec.test10@example.com'
  Write-Host 'Password: WecTest!2026'
} finally {
  $env:SUPABASE_SERVICE_ROLE_KEY = $null
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
}
