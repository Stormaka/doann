$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$example = Join-Path $root "backend/.env.example"
$target = Join-Path $root "backend/.env"

function Read-Secret([string]$Prompt) {
  $secure = Read-Host $Prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  }
}

$provider = (Read-Host "Chon LLM provider (gemini/openai, bo trong de dung fallback rubric)").Trim().ToLowerInvariant()
if ($provider -notin @('', 'gemini', 'openai')) {
  throw "LLM provider khong hop le. Chi chon gemini, openai hoac de trong."
}

$judge0Url = (Read-Host "Nhap JUDGE0_URL (bo trong neu chua co)").Trim()
$judge0ApiKey = (Read-Host "Nhap JUDGE0_API_KEY (bo trong neu khong can)").Trim()

$geminiKey = ''
$openaiKey = ''
if ($provider -eq 'gemini') {
  $geminiKey = Read-Secret "Nhap GEMINI_API_KEY moi (ky tu se duoc an, bo trong de dung rubric fallback)"
  if ([string]::IsNullOrWhiteSpace($geminiKey)) { $provider = '' }
} elseif ($provider -eq 'openai') {
  $openaiKey = Read-Secret "Nhap OPENAI_API_KEY moi (ky tu se duoc an, bo trong de dung rubric fallback)"
  if ([string]::IsNullOrWhiteSpace($openaiKey)) { $provider = '' }
}

$jwtSecret = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object {[char]$_})
$content = Get-Content $example -Raw
$content = $content -replace '(?m)^LLM_PROVIDER=.*$', "LLM_PROVIDER=$provider"
$content = $content -replace '(?m)^GEMINI_API_KEY=.*$', "GEMINI_API_KEY=$geminiKey"
$content = $content -replace '(?m)^OPENAI_API_KEY=.*$', "OPENAI_API_KEY=$openaiKey"
$content = $content -replace '(?m)^JUDGE0_URL=.*$', "JUDGE0_URL=$judge0Url"
$content = $content -replace '(?m)^JUDGE0_API_KEY=.*$', "JUDGE0_API_KEY=$judge0ApiKey"
$content = $content -replace '(?m)^JWT_SECRET=.*$', "JWT_SECRET=$jwtSecret"
Set-Content -Path $target -Value $content -Encoding UTF8
Write-Host "Da tao backend/.env. File nay da duoc .gitignore bao ve."
Write-Host "Neu provider hoac API key bo trong, he thong se chay rubric fallback minh bach."
Write-Host "Tiep theo: npm install; npm run dev trong backend va frontend."
