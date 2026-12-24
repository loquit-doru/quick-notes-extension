# Quick Notes 1.8.1 · verificare și publicare

20 decembrie 2026. SHA-256 al arhivei instalabile quick-notes-v1.8.1.zip

    67CB582D5F22E29E3709311A21E6B596289BB349A8E7373DFEFE507DBCDEB1D0

| Componentă | Rezultat |
|---|---|
| npm run qa | 65 teste de logică trecute, verificări JS, manifest, ZIP și HTML trecute |
| Extensia extrasă din ZIP în Chrome for Testing | 54 teste funcționale și un test de pornire trecute |
| Extensia extrasă din ZIP în Microsoft Edge | 54 teste funcționale și un test de pornire trecute |
| Site Next.js | Compilare, lint, 9 teste Playwright trecute. Demo verificat la 320, 390 și 1440 px |
| Materiale | 7 listări comparate cu manifestul localizat, 5 capturi și 2 bannere verificate, 5 imagini pătrate și 5 verticale verificate |
| Filme | H.264, 1280 × 720 și 1080 × 1920, câte 720 de cadre la 24 fps. Verificare vizuală pe fiecare scenă |
| Raport | Calcule cu date fictive, separare Chrome și Edge, păstrare locală și export CSV verificate |

Testele extensiei folosesc profiluri temporare și deschid pagina popup prin URL-ul intern. Au verificat logica meniului contextual, schimbarea limbilor, păstrarea unei notițe la schimbarea limbii și URL-ul transmis interfeței clipboard simulate. Nu reprezintă un test al meniurilor native cu mouse-ul sau o instalare din magazine. La verificarea restaurării Pro, testul inițial moștenea Quick Add din cazul anterior. Pornirea pregătirii datelor pe pagina statică privacy.html a eliminat crearea unei notițe goale în timpul resetării.

Arhiva 1.8.1 conține aceleași fișiere executabile ca versiunea internă 2.3.0. Am comparat toate fișierele extrase. Diferențele sunt în versiunile din manifest.json și package.json.

Site-ul și prezentarea GitHub au fost publicate. Am verificat cele trei adrese, linkurile spre magazine, ghidurile, politica de confidențialitate, clipul și fișierele pentru indexare. Nu s-au cumpărat reclame.

## Publicare la 20 decembrie 2026

Am recalculat SHA-256 al arhivei locale și am comparat individual cele 51 de fișiere cu exemplarele testate în Chrome for Testing și Edge. Toate coincid. Microsoft a afișat quick-notes-v1.8.1.zip, versiunea 1.8.1, cele șapte limbi și cele șase permisiuni din manifest. Portalul nu afișează amprenta SHA-256 a copiei de pe server.

| Magazin | Situație confirmată |
|---|---|
| [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/bpflnjinelkgbnbbjjddggnahdjhmadn) | Pagina publică afișează „Quick Notes – Offline Notepad & Web Clipper”, „Version 1.8.1” și „Updated 20 December 2026”. Reper înainte de promovare pe rețelele sociale — 41 de utilizatori afișați și 3 evaluări. |
| [Chrome Web Store](https://chromewebstore.google.com/detail/quick-notes/nompejhpnnehhnedkgklfgpdgcfhkfem) | Google a confirmat trimiterea versiunii 1.8.1. Starea era „În așteptarea examinării”, iar 1.8.0 era încă publică. Publicarea automată după aprobare era bifată. |

În consola Google am reverificat cele șapte descrieri după reîncărcarea paginii, cu engleza ca limbă prestabilită. Galeria globală are cinci capturi și două bannere în engleză. Am păstrat pictograma și distribuția existente. Justificările acoperă cele șase permisiuni din manifest și scriptul inclus pentru extensionpay.com.
