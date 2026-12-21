param([switch]$JsOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
New-Item -Force -ItemType Directory -Path build | Out-Null
function Assert-BuildExit { if ($LASTEXITCODE -ne 0) {throw "Build failed ($LASTEXITCODE)"} }
if (!$JsOnly) {
    $clang = if ($env:EMSDK) { Join-Path $env:EMSDK 'upstream\bin\clang++.exe' } else { '..\Life\build\emsdk\upstream\bin\clang++.exe' }
    & $clang --target=wasm32 -O3 -std=c++17 -ffreestanding -fno-exceptions -nostdlib -c src/atmosphere.cpp -o build/atmosphere.o
    Assert-BuildExit
    foreach($module in 'camera_spring','ballistic','drag') {
        rustc --edition 2021 --crate-type lib --emit=obj -C panic=abort -C opt-level=3 --target wasm32-unknown-emscripten "./Engine/Physics/$module.rs" -o "build/$module.o"
        Assert-BuildExit
    }
    $hostName = (rustc -vV | Select-String '^host: ').ToString().Substring(6)
    $lld = Join-Path (rustc --print sysroot) "lib\rustlib\$hostName\bin\rust-lld.exe"
    & $lld -flavor wasm --no-entry --strip-all --export=weather --export=density --export=plume --export=advance --export=spring_velocity --export=ballistic --export=impact_time --export=drag_step build/atmosphere.o build/camera_spring.o build/ballistic.o build/drag.o -o build/core.wasm
    Assert-BuildExit
}
node pack.cjs
Assert-BuildExit
