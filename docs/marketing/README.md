# Quick Notes 1.8.1 · pachet de lansare

**Stare** — [Site public](https://getquicknotes.vercel.app/) și [prezentare GitHub](https://github.com/loquit-doru/quick-notes-extension#readme) publicate. Cheltuieli media 0 USD. Mesajul principal este „Save the quote. Keep the source.” Pentru context și termeni de căutare, vezi [analiza concurenței](competitor-profiles/README.md).

## Starea magazinelor la 20 decembrie 2026

- **Edge Add-ons** — [Quick Notes 1.8.1](https://microsoftedge.microsoft.com/addons/detail/quick-notes/bpflnjinelkgbnbbjjddggnahdjhmadn) este publică. La verificare, pagina afișa 41 de utilizatori și trei evaluări. [Campania pentru Edge](edge-launch-en.md) folosește linkul direct către magazinul Microsoft.
- **Chrome Web Store** — Google a primit versiunea 1.8.1. [Consola dezvoltatorului](https://chrome.google.com/webstore/devconsole) afișează „În așteptarea examinării”. Publicarea automată după aprobare este activată. Versiunea publică era 1.8.0 la verificare. Engleza este limba prestabilită.

## Ordinea lansării

1. Notează valorile ultimelor 7 zile complete în [raportul local](raport.html). Salvează fișierul CSV descărcat ca referință.
2. Urmărește răspunsul Google. Ambele magazine au primit **quick-notes-v1.8.1.zip**. Arhiva promoțională conține materiale editoriale și nu se poate instala.
3. Compară previzualizările cu [textele pentru magazine](listings/en.txt). Primul paragraf este titlul, al doilea descrierea scurtă, restul descrierea extinsă. Variantele en, de, es, fr, it, pt_BR și ro includ limitele planului gratuit.
4. Verifică ordinea capturilor 1–5 după publicare. Primele două arată citatul cu sursă și sarcinile. A patra identifică funcțiile Pro. Ghiduri oficiale pentru [listare](https://developer.chrome.com/docs/webstore/best-listing) și [imagini](https://developer.chrome.com/docs/webstore/images).
5. După aprobare verifică paginile publice [Chrome](https://chromewebstore.google.com/detail/quick-notes/nompejhpnnehhnedkgklfgpdgcfhkfem) și [Edge](https://microsoftedge.microsoft.com/addons/detail/quick-notes/bpflnjinelkgbnbbjjddggnahdjhmadn). Confirmă instalarea din ambele magazine, versiunea și prețul afișat. Înainte de postări verifică /privacy, /sitemap.xml, /llms.txt și cele cinci ghiduri pe domeniul public.
6. Începe [calendarul](calendar.csv). Folosește [postările](social.md) numai unde regulile permit promovarea. Nu cere voturi sau recenzii pozitive. Răspunde public la întrebări fără a solicita conținutul notițelor.

## Materiale

În arhiva de promovare, folderul media include imaginile, pictograma și două filme H.264 de 30 s. Clipurile sunt silențioase, cu text în engleză și capturi de produs. Folosește formatul orizontal pentru prezentări și pe cel vertical pentru Shorts sau TikTok. Imaginile social-1–5 formează un carusel. Descrierile alternative sunt în [social.md](social.md).

Pentru regenerare din proiect rulează npm run gen:screenshots și npm run gen:video pe Windows cu Playwright și FFmpeg cu libx264 și drawtext. Site-ul folosește clipul orizontal din landing/public/assets/quick-notes. Nu include date reale în capturi.

## Măsurare

- [Chrome Web Store](https://developer.chrome.com/docs/webstore/metrics) oferă instalări și dezinstalări. Indicatorul Users reprezintă instalări și nu măsoară activitatea. Folosește vizite la pagina produsului pentru raportul instalări/vizite doar când ai date comparabile.
- [Edge Partner Center](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/extensions-analytics) oferă rapoarte de achiziție. Folosește separat cererile de instalare dacă nu ai instalări confirmate. Lasă indisponibile celulele fără sursă.
- Numără cumpărările Pro confirmate din raportul de plăți o singură dată, fără restaurări sau rambursări. Separă magazinul doar dacă există atribuire reală. Nu transforma numărul de plăți din aceeași săptămână într-o rată de conversie pe cohortă.
- Datele de utilizare rămân pe dispozitiv. Raportul acceptă un număr de utilizatori activi verificat independent dacă există. Nu colectează această informație și nu primește date de la extensie. UTM-urile sunt etichete pentru rapoarte agregate existente. Nu adaugă urmărire pe site.
- Compară săptămâni complete, aceeași țară, același magazin. Urmărește instalări nete, vizite, instalări/vizite și nemulțumiri. Pentru mesajul alternativ „Take notes without an account” schimbă o singură piesă, menține aceeași durată și același canal. Dacă volumul este mic, prelungește testul. O comparație înainte/după nu arată singură cauzalitatea.
