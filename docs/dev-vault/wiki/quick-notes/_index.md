# Quick Notes

[[projects/quick-notes|Fișa proiectului]]

## Fluxuri

- În 2.2.0, popup/popup.js aplică tema și densitatea din chrome.storage.local în toate ferestrele. Modul Focus este temporar.
- Culoarea este un atribut opțional al notiței. shared/editor-data.js validează cele cinci culori la salvare și la import. Exportul JSON și copia locală păstrează culoarea. Nu se modifică schema IndexedDB.
- Mutarea rapidă în coș respectă blocarea editării din altă fereastră. Butonul Undo restaurează nota.

- popup/popup.js pornește din datele locale după verificarea PIN-ului. Licența se verifică asincron.
- popup/views.js menține panoul lateral și blochează editarea simultană a aceleiași notițe. popup/editor-tools.js gestionează sarcinile și restaurarea istoricului.
- storage/db.js adaugă editorDrafts în v5 și noteHistory în v6. Salvarea înlocuiește notița, păstrează versiunea anterioară și șterge schița într-o singură tranzacție. Ștergerea definitivă din coș elimină istoricul.
- background/capture.js înregistrează comenzile din meniul contextual. shared/capture.js respectă opțiunea pentru pagină și limita Free de 10 notițe active.
- background/backups.js programează copiile Pro și reîncercările prin alarme. storage/backup.js păstrează ultima copie validă dacă nu există notițe sau copia nouă depășește 4 MiB.

## Lansare 1.8.1

- _locales conține numele și descrierea. shared/language.js traduce structura inițială și comenzile, înainte de citirea textelor utilizatorului. popup/community.js citește uiLanguage și newsVersion și distribuie exclusiv linkul magazinului.
- landing/app conține pagina principală, ghidurile, sitemap și llms.txt. scripts/gen-screenshots.mjs și scripts/promo-video.mjs generează capturile și filmele cu date fictive.
- docs/marketing/raport.html înregistrează local totaluri introduse manual. scripts/check-marketing.mjs verifică dimensiunile, listările, raportul și fișierele video.

## Verificare

Rulează npm run qa și npm run test:extension:e2e. Pentru testarea arhivei, setează QN_EXTENSION_PATH la directorul în care ai extras pachetul. Vezi docs/QA_CHECKLIST.md pentru verificarea meniului contextual și a interfeței native.
