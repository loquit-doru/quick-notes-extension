# Quick Notes 1.8.2

Extensie Manifest V3 pentru notițe locale. Interfața folosește JavaScript fără framework. Baza de date QuickNotesDB v6 păstrează notițele, schițele, istoricul, folderele și coșul.

- Interfața folosește tema **Index Cards** (hârtie deschisă `#e9e6dd`/`#fdfcf8` și birou închis `#161a17`/`#212723`, accente `#1b4d3a`/`#9bd0b6`, highlighter `#f7e49c`, titluri Georgia serif) în popup și side panel.
- Setările de aspect includ tema sistemului, tema deschisă sau închisă și două densități ale listei. Instalările noi urmăresc tema sistemului.
- Lista afișează culori opționale, progresul sarcinilor, notițe fixate reliefate, indicator de conținut dedesubt și acțiuni pentru copiere, fixare și mutare în coș cu anulare.
- Editorul folosește un singur control accesibil de culoare (`role="radiogroup"` cu bulinuțe `role="radio"`, `tabindex` dinamic și navigare cu săgeți), păstrează formatarea sub zona de scriere și iese din modul Focus cu Esc.
- Căutarea ordonează rezultatele după relevanță (titlu înainte de conținut, fără potriviri pe HTML ascuns) cu evidențiere `<mark>`.
- Memento-urile folosesc ora locală și se sincronizează cu IndexedDB; exporturile păstrează salturile de linie; importurile validează protocoalele URL și rulează atomic.
- Workerul Stripe/licențe (`workers/src/index.js`) este deployat în producție: verifică semnătura webhookului, acordă Pro doar pe evenimente plătite și limitează rata per email și per IP (`STRIPE_SECRET_KEY` setat; `STRIPE_WEBHOOK_SECRET` opțional, neconfigurat — `/webhook/stripe` răspunde `500` fail-closed până la configurarea webhookului).
- Quick Add acceptă text înainte de terminarea verificării online a licenței; meniul contextual salvează textul selectat în Inbox; panoul lateral se actualizează între ferestre; până la 20 de versiuni locale per notiță; backup automat Pro în fundal.
- Toate mesajele sunt traduse în șapte limbi (EN, DE, ES, FR, IT, PT, RO), inclusiv „What's new” actualizat pentru Index Cards.
- Site-ul Next.js (`https://getquicknotes.vercel.app`) este publicat pe tema **Index Cards**, cu demonstrație în memorie, 5 capturi reale regenerate, promo tiles și clipuri video noi `30fps` fără tremur (`landing/public/assets/quick-notes/quick-notes.mp4`, `screenshots/quick-notes-shorts.mp4`).

[[wiki/quick-notes/_index|Documentație tehnică]]
