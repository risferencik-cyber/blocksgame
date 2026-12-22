Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'

function New-ArkadaIcon([int]$size, [string]$name) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  function Col([string]$hex) { return [System.Drawing.ColorTranslator]::FromHtml($hex) }
  $ink = Col '#120f26'; $cream = Col '#fff4d6'; $coral = Col '#ff5d73'; $coralHi = Col '#ff8b9c'
  $yellow = Col '#ffd447'; $cyan = Col '#35d6c4'; $violet = Col '#8b6cff'; $lime = Col '#8be05a'; $pink = Col '#ff8bb3'
  $u = [int]($size / 32)
  $script:iconG = $g
  $script:iconU = $u
  function Fill([int]$x, [int]$y, [int]$w, [int]$h, $col) {
    $br = New-Object System.Drawing.SolidBrush $col
    $script:iconG.FillRectangle($br, $x * $script:iconU, $y * $script:iconU, $w * $script:iconU, $h * $script:iconU)
    $br.Dispose()
  }
  Fill 0 0 32 32 $ink
  Fill 0 0 32 2 $violet; Fill 0 30 32 2 $violet; Fill 0 0 2 32 $cyan; Fill 30 0 2 32 $cyan
  foreach ($p in @(@(5,6),@(26,5),@(4,26),@(27,27),@(9,3),@(23,4))) { Fill $p[0] $p[1] 1 1 $yellow }
  Fill 8 27 17 2 (Col '#0a0816')
  # cabinet body
  Fill 7 5 16 22 $coral; Fill 7 5 16 1 $coralHi; Fill 7 5 1 18 $coralHi; Fill 22 5 1 18 (Col '#c73758')
  # marquee
  Fill 9 7 12 3 $yellow; Fill 9 9 12 1 (Col '#e5a92c'); Fill 11 8 2 2 $ink; Fill 15 8 3 2 $ink; Fill 20 8 2 2 $ink
  # screen
  Fill 8 11 14 8 $ink; Fill 9 12 12 6 $cyan; Fill 10 13 10 4 (Col '#0b1f35')
  Fill 11 16 3 1 $lime; Fill 13 15 1 2 $lime; Fill 14 14 3 1 $lime; Fill 16 13 1 1 $lime; Fill 18 15 1 1 $yellow; Fill 15 14 1 1 $cream
  # controls
  Fill 8 20 14 3 $ink; Fill 11 20 1 4 $yellow; Fill 10 21 3 1 $yellow; Fill 15 21 1 1 $cyan; Fill 17 21 1 1 $pink; Fill 18 21 1 1 $coral
  # feet
  Fill 9 25 3 3 $ink; Fill 19 25 3 3 $ink
  $g.Dispose()
  $out = Join-Path $PSScriptRoot "..\assets\icons\$name"
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

New-ArkadaIcon 512 'icon-512.png'
New-ArkadaIcon 192 'icon-192.png'
New-ArkadaIcon 180 'apple-touch-icon.png'
New-ArkadaIcon 32 'favicon-32.png'
Write-Output 'Ikony vytvoreny.'
