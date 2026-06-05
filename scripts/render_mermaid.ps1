# Render Mermaid diagrams to PNG and SVG using mermaid-cli.
# Run from repo root: powershell -ExecutionPolicy Bypass -File scripts\render_mermaid.ps1

param(
  [string]$InputDir = "docs\architecture\generated-graphs\database",
  [int]$Width = 2800,
  [int]$Height = 2000
)

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$diagramDir = Join-Path $repoRoot $InputDir

if (-not (Test-Path -LiteralPath $diagramDir)) {
  Write-Error "Missing $diagramDir. Run scripts\generate_db_mermaid.py first."
  exit 1
}

$mermaidFiles = Get-ChildItem -LiteralPath $diagramDir -Filter "*.mmd" -File
if (-not $mermaidFiles) {
  Write-Error "No .mmd files found in $diagramDir."
  exit 1
}

foreach ($mermaidFile in $mermaidFiles) {
  $pngPath = [System.IO.Path]::ChangeExtension($mermaidFile.FullName, ".png")
  $svgPath = [System.IO.Path]::ChangeExtension($mermaidFile.FullName, ".svg")
  npx -y @mermaid-js/mermaid-cli -i $mermaidFile.FullName -o $pngPath -w $Width -H $Height
  npx -y @mermaid-js/mermaid-cli -i $mermaidFile.FullName -o $svgPath -w $Width -H $Height
  Write-Host "Rendered $pngPath"
  Write-Host "Rendered $svgPath"
}
