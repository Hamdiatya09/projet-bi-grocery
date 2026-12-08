@echo off
title Demarrer PostgreSQL (arriere-plan)
rem Demarre PostgreSQL dans une console cachee : fermer cette fenetre ne l'arrete pas.
rem Le journal est place hors du dossier de donnees (evite l'erreur "sharing violation").
powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath 'C:\Program Files\PostgreSQL\15\bin\pg_ctl.exe' -ArgumentList '-D','%USERPROFILE%\pgdata15','-l','%USERPROFILE%\pg_serveur.log','start'"
echo PostgreSQL demarre en arriere-plan. Attends environ 40 secondes, puis tu peux fermer cette fenetre.
pause
