@echo off
chcp 65001 >nul
set DATA=%date:~-4%%date:~3,2%%date:~0,2%_%time:~0,2%%time:~3,2%
set DATA=%DATA: =0%
set DEST=%~dp0backups-dados\backup_%DATA%
mkdir "%DEST%" 2>nul
xcopy "%~dp0dados\*" "%DEST%\" /E /I /Y >nul
echo Backup criado em: %DEST%
pause
