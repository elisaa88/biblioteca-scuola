# Stato del progetto – Biblioteca di scuola

Aggiornato il 22/12/2026 da Donato (architetto). Da leggere quando si riprende il lavoro in una sessione nuova.

## Cosa è fatto

**App** (https://elisaa88.github.io/biblioteca-scuola/)
- Catalogo pubblico per i bambini, con copertine e copie disponibili.
- Registrazione con email e password + codice della scuola; amministratori designati per email; ruoli
  insegnante / bibliotecario / amministratore decisi dal database. Accesso con Google predisposto ma **spento**.
- Catalogazione con lo scanner del codice a barre (Google Libri, poi Open Library), libri senza codice (ricerca per
  titolo o scrittura a mano), foto della copertina o copia automatica nel nostro archivio (funzione edge).
- Scheda del libro: copie, a chi sono in prestito, copie perse/ritrovate, togliere copie o libri.
- Classi con animale, tessere anonime "Volpe 13" con QR, fine anno (passa alla classe dopo / chiudi).
- Prestito: classe → bambino (o "➕ Nuovo bambino"), oppure "📚 Lo prendo io" per le insegnanti; la tessera è facoltativa.
  Collegamento del codice a barre ai libri catalogati senza codice.
- Riconsegna con la fotocamera o dall'elenco dei libri in prestito con ricerca; elenco dei prestiti in corso.
- Pulizia di fine anno (privacy): prestiti chiusi da più di 12 mesi e tessere delle classi chiuse.

**Prove e CI/CD** (dashboard: https://elisaa88.github.io/biblioteca-scuola/prove/)
- 120 numeri di prova (B01–B120): 70 classiche Playwright + 50 in Gherkin (54 scenari). Ultimo giro completo nel
  repository: 19/12/2026, 124/124 superate.
- Copia Java della batteria Riconsegna (18 scenari) per IntelliJ.
- Workflow con analisi d'impatto, prove fumo, giro notturno, storia di 7 giorni, triage dei fallimenti
  (regole + GitHub Models), pubblicazione di app e dashboard, semaforo.
- Guida per imparare: `docs/impara-test-automation.md`.

**Documenti**: requisiti v1.1 e tracciabilità v1.2 (Giovanna), business, architettura/scheda tecnica/decisioni/
revisioni (Donato).

## Cosa è in sospeso

| # | Cosa | Chi decide / fa |
|---|---|---|
| 1 | **Cambiare il codice della scuola** con uno di almeno 8 caratteri (Altro → Impostazioni). Oggi è corto e i tentativi non sono limitati | l'amministratrice, nell'app |
| 2 | **Regole dei prestiti da confermare**: 21 giorni per tutti? Nessun limite di libri per bambino (oggi non c'è limite)? | l'utente con le insegnanti |
| 3 | **Tessere**: come usarle davvero (stamparle? chi le tiene? servono a tutti?) | da decidere con le insegnanti |
| 4 | **Tracciabilità di Giovanna** da aggiornare con i nuovi numeri di prova e le proposte di nuovi criteri (domande 16–17 di `docs/tracciabilita.md`) | Giovanna, su richiesta |
| 5 | **Prova dal vivo dell'AI del triage**: farla lavorare su un giro con una prova rotta apposta, su un ramo che **non** pubblica il sito | Elisa/Donato, su richiesta |
| 6 | **Triage per le prove Java**: oggi non c'è (sezione Java a parte nella dashboard) | su richiesta |
| 7 | Punti aperti della revisione di robustezza: N1 (conferma prima di collegare un codice a barre) e N2 (riconsegna di libri di altre classi) prima di usare i prestiti con tutte le insegnanti; poi N3–N12 | Donato propone, l'utente sceglie |
| 8 | Osservazioni sulla pipeline C1–C8 (es. il workflow non parte per modifiche solo a `supabase/`) | `docs/architettura/revisione-robustezza.md`, in fondo |
| 9 | Domande aperte di business (durata, limiti, chi crea le classi…) | `docs/business.md` §8 |

## Come riprendere

1. Leggere `CLAUDE.md` (regole e comandi) e `docs/architettura/architettura.md` (come è fatto).
2. Controllare che la dashboard sia verde: https://elisaa88.github.io/biblioteca-scuola/prove/
   (oppure GitHub → Actions → ultimo giro "Prove e pubblicazione del sito").
3. Sul computer: `git pull`, poi `npm ci` e `npx playwright install chromium` (vedi `README.md`).
4. Scegliere un punto della tabella qui sopra. Le prove si fanno girare **solo** se l'utente lo chiede.
5. Se Supabase è rimasto fermo più di 7 giorni (vacanze), riattivare il progetto dal pannello di Supabase.
6. Dopo ogni lavoro: aggiornare questo file.
