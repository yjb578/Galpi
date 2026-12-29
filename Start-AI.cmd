@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer and try again.
  pause
  exit /b 1
)
echo Galpi - select an AI provider
echo 1. OpenAI API - usage charges may apply
echo 2. Ollama - an installed model is required
echo 3. Exit
choice /C 123 /N /M "Select 1, 2 or 3: "
if errorlevel 3 exit /b
if errorlevel 2 goto local
set "OLLAMA_MODEL="
powershell.exe -NoProfile -Command "if (-not $env:OPENAI_API_KEY) { $secret=Read-Host 'OpenAI API key (hidden)' -AsSecureString; $env:OPENAI_API_KEY=[System.Net.NetworkCredential]::new('', $secret).Password }; if ($env:OPENAI_API_KEY) {node server.cjs}"
goto end
:local
set "OPENAI_API_KEY="
set /p "OLLAMA_MODEL=Installed Ollama model name: "
if defined OLLAMA_MODEL node server.cjs
:end
pause
