param(
  [string]$Host = "localhost",
  [string]$Port = "3306",
  [string]$User = "root",
  [string]$Database = "justbrb",
  [string]$OutDir = "backups"
)

if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir | Out-Null
}

$Timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$OutFile = Join-Path $OutDir "justbrb-$Timestamp.sql"

Write-Host "Creating MySQL backup at $OutFile ..."
mysqldump -h $Host -P $Port -u $User -p --single-transaction --routines --triggers $Database | Out-File -Encoding utf8 $OutFile
Write-Host "Backup complete."
