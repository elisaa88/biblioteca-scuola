-- =====================================================================
-- Biblioteca di scuola – tabelle e regole di sicurezza del database
-- Da incollare in Supabase: SQL Editor -> New query -> incolla -> Run.
-- Si può rieseguire: non cancella i dati già inseriti.
-- =====================================================================

-- ---------- impostazioni della scuola (una sola riga) ----------
create table if not exists public.impostazioni (
  id int primary key default 1 check (id = 1),
  nome_scuola text not null default 'La nostra scuola',
  codice_scuola text not null default upper(substr(md5(random()::text), 1, 6)),
  giorni_prestito int not null default 21 check (giorni_prestito between 1 and 120)
);
insert into public.impostazioni (id) values (1) on conflict (id) do nothing;

-- ---------- utenti (insegnanti, bibliotecari, amministratori) ----------
create table if not exists public.profili (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  nome text not null default '',
  ruolo text not null default 'insegnante' check (ruolo in ('insegnante', 'bibliotecario', 'amministratore')),
  attivo boolean not null default false,
  creato_il timestamptz not null default now()
);

-- chi sono io (le funzioni "security definer" leggono i profili senza passare dalle regole)
create or replace function public.mio_ruolo() returns text
language sql stable security definer set search_path = public as $$
  select case when attivo then ruolo else null end from public.profili where id = auth.uid()
$$;
create or replace function public.sono_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mio_ruolo() is not null, false)
$$;
create or replace function public.posso_catalogare() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mio_ruolo() in ('bibliotecario', 'amministratore'), false)
$$;
create or replace function public.sono_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mio_ruolo() = 'amministratore', false)
$$;

-- alla registrazione nasce il profilo: diventa amministratore solo chi ha un'email "designata"
-- dalla scuola (impostazioni.email_amministratori); gli altri sono insegnanti, attivi se scrivono il codice della scuola
alter table public.impostazioni add column if not exists email_amministratori text[] not null default '{}';
create or replace function public.nuovo_profilo() returns trigger
language plpgsql security definer set search_path = public as $$
declare designato boolean;
begin
  select lower(coalesce(new.email, '')) = any (select lower(x) from unnest(email_amministratori) x)
    into designato from public.impostazioni where id = 1;
  designato := coalesce(designato, false);
  insert into public.profili (id, email, nome, ruolo, attivo)
  values (
    new.id, new.email,
    left(coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60),
    case when designato then 'amministratore' else 'insegnante' end,
    designato or (upper(coalesce(new.raw_user_meta_data ->> 'codice_scuola', '')) = (select codice_scuola from public.impostazioni where id = 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists quando_nasce_utente on auth.users;
create trigger quando_nasce_utente after insert on auth.users
  for each row execute function public.nuovo_profilo();

-- entrare nella scuola con il codice (serve a chi entra con Google)
create or replace function public.entra_con_codice(codice text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if upper(trim(coalesce(codice, ''))) <> (select codice_scuola from public.impostazioni where id = 1) then
    return false;
  end if;
  update public.profili set attivo = true where id = auth.uid();
  return found;
end $$;

-- l'amministratore cambia ruolo o disattiva qualcuno (non può togliere i poteri a se stesso)
create or replace function public.imposta_utente(utente uuid, nuovo_ruolo text, nuovo_attivo boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.sono_admin() then raise exception 'Solo un amministratore può farlo'; end if;
  if utente = auth.uid() and (nuovo_ruolo <> 'amministratore' or not nuovo_attivo) then
    raise exception 'Non puoi togliere i poteri a te stessa';
  end if;
  update public.profili set ruolo = nuovo_ruolo, attivo = nuovo_attivo where id = utente;
end $$;

-- ---------- classi: ognuna ha il suo animale ----------
create table if not exists public.classi (
  id bigint generated always as identity primary key,
  ordine text not null check (ordine in ('infanzia', 'primaria', 'secondaria')),
  anno int check (anno between 1 and 5),
  sezione text not null check (length(trim(sezione)) between 1 and 20),
  animale text not null check (length(animale) between 1 and 20),
  attiva boolean not null default true,
  creata_il timestamptz not null default now()
);
create unique index if not exists classi_animale_unico on public.classi (animale) where attiva;
create unique index if not exists classi_unica on public.classi (ordine, coalesce(anno, 0), upper(sezione)) where attiva;

-- quali classi segue ogni insegnante
create table if not exists public.mie_classi (
  insegnante uuid not null references public.profili (id) on delete cascade,
  classe bigint not null references public.classi (id) on delete cascade,
  primary key (insegnante, classe)
);

create or replace function public.mia_classe(c bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select public.posso_catalogare() or exists (select 1 from public.mie_classi where insegnante = auth.uid() and classe = c)
$$;

-- ---------- bambini: solo un codice anonimo, nessun nome ----------
create table if not exists public.bambini (
  id bigint generated always as identity primary key,
  classe bigint not null references public.classi (id) on delete restrict,
  numero int not null check (numero > 0),
  codice text not null unique default lower(substr(md5(random()::text || clock_timestamp()::text), 1, 12)),
  creato_il timestamptz not null default now(),
  unique (classe, numero)
);

-- nuovo bambino: prende il numero successivo della classe
create or replace function public.nuovo_bambino(c bigint) returns public.bambini
language plpgsql security definer set search_path = public as $$
declare b public.bambini;
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  if not exists (select 1 from public.classi where id = c and attiva) then raise exception 'Classe non trovata'; end if;
  perform pg_advisory_xact_lock(c);
  insert into public.bambini (classe, numero)
  values (c, coalesce((select max(numero) from public.bambini where classe = c), 0) + 1)
  returning * into b;
  return b;
end $$;

-- ---------- libri e copie ----------
create table if not exists public.libri (
  id bigint generated always as identity primary key,
  isbn text unique check (isbn is null or isbn ~ '^[0-9]{9}[0-9X]$|^[0-9]{13}$'),
  titolo text not null check (length(trim(titolo)) between 1 and 300),
  autori text not null default '',
  editore text not null default '',
  anno text not null default '',
  copertina text not null default '',
  eta text check (eta in ('infanzia', 'primaria', 'secondaria')),
  creato_da uuid references public.profili (id) on delete set null,
  creato_il timestamptz not null default now()
);
create table if not exists public.copie (
  id bigint generated always as identity primary key,
  libro bigint not null references public.libri (id) on delete cascade,
  numero int not null check (numero > 0),
  stato text not null default 'ok' check (stato in ('ok', 'persa', 'rovinata')),
  creata_il timestamptz not null default now(),
  unique (libro, numero)
);

-- aggiunge una copia (se il libro con quell'ISBN c'è già, diventa la copia successiva)
create or replace function public.aggiungi_copia(l bigint) returns public.copie
language plpgsql security definer set search_path = public as $$
declare c public.copie;
begin
  if not public.posso_catalogare() then raise exception 'Non hai i permessi'; end if;
  perform pg_advisory_xact_lock(l);
  insert into public.copie (libro, numero)
  values (l, coalesce((select max(numero) from public.copie where libro = l), 0) + 1)
  returning * into c;
  return c;
end $$;

-- ---------- prestiti ----------
create table if not exists public.prestiti (
  id bigint generated always as identity primary key,
  copia bigint not null references public.copie (id) on delete cascade,
  bambino bigint not null references public.bambini (id) on delete cascade,
  insegnante uuid references public.profili (id) on delete set null,
  prestato_il timestamptz not null default now(),
  scadenza date not null,
  restituito_il timestamptz
);
-- una copia non può essere in prestito a due bambini insieme
create unique index if not exists una_copia_un_prestito on public.prestiti (copia) where restituito_il is null;

create or replace function public.presta(copia_id bigint, bambino_id bigint) returns public.prestiti
language plpgsql security definer set search_path = public as $$
declare p public.prestiti; cl bigint;
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  select classe into cl from public.bambini where id = bambino_id;
  if cl is null then raise exception 'Tessera non trovata'; end if;
  if not public.mia_classe(cl) then raise exception 'Questa tessera non è di una tua classe'; end if;
  if (select stato from public.copie where id = copia_id) is distinct from 'ok' then raise exception 'Questa copia non si può prestare'; end if;
  if exists (select 1 from public.prestiti where copia = copia_id and restituito_il is null) then
    raise exception 'Questa copia è già in prestito';
  end if;
  insert into public.prestiti (copia, bambino, insegnante, scadenza)
  values (copia_id, bambino_id, auth.uid(), current_date + (select giorni_prestito from public.impostazioni where id = 1))
  returning * into p;
  return p;
end $$;

create or replace function public.restituisci(copia_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  update public.prestiti set restituito_il = now() where copia = copia_id and restituito_il is null;
  return found;
end $$;

-- ---------- catalogo pubblico (per i bambini, senza account): niente prestiti né tessere ----------
drop view if exists public.catalogo;
drop function if exists public.catalogo();
create or replace function public.catalogo()
returns table (id bigint, isbn text, titolo text, autori text, editore text, anno text, copertina text, eta text,
               creato_il timestamptz, copie int, disponibili int)
language sql stable security definer set search_path = public as $$
  select l.id, l.isbn, l.titolo, l.autori, l.editore, l.anno, l.copertina, l.eta, l.creato_il,
    (select count(*) from public.copie c where c.libro = l.id and c.stato = 'ok')::int,
    (select count(*) from public.copie c where c.libro = l.id and c.stato = 'ok'
       and not exists (select 1 from public.prestiti p where p.copia = c.id and p.restituito_il is null))::int
  from public.libri l
$$;

-- ---------- regole di sicurezza (Row Level Security) ----------
alter table public.impostazioni enable row level security;
alter table public.profili enable row level security;
alter table public.classi enable row level security;
alter table public.mie_classi enable row level security;
alter table public.bambini enable row level security;
alter table public.libri enable row level security;
alter table public.copie enable row level security;
alter table public.prestiti enable row level security;

drop policy if exists imp_leggi on public.impostazioni;
create policy imp_leggi on public.impostazioni for select using (public.sono_admin());
drop policy if exists imp_scrivi on public.impostazioni;
create policy imp_scrivi on public.impostazioni for update using (public.sono_admin()) with check (public.sono_admin());

drop policy if exists prof_leggi on public.profili;
create policy prof_leggi on public.profili for select using (id = auth.uid() or public.sono_admin());
drop policy if exists prof_nome on public.profili;
create policy prof_nome on public.profili for update using (id = auth.uid()) with check (id = auth.uid());
-- (ruolo e "attivo" si cambiano solo con imposta_utente / entra_con_codice: vedi le colonne permesse sotto)

drop policy if exists cl_leggi on public.classi;
create policy cl_leggi on public.classi for select using (public.sono_staff());
drop policy if exists cl_crea on public.classi;
create policy cl_crea on public.classi for insert with check (public.sono_staff());
drop policy if exists cl_modifica on public.classi;
create policy cl_modifica on public.classi for update using (public.posso_catalogare() or public.mia_classe(id)) with check (public.sono_staff());

drop policy if exists mc_leggi on public.mie_classi;
create policy mc_leggi on public.mie_classi for select using (insegnante = auth.uid() or public.posso_catalogare());
drop policy if exists mc_aggiungi on public.mie_classi;
create policy mc_aggiungi on public.mie_classi for insert with check (insegnante = auth.uid() and public.sono_staff());
drop policy if exists mc_togli on public.mie_classi;
create policy mc_togli on public.mie_classi for delete using (insegnante = auth.uid() or public.sono_admin());

drop policy if exists bam_leggi on public.bambini;
create policy bam_leggi on public.bambini for select using (public.sono_staff() and public.mia_classe(classe));

drop policy if exists lib_leggi on public.libri;
create policy lib_leggi on public.libri for select using (public.sono_staff());
drop policy if exists lib_crea on public.libri;
create policy lib_crea on public.libri for insert with check (public.posso_catalogare());
drop policy if exists lib_modifica on public.libri;
create policy lib_modifica on public.libri for update using (public.posso_catalogare()) with check (public.posso_catalogare());
drop policy if exists lib_cancella on public.libri;
create policy lib_cancella on public.libri for delete using (public.posso_catalogare());

drop policy if exists cop_leggi on public.copie;
create policy cop_leggi on public.copie for select using (public.sono_staff());
drop policy if exists cop_modifica on public.copie;
create policy cop_modifica on public.copie for update using (public.posso_catalogare()) with check (public.posso_catalogare());
drop policy if exists cop_cancella on public.copie;
create policy cop_cancella on public.copie for delete using (public.posso_catalogare());

drop policy if exists pre_leggi on public.prestiti;
create policy pre_leggi on public.prestiti for select using (
  public.sono_staff() and public.mia_classe((select b.classe from public.bambini b where b.id = bambino)));

-- ---------- permessi: chi può fare cosa (oltre alle regole qui sopra) ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
grant select, update (nome_scuola, codice_scuola, giorni_prestito, email_amministratori) on public.impostazioni to authenticated;
grant select, update (nome) on public.profili to authenticated;
grant select, insert (ordine, anno, sezione, animale), update (anno, sezione, attiva) on public.classi to authenticated;
grant select, insert, delete on public.mie_classi to authenticated;
grant select on public.bambini to authenticated;
grant select, insert (isbn, titolo, autori, editore, anno, copertina, eta, creato_da),
  update (isbn, titolo, autori, editore, anno, copertina, eta), delete on public.libri to authenticated;
grant select, update (stato), delete on public.copie to authenticated;
grant select on public.prestiti to authenticated;
grant execute on function public.mio_ruolo(), public.sono_staff(), public.posso_catalogare(), public.sono_admin(),
  public.mia_classe(bigint), public.entra_con_codice(text), public.imposta_utente(uuid, text, boolean),
  public.nuovo_bambino(bigint), public.aggiungi_copia(bigint), public.presta(bigint, bigint), public.restituisci(bigint)
  to authenticated;
-- elenco utenti per l'amministratore
create or replace function public.elenco_utenti() returns setof public.profili
language sql stable security definer set search_path = public as $$
  select * from public.profili where public.sono_admin() order by creato_il
$$;
revoke all on function public.elenco_utenti() from anon, public;
grant execute on function public.elenco_utenti() to authenticated;

revoke all on function public.catalogo() from public;
grant execute on function public.catalogo() to anon, authenticated;

-- prestito di un libro: il database sceglie da solo una copia libera (serve alle insegnanti, che non vedono i prestiti delle altre classi)
create or replace function public.presta_libro(libro_id bigint, bambino_id bigint) returns public.prestiti
language plpgsql security definer set search_path = public as $$
declare cp bigint; p public.prestiti; cl bigint;
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  select classe into cl from public.bambini where id = bambino_id;
  if cl is null then raise exception 'Tessera non trovata'; end if;
  if not public.mia_classe(cl) then raise exception 'Questa tessera non è di una tua classe'; end if;
  perform pg_advisory_xact_lock(libro_id);
  select c.id into cp from public.copie c
   where c.libro = libro_id and c.stato = 'ok'
     and not exists (select 1 from public.prestiti x where x.copia = c.id and x.restituito_il is null)
   order by c.numero limit 1;
  if cp is null then raise exception 'Tutte le copie di questo libro sono in prestito'; end if;
  insert into public.prestiti (copia, bambino, insegnante, scadenza)
  values (cp, bambino_id, auth.uid(), current_date + (select giorni_prestito from public.impostazioni where id = 1))
  returning * into p;
  return p;
end $$;
revoke all on function public.presta_libro(bigint, bigint) from anon, authenticated, public;
grant execute on function public.presta_libro(bigint, bigint) to authenticated;

-- foto delle copertine: le caricano solo bibliotecari e amministratori
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('copertine', 'copertine', true, 400000, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists copertine_carica on storage.objects;
create policy copertine_carica on storage.objects for insert to authenticated
  with check (bucket_id = 'copertine' and public.posso_catalogare());
drop policy if exists copertine_cancella on storage.objects;
create policy copertine_cancella on storage.objects for delete to authenticated
  using (bucket_id = 'copertine' and public.posso_catalogare());

-- ============================================================
-- migliorie_donato (revisione di robustezza)
-- ============================================================
drop policy if exists cl_modifica on public.classi;
create policy cl_modifica on public.classi for update using ((select public.posso_catalogare())) with check ((select public.posso_catalogare()));
drop policy if exists cl_leggi on public.classi;
create policy cl_leggi on public.classi for select using ((select public.sono_staff()));
drop policy if exists cl_crea on public.classi;
create policy cl_crea on public.classi for insert with check ((select public.sono_staff()));
drop policy if exists imp_leggi on public.impostazioni;
create policy imp_leggi on public.impostazioni for select using ((select public.sono_admin()));
drop policy if exists imp_scrivi on public.impostazioni;
create policy imp_scrivi on public.impostazioni for update using ((select public.sono_admin())) with check ((select public.sono_admin()));
drop policy if exists prof_leggi on public.profili;
create policy prof_leggi on public.profili for select using (id = (select auth.uid()) or (select public.sono_admin()));
drop policy if exists prof_nome on public.profili;
create policy prof_nome on public.profili for update using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists mc_leggi on public.mie_classi;
create policy mc_leggi on public.mie_classi for select using (insegnante = (select auth.uid()) or (select public.posso_catalogare()));
drop policy if exists mc_aggiungi on public.mie_classi;
create policy mc_aggiungi on public.mie_classi for insert with check (insegnante = (select auth.uid()) and (select public.sono_staff()));
drop policy if exists mc_togli on public.mie_classi;
create policy mc_togli on public.mie_classi for delete using (insegnante = (select auth.uid()) or (select public.sono_admin()));
drop policy if exists bam_leggi on public.bambini;
create policy bam_leggi on public.bambini for select using ((select public.sono_staff()) and public.mia_classe(classe));
drop policy if exists lib_leggi on public.libri;
create policy lib_leggi on public.libri for select using ((select public.sono_staff()));
drop policy if exists lib_crea on public.libri;
create policy lib_crea on public.libri for insert with check ((select public.posso_catalogare()));
drop policy if exists lib_modifica on public.libri;
create policy lib_modifica on public.libri for update using ((select public.posso_catalogare())) with check ((select public.posso_catalogare()));
drop policy if exists lib_cancella on public.libri;
create policy lib_cancella on public.libri for delete using ((select public.posso_catalogare()));
drop policy if exists cop_leggi on public.copie;
create policy cop_leggi on public.copie for select using ((select public.sono_staff()));
drop policy if exists cop_modifica on public.copie;
create policy cop_modifica on public.copie for update using ((select public.posso_catalogare())) with check ((select public.posso_catalogare()));
drop policy if exists cop_cancella on public.copie;
create policy cop_cancella on public.copie for delete using ((select public.posso_catalogare()));
create index if not exists prestiti_bambino on public.prestiti (bambino);
create index if not exists copie_libro on public.copie (libro);

-- chi ha creato il libro lo scrive il database, non il telefono
alter table public.libri alter column creato_da set default auth.uid();
revoke insert on public.libri from authenticated;
grant insert (isbn, titolo, autori, editore, anno, copertina, eta) on public.libri to authenticated;

-- copertine: solo foto del nostro archivio (privacy dei bambini)
update public.libri set copertina = '' where copertina <> '' and copertina not like 'https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/copertine/%';
alter table public.libri drop constraint if exists libri_copertina_nostra;
alter table public.libri add constraint libri_copertina_nostra
  check (copertina = '' or copertina like 'https://dbmbudlxtdbmcjdjcsdz.supabase.co/storage/v1/object/public/copertine/%');

-- pulizia di fine anno (privacy)
create or replace function public.pulizia_privacy() returns json
language plpgsql security definer set search_path = public as $$
declare np int; nb int;
begin
  if not public.sono_admin() then raise exception 'Solo un amministratore può farlo'; end if;
  delete from public.prestiti where restituito_il is not null and restituito_il < now() - interval '12 months';
  get diagnostics np = row_count;
  delete from public.bambini b using public.classi c
   where b.classe = c.id and not c.attiva
     and not exists (select 1 from public.prestiti p where p.bambino = b.id and p.restituito_il is null);
  get diagnostics nb = row_count;
  return json_build_object('prestiti', np, 'tessere', nb);
end $$;
revoke all on function public.pulizia_privacy() from anon, authenticated, public;
grant execute on function public.pulizia_privacy() to authenticated;

alter default privileges in schema public revoke execute on functions from anon, public;

-- collega_isbn: un libro catalogato senza codice riceve l'ISBN la prima volta che viene scansionato per un prestito
create or replace function public.collega_isbn(libro_id bigint, codice text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  if codice !~ '^[0-9]{13}$' then raise exception 'Codice non valido'; end if;
  if exists (select 1 from public.libri where isbn = codice) then raise exception 'Questo libro è già in catalogo.'; end if;
  update public.libri set isbn = codice where id = libro_id and isbn is null;
  if not found then raise exception 'Questo libro ha già un codice.'; end if;
end $$;
revoke all on function public.collega_isbn(bigint, text) from anon, authenticated, public;
grant execute on function public.collega_isbn(bigint, text) to authenticated;

-- ============================================================
-- scheda_libro: copie di un libro, copie perse/rovinate, togliere copie o libri
-- ============================================================
create or replace function public.copie_libro(libro_id bigint)
returns table(copia bigint, numero int, stato text, in_prestito boolean, scadenza date, bambino_numero int, classe bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.numero, c.stato, p.id is not null, p.scadenza,
    case when p.id is not null and public.mia_classe(b.classe) then b.numero end,
    case when p.id is not null and public.mia_classe(b.classe) then b.classe end
  from public.copie c
  left join public.prestiti p on p.copia = c.id and p.restituito_il is null
  left join public.bambini b on b.id = p.bambino
  where c.libro = libro_id and public.sono_staff()
  order by c.numero
$$;
revoke all on function public.copie_libro(bigint) from anon, authenticated, public;
grant execute on function public.copie_libro(bigint) to authenticated;

create or replace function public.segna_copia(copia_id bigint, nuovo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.posso_catalogare() then raise exception 'Non hai i permessi'; end if;
  if nuovo not in ('ok', 'persa', 'rovinata') then raise exception 'Stato non valido'; end if;
  if nuovo <> 'ok' then
    update public.prestiti set restituito_il = now() where copia = copia_id and restituito_il is null;
  end if;
  update public.copie set stato = nuovo where id = copia_id;
end $$;
revoke all on function public.segna_copia(bigint, text) from anon, authenticated, public;
grant execute on function public.segna_copia(bigint, text) to authenticated;

create or replace function public.togli_copia(copia_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.posso_catalogare() then raise exception 'Non hai i permessi'; end if;
  if exists (select 1 from public.prestiti where copia = copia_id and restituito_il is null) then
    raise exception 'Questa copia è in prestito: prima registra la riconsegna.'; end if;
  delete from public.copie where id = copia_id;
end $$;
create or replace function public.togli_libro(libro_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare cop text;
begin
  if not public.posso_catalogare() then raise exception 'Non hai i permessi'; end if;
  if exists (select 1 from public.prestiti p join public.copie c on c.id = p.copia where c.libro = libro_id and p.restituito_il is null) then
    raise exception 'Una copia di questo libro è in prestito: prima registra la riconsegna.'; end if;
  delete from public.libri where id = libro_id returning copertina into cop;
  return coalesce(cop, '');
end $$;
revoke all on function public.togli_copia(bigint) from anon, authenticated, public;
revoke all on function public.togli_libro(bigint) from anon, authenticated, public;
grant execute on function public.togli_copia(bigint) to authenticated;
grant execute on function public.togli_libro(bigint) to authenticated;

-- ============================================================
-- prestiti_insegnanti: "Lo prendo io" (prestito a nome dell'insegnante)
-- ============================================================
alter table public.prestiti alter column bambino drop not null;
alter table public.prestiti add column if not exists per_adulto boolean not null default false;
alter table public.prestiti add column if not exists adulto uuid references public.profili(id) on delete set null;
alter table public.prestiti add column if not exists adulto_nome text;
alter table public.prestiti drop constraint if exists prestiti_chi;
alter table public.prestiti add constraint prestiti_chi check ((per_adulto and bambino is null) or (not per_adulto and bambino is not null));
create index if not exists prestiti_adulto on public.prestiti (adulto);

drop policy if exists pre_leggi on public.prestiti;
create policy pre_leggi on public.prestiti for select using (
  (select public.sono_staff()) and (
    (per_adulto and (adulto = (select auth.uid()) or (select public.posso_catalogare())))
    or (not per_adulto and public.mia_classe((select b.classe from public.bambini b where b.id = prestiti.bambino)))
  ));

create or replace function public.presta_a_me(libro_id bigint) returns public.prestiti
language plpgsql security definer set search_path = public as $$
declare cp bigint; p public.prestiti; nome text;
begin
  if not public.sono_staff() then raise exception 'Non hai i permessi'; end if;
  select coalesce(nullif(trim(pr.nome), ''), 'Insegnante') into nome from public.profili pr where pr.id = auth.uid();
  perform pg_advisory_xact_lock(libro_id);
  select c.id into cp from public.copie c
   where c.libro = libro_id and c.stato = 'ok'
     and not exists (select 1 from public.prestiti x where x.copia = c.id and x.restituito_il is null)
   order by c.numero limit 1;
  if cp is null then raise exception 'Tutte le copie di questo libro sono in prestito'; end if;
  insert into public.prestiti (copia, bambino, per_adulto, adulto, adulto_nome, insegnante, scadenza)
  values (cp, null, true, auth.uid(), nome, auth.uid(), current_date + (select giorni_prestito from public.impostazioni where id = 1))
  returning * into p;
  return p;
end $$;
revoke all on function public.presta_a_me(bigint) from anon, authenticated, public;
grant execute on function public.presta_a_me(bigint) to authenticated;

drop function if exists public.copie_libro(bigint);
create function public.copie_libro(libro_id bigint)
returns table(copia bigint, numero int, stato text, in_prestito boolean, scadenza date, bambino_numero int, classe bigint, adulto_nome text)
language sql stable security definer set search_path = public as $$
  select c.id, c.numero, c.stato, p.id is not null, p.scadenza,
    case when p.id is not null and not p.per_adulto and public.mia_classe(b.classe) then b.numero end,
    case when p.id is not null and not p.per_adulto and public.mia_classe(b.classe) then b.classe end,
    case when p.per_adulto then coalesce(p.adulto_nome, 'Insegnante') end
  from public.copie c
  left join public.prestiti p on p.copia = c.id and p.restituito_il is null
  left join public.bambini b on b.id = p.bambino
  where c.libro = libro_id and public.sono_staff()
  order by c.numero
$$;
revoke all on function public.copie_libro(bigint) from anon, authenticated, public;
grant execute on function public.copie_libro(bigint) to authenticated;

-- dove si trova il libro (es. "Scaffale 3, ripiano 2"): la vedono tutti nel catalogo, la scrive chi cataloga
alter table public.libri add column if not exists posizione text not null default '' check (length(posizione) <= 80);
grant insert (posizione), update (posizione) on public.libri to authenticated;
drop function if exists public.catalogo();
create function public.catalogo()
returns table (id bigint, isbn text, titolo text, autori text, editore text, anno text, copertina text, eta text,
               creato_il timestamptz, copie int, disponibili int, posizione text)
language sql stable security definer set search_path = public as $$
  select l.id, l.isbn, l.titolo, l.autori, l.editore, l.anno, l.copertina, l.eta, l.creato_il,
    (select count(*) from public.copie c where c.libro = l.id and c.stato = 'ok')::int,
    (select count(*) from public.copie c where c.libro = l.id and c.stato = 'ok'
       and not exists (select 1 from public.prestiti p where p.copia = c.id and p.restituito_il is null))::int,
    l.posizione
  from public.libri l
$$;
revoke all on function public.catalogo() from public;
grant execute on function public.catalogo() to anon, authenticated;
