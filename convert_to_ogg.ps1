$BaseDir = "."
$OggQuality = 6


$FfmpegPath = "D:\ffmpeg\bin\ffmpeg.exe"


Write-Host "Iniciando conversión en $BaseDir..."
Write-Host "Usando ffmpeg desde: $FfmpegPath"

if (-not (Test-Path $FfmpegPath)) {
    Write-Error "¡Error! No se encontró 'ffmpeg.exe' en la ruta: $FfmpegPath"
    Write-Error "Por favor, verifica que 'ffmpeg.exe' exista en esa ubicación."
    Read-Host "Presiona Enter para salir"
    return
}

Write-Host "ffmpeg encontrado. Buscando archivos .mp3..."

Get-ChildItem -Path $BaseDir -Filter "*.mp3" -Recurse | ForEach-Object {
    
    $mp3file = $PSItem

    $oggfile = [System.IO.Path]::ChangeExtension($mp3file.FullName, ".ogg")

    Write-Host "Convirtiendo: $($mp3file.FullName)"

    & $FfmpegPath -i $mp3file.FullName -q:a $OggQuality -n $oggfile
}

Write-Host "---"
Write-Host "¡Conversión completada!"
Read-Host "Presiona Enter para cerrar esta ventana."