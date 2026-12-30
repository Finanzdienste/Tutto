-- Tutto – Online-Tische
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

-- PostgREST die neuen Funktionen sofort zeigen, statt auf den nächsten Neustart seines Zwischenspeichers zu warten.
notify pgrst, 'reload schema';
