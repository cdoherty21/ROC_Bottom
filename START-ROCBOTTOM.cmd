@echo off
setlocal
cd /d "%~dp0"
if not defined ROC_WORLD_ROOT set "ROC_WORLD_ROOT=%~dp0data\world"
echo Local world storage: %ROC_WORLD_ROOT%
where py >nul 2>&1
if errorlevel 1 goto python
py -3 studio.py
goto finish
:python
python studio.py
:finish
if errorlevel 1 pause

