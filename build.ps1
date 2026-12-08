$d=Split-Path -Parent $MyInvocation.MyCommand.Path
$u=New-Object System.Text.UTF8Encoding($false)
$order="01_head.html","02_symbols.html","03_body.html","04_wasm.js","04b_core.js","04c_online.js","04d_auth.js","05a_game.js","05b_theme.js","05c_settings.js","05d_crcore.js","05e_creatures.js","06_puzdata.js","07_app2.js","08_views.js","09_online.js","10_profile.js","11_social.js","12_play.js","13_watch.js","14_gifs.js","15_staff.js","16_admin.js","99_tail.html"
$sb=New-Object System.Text.StringBuilder
foreach($f in $order){ $p=Join-Path $d "src\$f"; if(Test-Path $p){ [void]$sb.Append([IO.File]::ReadAllText($p,$u)); [void]$sb.Append("`n") } }
$html=$sb.ToString()
[IO.File]::WriteAllText((Join-Path $d "MateIQ.html"),$html,$u)
# Netlify / static-hosting output
$dist=Join-Path $d "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
[IO.File]::WriteAllText((Join-Path $dist "index.html"),$html,$u)
[IO.File]::WriteAllText((Join-Path $dist "_redirects"),"/*    /index.html    200`n",$u)
"built " + $sb.Length
