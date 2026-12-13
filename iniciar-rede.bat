@echo off
chcp 65001 >nul
title IB Shalom Internacional - Controle de Vendas (Rede)
cd /d "%~dp0"
echo Iniciando o Controle de Vendas da IB Shalom Internacional (acesso pela rede)...
echo.
echo Se aparecer erro de permissao, execute este arquivo como Administrador
echo e rode uma vez no PowerShell (Administrador):
echo   netsh http add urlacl url=http://+:8787/ user=Todos
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor.ps1" -AbrirNavegador -Publico
echo.
echo O servidor foi encerrado. Seus dados continuam salvos na pasta "dados".
pause