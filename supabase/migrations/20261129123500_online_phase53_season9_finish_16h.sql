-- MODO ONLINE — Fase 53: a temporada 9 termina no domingo 29/11/2026 até as 16:00.
-- Pedido do dono do jogo: cada rodada restante joga TODAS as partidas ao mesmo tempo (exceção à regra de no máximo
-- duas por campeonato), uma rodada a cada 15 minutos, e ninguém joga cansado:
--  • on_s9_fresh (tick a cada minuto): enquanto a temporada 9 estiver em andamento, todo jogador fora de partida ao vivo
--    fica com condição 100. Some sozinho quando a temporada termina.
--  • on_plan_group: na temporada 9, a partir do slot 40, todas as partidas de uma rodada começam juntas.
-- Horários: restante do slot 40 já; 41 às 13:00; semi da copa (volta) 13:15; 42 13:30; 43 13:45; 44 14:00;
-- acesso da B (ida) 14:15; final da copa (ida) 14:30; acesso da B (volta) 14:45; final da copa (volta) 15:00.

create or replace function public.on_s9_fresh(p_now timestamptz,p_new_day boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.on_seasons where id=9 and status='live') then return; end if;
 update public.on_players p set cond=100 where p.cond<100 and p.club_id in(select id from public.on_clubs where season_id=9)
  and not exists(select 1 from public.on_match_players mp join public.on_matches m on m.fixture_id=mp.fixture_id
   where m.status='live' and mp.club_id=p.club_id);
end $$;
revoke all on function public.on_s9_fresh(timestamptz,boolean) from public,anon,authenticated;
update public.on_config set tick_hooks=array_append(tick_hooks,'on_s9_fresh') where not ('on_s9_fresh'=any(tick_hooks));

-- fila: na reta final da temporada 9, a rodada inteira começa junta
create or replace function public.on_plan_group(p_season smallint,p_slot int,p_grp text,p_partner boolean default true) returns void
language plpgsql security definer set search_path=public as $$
declare r record;l1 timestamptz;l2 timestamptz;t timestamptz;gap interval:=interval '13 minutes';
 v_floor timestamptz:=date_trunc('minute',now())+interval '1 minute';v_start timestamptz:=public.on_turn_start(p_season,p_slot);
begin
 if p_slot<coalesce((select (cal->>'min_slot')::int from public.on_seasons where id=p_season),0) and p_slot<100 then return; end if;
 if p_season=9 and (p_slot>=40) then
  update public.on_fixtures f set kickoff=greatest(v_start,v_floor) where f.season_id=p_season and f.slot=p_slot and f.status='sched'
   and case when p_grp='K' then f.comp='C' else f.comp='L' and f.div=p_grp end and f.kickoff is distinct from greatest(v_start,v_floor);
  return;
 end if;
 l1:=greatest(v_start,v_floor);l2:=l1;
 for r in select f.kickoff from public.on_fixtures f where f.season_id=p_season and f.slot=p_slot and f.status='live'
   and case when p_grp='K' then f.comp='C' else f.comp='L' and f.div=p_grp end order by f.kickoff loop
  t:=greatest(date_trunc('minute',r.kickoff)+gap,v_floor);
  if l1<=l2 then l1:=greatest(l1,t); else l2:=greatest(l2,t); end if;
 end loop;
 for r in select f.id,f.kickoff from public.on_fixtures f
   left join lateral(select max(g.kickoff) t from public.on_fixtures g where p_partner and g.season_id=f.season_id
     and g.kickoff<v_start and g.id<>f.id and (g.home in(f.home,f.away) or g.away in(f.home,f.away))) pt on true
  where f.season_id=p_season and f.slot=p_slot and f.status='sched'
   and case when p_grp='K' then f.comp='C' else f.comp='L' and f.div=p_grp end
  order by case when p_partner then pt.t end nulls first,case when p_partner then null else f.kickoff end,
   public.sim_hash01(p_season||':'||p_slot||':'||f.id),f.id loop
  if l1<=l2 then t:=l1;l1:=l1+gap; else t:=l2;l2:=l2+gap; end if;
  if r.kickoff is distinct from t then update public.on_fixtures set kickoff=t where id=r.id and status='sched'; end if;
 end loop;
end $$;

do $$ declare r record;
begin
 if not exists(select 1 from public.on_seasons where id=9 and status='live') then return; end if;
 insert into public.on_turns(season_id,slot,at) values
  (9,40,now()),
  (9,41,timestamp '2026-11-29 13:00' at time zone 'America/Sao_Paulo'),
  (9,109,timestamp '2026-11-29 13:15' at time zone 'America/Sao_Paulo'),
  (9,42,timestamp '2026-11-29 13:30' at time zone 'America/Sao_Paulo'),
  (9,43,timestamp '2026-11-29 13:45' at time zone 'America/Sao_Paulo'),
  (9,44,timestamp '2026-11-29 14:00' at time zone 'America/Sao_Paulo'),
  (9,45,timestamp '2026-11-29 14:15' at time zone 'America/Sao_Paulo'),
  (9,110,timestamp '2026-11-29 14:30' at time zone 'America/Sao_Paulo'),
  (9,46,timestamp '2026-11-29 14:45' at time zone 'America/Sao_Paulo'),
  (9,111,timestamp '2026-11-29 15:00' at time zone 'America/Sao_Paulo')
 on conflict(season_id,slot) do update set at=excluded.at;
 for r in select distinct slot,case when comp='C' then 'K' else div end g from public.on_fixtures where season_id=9 and status='sched' loop
  perform public.on_plan_group(9::smallint,r.slot,r.g,false);
 end loop;
 perform public.on_s9_fresh(now(),false);
end $$;
