# VideoLens setup for Windows x64.
# Downloads the video tools into bin\, verifies their checksums and runs the test.
# Nothing is installed outside this folder (npm keeps its usual download cache).
param(
    [switch]$Whisper,  # also set up offline transcription
    [switch]$Force     # download tools again, for example to update them
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'  # the progress bar slows downloads badly in Windows PowerShell
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$root = $PSScriptRoot
$bin = Join-Path $root 'bin'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('videolens-setup-' + [guid]::NewGuid().ToString('N'))

function Save-File($url, $name) {
    $path = Join-Path $temp $name
    Write-Host "  downloading $name"
    Invoke-WebRequest -Uri $url -OutFile $path -UseBasicParsing
    return $path
}

function Get-Text($url) {
    return [IO.File]::ReadAllText((Save-File $url ('checksum-' + [guid]::NewGuid().ToString('N') + '.txt')))
}

function Assert-Hash($path, $expected) {
    $actual = (Get-FileHash -Path $path -Algorithm SHA256).Hash
    if (-not $expected -or $actual -ne $expected) {
        throw "Checksum mismatch for $(Split-Path $path -Leaf). Nothing was installed from it. Run the script again."
    }
}

function Test-Missing($names) {
    if ($Force) { return $true }
    foreach ($n in $names) { if (-not (Test-Path (Join-Path $bin $n))) { return $true } }
    return $false
}

if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'VideoLens setup supports 64-bit x64 Windows only.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Node.js was not found. Install Node.js 24 from https://nodejs.org, open a new PowerShell window and run this again.'
}
$nodeVersion = (node --version).TrimStart('v')
if ([int]$nodeVersion.Split('.')[0] -lt 24) { throw "Node.js $nodeVersion is too old. Install Node.js 24 from https://nodejs.org." }

Push-Location $root
try {
    New-Item -ItemType Directory -Force -Path $bin, (Join-Path $root 'inbox'), $temp | Out-Null

    Write-Host 'Installing packages...'
    npm.cmd ci --ignore-scripts
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. See the messages above.' }

    if (Test-Missing 'yt-dlp.exe') {
        Write-Host 'Getting yt-dlp...'
        $base = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download'
        $file = Save-File "$base/yt-dlp.exe" 'yt-dlp.exe'
        $sums = Get-Text "$base/SHA2-256SUMS"
        $match = [regex]::Match($sums, '(?m)^([0-9a-fA-F]{64})\s+yt-dlp\.exe\s*$')
        Assert-Hash $file $match.Groups[1].Value
        Copy-Item $file $bin -Force
    }

    if (Test-Missing 'ffmpeg.exe', 'ffprobe.exe') {
        Write-Host 'Getting FFmpeg (about 120 MB)...'
        $url = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip'
        $zip = Save-File $url 'ffmpeg.zip'
        Assert-Hash $zip (Get-Text "$url.sha256").Trim()
        $out = Join-Path $temp 'ffmpeg'
        Expand-Archive -Path $zip -DestinationPath $out
        foreach ($name in 'ffmpeg.exe', 'ffprobe.exe') {
            $found = Get-ChildItem -Path $out -Recurse -Filter $name | Select-Object -First 1
            if (-not $found) { throw "$name was not in the FFmpeg download." }
            Copy-Item $found.FullName $bin -Force
        }
    }

    if ($Whisper) {
        if (Test-Missing 'whisper-cli.exe') {
            Write-Host 'Getting Whisper.cpp 1.9.5...'
            $zip = Save-File 'https://github.com/ggml-org/whisper.cpp/releases/download/b5454/whisper-bin-x64.zip' 'whisper.zip'
            Assert-Hash $zip '6ba69e3482d7826214f90a6a9c84ca07782aec1e1d0c6a7c30c994fd5d816ccb'
            $out = Join-Path $temp 'whisper'
            Expand-Archive -Path $zip -DestinationPath $out
            $cli = Get-ChildItem -Path $out -Recurse -Filter 'whisper-cli.exe' | Select-Object -First 1
            if (-not $cli) { throw 'whisper-cli.exe was not in the Whisper download.' }
            Copy-Item (Join-Path $cli.DirectoryName '*.dll') $bin -Force
            Copy-Item $cli.FullName $bin -Force
        }
        if (Test-Missing 'ggml-base.bin') {
            Write-Host 'Getting the Whisper model (about 60 MB)...'
            $file = Save-File 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin' 'ggml-base.bin'
            Assert-Hash $file '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898'
            Copy-Item $file $bin -Force
        }
    }

    Write-Host 'Testing...'
    npm.cmd test
    if ($LASTEXITCODE -ne 0) { throw 'The test failed. See the messages above.' }

    $server = Join-Path $root 'server.mjs'
    Write-Host ''
    Write-Host 'VideoLens is ready. Keep this folder where it is, then run the line for your client:' -ForegroundColor Green
    Write-Host "  codex mcp add videolens -- node `"$server`""
    Write-Host "  claude mcp add --scope user videolens -- node `"$server`""
    Write-Host '  Other clients: see mcp.example.json and use this path:' $server
}
finally {
    Pop-Location
    if (Test-Path $temp) { Remove-Item -Path $temp -Recurse -Force }
}
