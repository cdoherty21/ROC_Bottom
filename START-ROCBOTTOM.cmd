@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 goto python
py -3 studio.py
goto finish
:python
python studio.py
:finish
if errorlevel 1 pause

