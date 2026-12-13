@echo off
chcp 65001 >nul
title IB Shalom Internacional - Controle de Vendas
cd /d "%~dp0"
echo Iniciando o Controle de Vendas da IB Shalom Internacional...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor.ps1" -AbrirNavegador
echo.
echo O servidor foi encerrado. Seus dados continuam salvos na pasta "dados".
pause
