-- Tutto – Online-Tische (und weiter unten: Nutzung für Tobis Übersicht „Meine Apps“)
--
-- Supabase-Projekt vjyohppohmvhhxgwouti (dasselbe wie Freizeit, Boxenstopp und Meine Apps). Eingespielt wird
-- diese Datei über den Supabase-Connector als Migration, nachdem tests/test-sql.mjs grün ist. Sie lässt sich
-- beliebig oft ausführen.
--
-- Wie bei Freizeit gibt es keine Konten. Ein Tisch hat einen Code (abcd-efgh-jkmn), der in der Einladung steht;
-- wer ihn kennt, sitzt mit am Tisch. In der Datenbank liegt nur der Hash des Codes – wer die Tabelle läse, käme
-- damit an keinen Tisch.
--
-- Der Server kennt die Spielregeln nicht. Er verwahrt je Tisch
--   stand    den ganzen Tisch als JSON (wer wo sitzt, das laufende Spiel) – so wie js/tisch.js ihn baut,
--   version  zählt bei jedem Schreiben hoch,
--   bilder   die letzten 80 „Bilder“ (was auf dem Tisch zu sehen war), fortlaufend nummeriert,
-- und er sorgt für genau zwei Dinge:
--   1. Es schreibt immer nur einer. tutto_schreiben nimmt eine Änderung nur an, wenn sie auf der Version
--      aufbaut, die gerade gilt. Wer zu spät kommt, bekommt den neuen Stand zurück und rechnet neu.
--   2. Niemand kommt an die Tabellen. Erreichbar sind nur die drei Funktionen ganz unten, und jede will den Code.
--
-- Gewürfelt wird auf dem Handy dessen, der dran ist (für Bots auf dem des Gastgebers). Wer am Tisch sitzt und
-- schummeln will, kann das – wie am Küchentisch. Fremde können es nicht: Sie kennen den Code nicht.
--
-- Grenzen, damit niemand die Datenbank füllt (sie gehört auch den anderen Apps):
--   Stand zu groß           mehr als 12.000 Zeichen
--   zu viele Bilder         mehr als 80 Bilder oder 40.000 Zeichen in einem Aufruf
--   Server voll             der 301. Tisch
--   zu viele neue Tische    der 61. neue Tisch in einer Stunde
-- Tische, an denen sich 30 Tage nichts getan hat, räumt tutto_neu weg.

create table if not exists tutto_tisch (
  tisch     text primary key,
  stand     jsonb not null,
  version   integer not null default 1,
  bilder    jsonb not null default '[]'::jsonb,
  bild      integer not null default 0,
  angelegt  timestamptz not null default now(),
  geaendert timestamptz not null default now()
);

-- Wer zuletzt wann nachgesehen hat: Daran sehen die anderen, ob jemand noch da ist. wer ist die Kennung,
-- die sich das Handy selbst gibt; sie steht auch im Stand am Platz.
create table if not exists tutto_da (
  tisch   text not null references tutto_tisch (tisch) on delete cascade,
  wer     text not null,
  zuletzt timestamptz not null default now(),
  primary key (tisch, wer)
);

-- Zeilensicherheit an und keine einzige Regel: Über die Daten-API kommt niemand an die Zeilen.
alter table tutto_tisch enable row level security;
alter table tutto_da enable row level security;

-- Erst weg, dann neu: Ändert sich eine Signatur, verweigert "create or replace" den Dienst, und blieben alte
-- Fassungen liegen, fände PostgREST zu einem Aufruf zwei passende Funktionen und nähme keine.
drop function if exists tutto_neu(text, text, jsonb);
drop function if exists tutto_lesen(text, text, integer, integer);
drop function if exists tutto_schreiben(text, text, integer, jsonb, jsonb, integer);
drop function if exists tutto_blick(text, text, integer, integer);
drop function if exists tutto_pruefe_stand(jsonb);
drop function if exists tutto_raum(text);
drop function if exists tutto_wer(text);

-- Vier Helfer. Von außen lassen sie sich nicht aufrufen (siehe unten); sie laufen mit den Rechten dessen, der
-- sie aufruft – aus den drei Funktionen heraus also mit denen des Besitzers.

-- Aus dem Code der Tisch – oder 'ungültiger Code'.
create or replace function tutto_raum(p_code text)
returns text
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_code is null or lower(p_code) !~ '^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$' then
    raise exception 'ungültiger Code';
  end if;
  return encode(sha256(convert_to('tutto:' || lower(p_code), 'UTF8')), 'hex');
end $$;

-- Die Kennung eines Handys, wie sie ist – oder 'ungültige Kennung'.
create or replace function tutto_wer(p_wer text)
returns text
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_wer is null or p_wer !~ '^[a-z0-9]{8,40}$' then
    raise exception 'ungültige Kennung';
  end if;
  return p_wer;
end $$;

-- Ein Stand muss ein JSON-Objekt sein und klein bleiben – sonst 'Stand zu groß'.
create or replace function tutto_pruefe_stand(p_stand jsonb)
returns void
language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_stand is null or jsonb_typeof(p_stand) <> 'object' or length(p_stand::text) > 12000 then
    raise exception 'Stand zu groß';
  end if;
end $$;

-- Was jemand vom Tisch zu sehen bekommt, der Version p_version und Bild p_bild schon kennt: den Stand nur,
-- wenn er sich geändert hat, die Bilder nur ab dem nächsten. Dazu, vor wie vielen Sekunden jeder zuletzt
-- nachgesehen hat. Merkt sich nebenbei, dass p_wer gerade da ist (höchstens alle drei Sekunden ein Schreiben,
-- höchstens 40 Kennungen je Tisch). Gibt es den Tisch nicht: {"gibt": false}.
create or replace function tutto_blick(p_tisch text, p_wer text, p_version integer, p_bild integer)
returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare
  t tutto_tisch%rowtype;
  v_bilder jsonb;
  v_da jsonb;
begin
  select * into t from tutto_tisch where tisch = p_tisch;
  if not found then
    return jsonb_build_object('gibt', false);
  end if;
  if exists (select 1 from tutto_da where tisch = p_tisch and wer = p_wer) then
    update tutto_da set zuletzt = now()
      where tisch = p_tisch and wer = p_wer and zuletzt < now() - interval '3 seconds';
  elsif (select count(*) from tutto_da where tisch = p_tisch) < 40 then
    insert into tutto_da (tisch, wer) values (p_tisch, p_wer) on conflict do nothing;
  end if;
  select coalesce(jsonb_agg(b.wert order by b.nr), '[]'::jsonb) into v_bilder
    from (select x as wert, (x->>'nr')::integer as nr from jsonb_array_elements(t.bilder) x) b
    where b.nr > coalesce(p_bild, 0);
  select coalesce(jsonb_object_agg(d.wer, greatest(0, floor(extract(epoch from now() - d.zuletzt))::integer)), '{}'::jsonb) into v_da
    from tutto_da d
    where d.tisch = p_tisch and d.zuletzt > now() - interval '10 minutes';
  return jsonb_build_object('gibt', true, 'version', t.version, 'bild', t.bild, 'bilder', v_bilder, 'anwesend', v_da)
    || case when t.version is distinct from p_version then jsonb_build_object('stand', t.stand) else '{}'::jsonb end;
end $$;

-- Die drei Funktionen, die die App aufruft.

-- Einen Tisch aufmachen. Fehler: 'Code vergeben', 'Server voll', 'zu viele neue Tische'.
create or replace function tutto_neu(p_code text, p_wer text, p_stand jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tisch text := tutto_raum(p_code);
  v_wer text := tutto_wer(p_wer);
begin
  perform tutto_pruefe_stand(p_stand);
  delete from tutto_tisch where geaendert < now() - interval '30 days';
  if exists (select 1 from tutto_tisch where tisch = v_tisch) then
    raise exception 'Code vergeben';
  end if;
  if (select count(*) from tutto_tisch) >= 300 then
    raise exception 'Server voll';
  end if;
  if (select count(*) from tutto_tisch where angelegt > now() - interval '1 hour') >= 60 then
    raise exception 'zu viele neue Tische';
  end if;
  insert into tutto_tisch (tisch, stand) values (v_tisch, p_stand);
  insert into tutto_da (tisch, wer) values (v_tisch, v_wer);
  return jsonb_build_object('gibt', true, 'version', 1, 'bild', 0);
end $$;

-- Nachsehen, was sich getan hat (alle ein bis drei Sekunden, solange die App offen ist).
create or replace function tutto_lesen(p_code text, p_wer text, p_version integer default 0, p_bild integer default 0)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return tutto_blick(tutto_raum(p_code), tutto_wer(p_wer), p_version, p_bild);
end $$;

-- Eine Änderung am Tisch: der neue Stand und die Bilder, die dabei entstanden sind. Gilt nur, wenn p_version
-- die Version ist, die gerade gilt – dann {"ok": true, "version", "bild"}. Sonst hat inzwischen jemand anders
-- geschrieben: {"ok": false} mit allem, was tutto_lesen geliefert hätte (p_bild: das letzte Bild, das der
-- Aufrufer kennt). Fehler: 'Stand zu groß', 'zu viele Bilder'.
create or replace function tutto_schreiben(p_code text, p_wer text, p_version integer, p_stand jsonb,
                                           p_bilder jsonb default '[]'::jsonb, p_bild integer default 0)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tisch text := tutto_raum(p_code);
  v_wer text := tutto_wer(p_wer);
  t tutto_tisch%rowtype;
  v_anzahl integer;
  v_neu jsonb;
begin
  perform tutto_pruefe_stand(p_stand);
  if p_bilder is null or jsonb_typeof(p_bilder) <> 'array' then
    raise exception 'zu viele Bilder';
  end if;
  v_anzahl := jsonb_array_length(p_bilder);
  if v_anzahl > 80 or length(p_bilder::text) > 40000
     or exists (select 1 from jsonb_array_elements(p_bilder) x where jsonb_typeof(x) <> 'object') then
    raise exception 'zu viele Bilder';
  end if;

  select * into t from tutto_tisch where tisch = v_tisch for update;
  if not found then
    return jsonb_build_object('gibt', false, 'ok', false);
  end if;
  if t.version is distinct from p_version then
    return tutto_blick(v_tisch, v_wer, p_version, p_bild) || jsonb_build_object('ok', false);
  end if;

  -- Die neuen Bilder bekommen die nächsten Nummern; behalten werden die letzten 80.
  select coalesce(jsonb_agg(b.wert || jsonb_build_object('nr', t.bild + b.platz::integer) order by b.platz), '[]'::jsonb) into v_neu
    from jsonb_array_elements(p_bilder) with ordinality as b(wert, platz);
  select coalesce(jsonb_agg(y.wert order by y.platz), '[]'::jsonb) into v_neu
    from (select x.wert, x.platz from jsonb_array_elements(t.bilder || v_neu) with ordinality as x(wert, platz)
          order by x.platz desc limit 80) y;
  update tutto_tisch
    set stand = p_stand, version = t.version + 1, bilder = v_neu, bild = t.bild + v_anzahl, geaendert = now()
    where tisch = v_tisch;
  insert into tutto_da (tisch, wer) values (v_tisch, v_wer)
    on conflict (tisch, wer) do update set zuletzt = now();
  return jsonb_build_object('gibt', true, 'ok', true, 'version', t.version + 1, 'bild', t.bild + v_anzahl);
end $$;

-- Nur die drei Funktionen sind erreichbar – die Tabellen und die Helfer nicht. Supabase gibt neuen Tabellen und
-- Funktionen von sich aus Rechte für anon und authenticated, Postgres jeder Funktion eins für alle (public).
-- Deshalb erst alles weg, dann das eine Recht dazu.
revoke all on table tutto_tisch, tutto_da from public, anon, authenticated, service_role;
revoke all on function tutto_neu(text, text, jsonb), tutto_lesen(text, text, integer, integer),
                       tutto_schreiben(text, text, integer, jsonb, jsonb, integer),
                       tutto_blick(text, text, integer, integer), tutto_pruefe_stand(jsonb),
                       tutto_raum(text), tutto_wer(text)
  from public, anon, authenticated, service_role;
grant execute on function tutto_neu(text, text, jsonb), tutto_lesen(text, text, integer, integer),
                          tutto_schreiben(text, text, integer, jsonb, jsonb, integer)
  to anon;

-- ============================================================================================================
-- Nutzung – für Tobis Übersicht „Meine Apps“ (Tutto t3, 30.12.2026)
--
-- Tobi: „Außerdem will ich die Nutzung im Detail unter meine Apps sehen können“. Die Übersicht
-- (https://finanzdienste.github.io/Apps/, Repo Finanzdienste/Apps) liest das Folgende über apps_uebersicht(pass);
-- von außen kommt niemand an die Tabellen.
--
-- Zwei Stufen (js/melden.js in der App):
--   Ohne Namen, immer     tutto_tage: je Tag, auf wie vielen Geräten Tutto offen war, wie viele Trainingspartien
--                         und wie viele Partien am Online-Tisch zu Ende gingen. Jedes Gerät meldet sich dafür
--                         einmal am Tag über tutto_zaehlen – ohne Kennung, nur mit einer zufälligen Nummer je
--                         Meldung, damit nichts doppelt zählt. Die Partien am Tisch zählt ein Trigger.
--   Mit Namen, nach „Okay“ tutto_geraet, tutto_nutzung, tutto_tun: wann die App offen ist und wo man gerade ist
--                         (je Gerät, zwei Minuten und Ort eine Zeile) und was passiert – Tisch aufgemacht, an
--                         einen Tisch gesetzt, Partie gestartet, Partie beendet (eigener Platz, eigene Punkte),
--                         Training beendet, als App installiert. Die App fragt jeden einmal („Darf Tobi sehen,
--                         wie du spielst?“); erst nach „Okay“ ruft sie tutto_melden. „Lieber nicht“ ruft
--                         tutto_vergessen – dann ist auch weg, was schon da war. Tobis eigene Geräte fragt die
--                         App nicht.
-- Nie hier: einzelne Würfe oder Entscheidungen, Namen oder Punkte der anderen am Tisch, der Code eines Tischs.
-- geraet ist eine zufällige Kennung nur fürs Melden – nicht die, mit der ein Handy am Tisch sitzt.
--
-- Grenzen: 300 Zeiten und 300 Ereignisse je Aufruf, nur aus den letzten 30 Tagen; 300 Geräte, 40 neue am Tag;
-- 60 Zählungen je Aufruf. Zeiten und Ereignisse, die älter sind als 120 Tage, fallen weg, ebenso Geräte, die so
-- lange still waren. Die Zahlen je Tag bleiben (eine Zeile je Tag, ohne Namen).

create table if not exists tutto_geraet (
  geraet   text primary key,
  wer      text not null default '',          -- der Name aus der App, wie zuletzt gemeldet
  fassung  text not null default '',          -- Fassung der App (t3, …)
  als_app  boolean not null default false,    -- läuft installiert, nicht im Browser
  erstmals timestamptz not null default now(),
  zuletzt  timestamptz not null default now()
);
create table if not exists tutto_nutzung (
  geraet text not null references tutto_geraet (geraet) on delete cascade,
  eimer  bigint not null,                     -- Zwei-Minuten-Fenster: Sekunden seit 1970 durch 120
  wo     text not null,                       -- start | lobby | tisch | training
  zeit   timestamptz not null,
  primary key (geraet, eimer, wo)
);
create index if not exists tutto_nutzung_zeit on tutto_nutzung (zeit);
create table if not exists tutto_tun (
  geraet text not null references tutto_geraet (geraet) on delete cascade,
  nr     text not null,                       -- zufällige Nummer der Zeile: doppelt kommt nichts an
  zeit   timestamptz not null,
  was    text not null,
  mehr   text not null default '',
  primary key (geraet, nr)
);
create index if not exists tutto_tun_zeit on tutto_tun (zeit);
create table if not exists tutto_tage (
  tag      date primary key,
  offen    integer not null default 0,
  training integer not null default 0,
  partien  integer not null default 0
);
create table if not exists tutto_gezaehlt (
  nr   text primary key,                      -- zufällige Nummer einer Zählung, sonst nichts
  zeit timestamptz not null default now()
);
comment on table tutto_geraet is 'Tutto t3: Geräte, deren Besitzer in der App „Okay“ gesagt hat (und Tobis eigene) – Name, Fassung, zuletzt. Lesen nur über apps_uebersicht(pass).';
comment on table tutto_nutzung is 'Tutto t3: wann die App offen ist und wo (je Gerät, zwei Minuten und Ort eine Zeile) – nur nach „Okay“. Lesen nur über apps_uebersicht(pass).';
comment on table tutto_tun is 'Tutto t3: was in der App passiert (Tisch, Partie, Training) – nur nach „Okay“. Lesen nur über apps_uebersicht(pass).';
comment on table tutto_tage is 'Tutto t3: Zahlen je Tag ohne Namen und ohne Kennung – Geräte, Trainingspartien, Partien am Tisch. Lesen nur über apps_uebersicht(pass).';
comment on table tutto_gezaehlt is 'Tutto t3: zufällige Nummern schon gezählter Meldungen (damit nichts doppelt zählt), 40 Tage.';

alter table tutto_geraet enable row level security;
alter table tutto_nutzung enable row level security;
alter table tutto_tun enable row level security;
alter table tutto_tage enable row level security;
alter table tutto_gezaehlt enable row level security;

drop function if exists tutto_melden(text, text, text, boolean, jsonb, jsonb);
drop function if exists tutto_vergessen(text);
drop function if exists tutto_zaehlen(jsonb);

-- Nach „Okay“ (oder auf Tobis Gerät): die gemerkten Zeiten und Ereignisse dieses Geräts.
-- p_zeiten: [{"zeit": "2026-12-30T17:00:00.000Z", "wo": "tisch"}], p_tun: [{"nr", "zeit", "was", "mehr"}].
-- Fehler: 'ungültige Kennung', 'zu viel auf einmal', 'zu viele Geräte', 'zu viele neue Geräte'.
create or replace function tutto_melden(p_geraet text, p_wer text, p_fassung text, p_als_app boolean,
                                        p_zeiten jsonb default '[]'::jsonb, p_tun jsonb default '[]'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_wer text := left(btrim(regexp_replace(coalesce(p_wer, ''), '[[:cntrl:]]+', ' ', 'g')), 20);
  v_fassung text := case when coalesce(p_fassung, '') ~ '^[a-z][0-9]{1,4}$' then p_fassung else '' end;
  n_zeiten integer := 0;
  n_tun integer := 0;
begin
  if p_geraet is null or p_geraet !~ '^[a-z0-9]{16,40}$' then
    raise exception 'ungültige Kennung';
  end if;
  if p_zeiten is null or jsonb_typeof(p_zeiten) <> 'array' or jsonb_array_length(p_zeiten) > 300
     or p_tun is null or jsonb_typeof(p_tun) <> 'array' or jsonb_array_length(p_tun) > 300 then
    raise exception 'zu viel auf einmal';
  end if;
  -- Wer 120 Tage still war, fällt weg (mit seinen Zeiten und Ereignissen) – bei jedem Aufruf, nicht erst, wenn
  -- ein neues Gerät Platz braucht.
  delete from tutto_geraet where zuletzt < now() - interval '120 days' and geraet <> p_geraet;
  if not exists (select 1 from tutto_geraet where geraet = p_geraet) then
    if (select count(*) from tutto_geraet) >= 300 then
      raise exception 'zu viele Geräte';
    end if;
    if (select count(*) from tutto_geraet where erstmals > now() - interval '1 day') >= 40 then
      raise exception 'zu viele neue Geräte';
    end if;
  end if;
  insert into tutto_geraet (geraet, wer, fassung, als_app)
    values (p_geraet, v_wer, v_fassung, coalesce(p_als_app, false))
    on conflict (geraet) do update
      set wer = excluded.wer, fassung = excluded.fassung, als_app = excluded.als_app, zuletzt = now();

  insert into tutto_nutzung (geraet, eimer, wo, zeit)
  select p_geraet, t.eimer, t.wo, min(t.z)
  from (select floor(extract(epoch from y.z) / 120)::bigint as eimer, y.wo, y.z
        from (select case when coalesce(x ->> 'zeit', '') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$'
                          then (x ->> 'zeit')::timestamptz end as z,
                     x ->> 'wo' as wo
              from jsonb_array_elements(p_zeiten) x
              where jsonb_typeof(x) = 'object') y
        where y.z is not null and y.z > now() - interval '30 days' and y.z < now() + interval '5 minutes'
          and y.wo in ('start', 'lobby', 'tisch', 'training')) t
  group by t.eimer, t.wo
  on conflict (geraet, eimer, wo) do nothing;
  get diagnostics n_zeiten = row_count;

  insert into tutto_tun (geraet, nr, zeit, was, mehr)
  select distinct on (t.nr) p_geraet, t.nr, t.z, t.was, t.mehr
  from (select x ->> 'nr' as nr,
               case when coalesce(x ->> 'zeit', '') ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$'
                    then (x ->> 'zeit')::timestamptz end as z,
               x ->> 'was' as was,
               left(btrim(regexp_replace(coalesce(x ->> 'mehr', ''), '[[:cntrl:]]+', ' ', 'g')), 120) as mehr
        from jsonb_array_elements(p_tun) x
        where jsonb_typeof(x) = 'object') t
  where t.nr ~ '^[a-z0-9]{8,24}$'
    and t.was in ('tisch_neu', 'tisch_dazu', 'partie_start', 'partie_ende', 'training_ende', 'installiert')
    and t.z is not null and t.z > now() - interval '30 days' and t.z < now() + interval '5 minutes'
  order by t.nr, t.z
  on conflict (geraet, nr) do nothing;
  get diagnostics n_tun = row_count;

  delete from tutto_nutzung where zeit < now() - interval '120 days';
  delete from tutto_tun where zeit < now() - interval '120 days';
  return jsonb_build_object('zeiten', n_zeiten, 'tun', n_tun);
end $$;

-- „Lieber nicht“: alles von diesem Gerät weg. Die Kennung kennt nur das Gerät selbst.
create or replace function tutto_vergessen(p_geraet text)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  n integer;
begin
  if p_geraet is null or p_geraet !~ '^[a-z0-9]{16,40}$' then
    raise exception 'ungültige Kennung';
  end if;
  delete from tutto_geraet where geraet = p_geraet;   -- nimmt Zeiten und Ereignisse mit
  get diagnostics n = row_count;
  return n;
end $$;

-- Ohne Namen: p_zahlen ist [{"nr": "<zufällig>", "tag": "2026-12-30", "was": "offen" | "training"}]. Jede Nummer
-- zählt einmal – kommt die Antwort nicht an und das Gerät schickt noch einmal, ändert sich nichts.
-- Fehler: 'zu viel auf einmal', 'zu viel gezählt'.
create or replace function tutto_zaehlen(p_zahlen jsonb)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  heute date := (now() at time zone 'Europe/Berlin')::date;
  n integer;
begin
  if p_zahlen is null or jsonb_typeof(p_zahlen) <> 'array' or jsonb_array_length(p_zahlen) > 60 then
    raise exception 'zu viel auf einmal';
  end if;
  delete from tutto_gezaehlt where zeit < now() - interval '40 days';
  if (select count(*) from tutto_gezaehlt) >= 20000 then
    raise exception 'zu viel gezählt';
  end if;
  with gemeldet as (
    select distinct on (y.nr) y.nr, y.tag::date as tag, y.was
    from (select x ->> 'nr' as nr, x ->> 'tag' as tag, x ->> 'was' as was
          from jsonb_array_elements(p_zahlen) x
          where jsonb_typeof(x) = 'object') y
    where y.nr ~ '^[a-z0-9]{12,24}$' and y.was in ('offen', 'training')
      and y.tag ~ '^\d{4}-\d{2}-\d{2}$'
      and case when y.tag ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then y.tag >= to_char(heute - 30, 'YYYY-MM-DD') and y.tag <= to_char(heute + 1, 'YYYY-MM-DD') else false end
    order by y.nr
  ), neu as (
    insert into tutto_gezaehlt (nr) select g.nr from gemeldet g
    on conflict (nr) do nothing
    returning nr
  ), summe as (
    select g.tag, count(*) filter (where g.was = 'offen') as offen, count(*) filter (where g.was = 'training') as training
    from gemeldet g join neu using (nr)
    group by g.tag
  )
  insert into tutto_tage (tag, offen, training)
  select s.tag, s.offen, s.training from summe s
  on conflict (tag) do update
    set offen = least(tutto_tage.offen + excluded.offen, 100000),
        training = least(tutto_tage.training + excluded.training, 100000);
  get diagnostics n = row_count;
  return n;
end $$;

-- Partien am Online-Tisch: Der Server kennt die Regeln nicht, aber der Stand sagt, wann eine Partie zu Ende ist
-- (phase wird 'ende'). Der Trigger zählt das je Tag – ohne Namen, ohne Tisch – und fängt jeden eigenen Fehler
-- ab: Das Zählen darf nie einen Zug am Tisch kaputt machen.
create or replace function tutto_partie_zaehlen()
returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  begin
    if new.stand ->> 'phase' = 'ende' and old.stand ->> 'phase' is distinct from 'ende' then
      insert into tutto_tage (tag, partien) values ((now() at time zone 'Europe/Berlin')::date, 1)
      on conflict (tag) do update set partien = least(tutto_tage.partien + 1, 100000);
    end if;
  exception when others then
    null;
  end;
  return null;
end $$;
drop trigger if exists tutto_partie on tutto_tisch;
create trigger tutto_partie after update on tutto_tisch
  for each row execute function tutto_partie_zaehlen();
comment on trigger tutto_partie on tutto_tisch is 'Tutto t3: zählt beendete Partien je Tag in tutto_tage. Fängt jeden eigenen Fehler ab.';

revoke all on table tutto_geraet, tutto_nutzung, tutto_tun, tutto_tage, tutto_gezaehlt from public, anon, authenticated, service_role;
revoke all on function tutto_melden(text, text, text, boolean, jsonb, jsonb), tutto_vergessen(text), tutto_zaehlen(jsonb),
                       tutto_partie_zaehlen()
  from public, anon, authenticated, service_role;
grant execute on function tutto_melden(text, text, text, boolean, jsonb, jsonb), tutto_vergessen(text), tutto_zaehlen(jsonb)
  to anon;
-- Ende Nutzung
-- ============================================================================================================

-- PostgREST die neuen Funktionen sofort zeigen, statt auf den nächsten Neustart seines Zwischenspeichers zu warten.
notify pgrst, 'reload schema';
