$ErrorActionPreference='Stop'
Compress-Archive -Path assets,index.html,manifest.webmanifest,sw.js -DestinationPath tools/web.zip -Force
& "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 /optimize+ /r:System.IO.Compression.dll /r:System.Windows.Forms.dll '/resource:tools\web.zip,web.zip' '/out:tools\Smeta.exe' 'tools\Launcher.cs'
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
Copy-Item -LiteralPath 'tools/Smeta.exe' -Destination 'Запустить.exe' -Force
Compress-Archive -Path Запустить.exe,Инструкция.txt,supabase -DestinationPath МояСмета.zip -Force
