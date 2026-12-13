param(
  [ValidateSet("codex", "claude", "antigravity", "project")]
  [string]$Target = "codex",
  [string]$ProjectDir = ""
)

$ErrorActionPreference = "Stop"
$srcSkills = Join-Path $PSScriptRoot "skills"

switch ($Target) {
  "codex" {
    $base = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE ".codex" }
    $dstRoot = Join-Path $base "skills"
  }
  "claude" {
    $dstRoot = Join-Path $env:USERPROFILE ".claude\skills"
  }
  "antigravity" {
    $dstRoot = Join-Path $env:USERPROFILE ".gemini\antigravity\skills"
  }
  "project" {
    if (-not $ProjectDir) { throw "Please specify -ProjectDir when using -Target project" }
    $dstRoot = Join-Path $ProjectDir ".agents\skills"
  }
}

New-Item -ItemType Directory -Force -Path $dstRoot | Out-Null
Get-ChildItem -Path $srcSkills -Directory | ForEach-Object {
  $dst = Join-Path $dstRoot $_.Name
  if (Test-Path $dst) { Remove-Item -Path $dst -Recurse -Force }
  Copy-Item -Path $_.FullName -Destination $dst -Recurse -Force
  Write-Host "Installed: $($_.Name) -> $dst"
}
Write-Host "`nDone! Restart or open a new chat in your AI client to use the installed skills."
