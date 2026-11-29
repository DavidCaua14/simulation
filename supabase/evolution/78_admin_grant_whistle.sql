-- Painel do administrador → Jogadores: enviar (ou retirar) Apitos de Ouro.
--  • Positivo: vai para a caixa de entrada como premiação (inbox_claim já entrega golden_whistle em on_items). Até 50.
--  • Negativo: retira na hora do estoque da conta (on_items), sem deixar negativo, com aviso ao jogador.
--  • A lista de jogadores mostra quantos Apitos de Ouro cada conta tem.

create or replace function public.admin_player_grant(p_career uuid, p_currency text, p_amount integer, p_reason text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare label text;v_user uuid;v_have int;v_take int;
begin
 perform public.admin_assert();
 if p_currency not in('coins','diamonds','bonus_energy','golden_whistle') then raise exception 'Escolha moedas, diamantes, energia ou Apito de Ouro.';end if;
 if p_amount is null or p_amount=0 or abs(p_amount)>1000000 then raise exception 'Valor inválido (até 1.000.000).';end if;
 if p_currency='golden_whistle' and abs(p_amount)>50 then raise exception 'Apito de Ouro: até 50 por vez.';end if;
 if length(trim(coalesce(p_reason,'')))<3 then raise exception 'Informe o motivo.';end if;
 select user_id into v_user from public.careers where id=p_career and status='active';
 if v_user is null then raise exception 'Jogador não encontrado.';end if;
 label:=case p_currency when 'coins' then 'moedas' when 'diamonds' then 'diamantes' when 'golden_whistle' then 'Apitos de Ouro' else 'de energia' end;
 if p_amount>0 then
  perform public.admin_notify(p_career,'reward','Você recebeu uma premiação',trim(p_reason),jsonb_build_object(p_currency,p_amount));
 elsif p_currency='golden_whistle' then
  select coalesce(qty,0) into v_have from public.on_items where user_id=v_user and item='golden_whistle' for update;
  v_take:=least(coalesce(v_have,0),abs(p_amount));
  if v_take<=0 then raise exception 'O jogador não tem Apito de Ouro para retirar.';end if;
  update public.on_items set qty=qty-v_take where user_id=v_user and item='golden_whistle';
  perform public.admin_notify(p_career,'removal','Ajuste nos seus itens',
   'Foram retirados '||v_take||' '||case when v_take=1 then 'Apito de Ouro' else 'Apitos de Ouro' end||'. Motivo: '||trim(p_reason));
 else
  perform public.econ_apply(p_career,p_currency,p_amount,'admin_grant','admin:'||gen_random_uuid());
  perform public.admin_notify(p_career,'removal','Ajuste na sua carteira',
   'Foram retirados '||public.fmt_br(abs(p_amount))||' '||label||'. Motivo: '||trim(p_reason));
 end if;
 insert into public.admin_actions(admin_id,action,career_id,detail)
 values(auth.uid(),'grant',p_career,jsonb_build_object('currency',p_currency,'amount',case when p_currency='golden_whistle' and p_amount<0 then -v_take else p_amount end,
  'reason',left(trim(p_reason),200),'inbox',p_amount>0));
 return(select jsonb_build_object('coins',c.coins,'diamonds',c.diamonds,'bonus_energy',c.bonus_energy,'inbox',p_amount>0,
  'golden_whistle',coalesce((select qty from public.on_items i where i.user_id=c.user_id and i.item='golden_whistle'),0)) from public.careers c where c.id=p_career);
end $$;

create or replace function public.admin_players(p_query text default ''::text, p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare q text:=nullif(trim(coalesce(p_query,'')),'');
begin
 perform public.admin_assert();
 return(select coalesce(jsonb_agg(p order by p.last_sign_in_at desc nulls last,p.created_at desc),'[]') from(
  select c.id,c.nickname,u.email,c.level,c.xp,c.coins,c.diamonds,c.energy,c.bonus_energy,c.created_at,u.last_sign_in_at,
   mc.club_id,mc.status as coach_status,exists(select 1 from public.cw_world w where w.career_id=c.id) as in_seasons,
   coalesce((select i.qty from public.on_items i where i.user_id=c.user_id and i.item='golden_whistle'),0) as golden_whistle
  from public.careers c join auth.users u on u.id=c.user_id left join public.mgr_coach mc on mc.career_id=c.id
  where c.status='active' and (q is null or c.nickname ilike '%'||left(q,60)||'%' or u.email ilike '%'||left(q,60)||'%')
  order by u.last_sign_in_at desc nulls last,c.created_at desc limit least(greatest(coalesce(p_limit,50),1),200)) p);
end $$;
