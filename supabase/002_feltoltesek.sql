-- 2. lépés: a lovasok fotót, videót, hangot csatolhatnak a válaszukhoz.
alter table public.assignments add column if not exists files jsonb not null default '[]'::jsonb;

drop function if exists public.submit_assignment(uuid,int,int,text);
create or replace function public.submit_assignment(p_id uuid, p_score int, p_total int, p_answer text, p_files jsonb default '[]'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare f jsonb := coalesce(p_files, '[]'::jsonb);
begin
  if jsonb_typeof(f) <> 'array' or jsonb_array_length(f) > 10 then
    raise exception 'Legfeljebb 10 fájlt csatolhatsz.';
  end if;
  update public.assignments
     set status = 'done', score = p_score, total = p_total,
         answer = left(p_answer, 4000), files = f, completed_at = now()
   where id = p_id and rider_id = public.my_rider_id();
  if not found then raise exception 'Nincs ilyen feladatod.'; end if;
end $$;
grant execute on function public.submit_assignment(uuid,int,int,text,jsonb) to authenticated;

-- Privát tárhely a lovasok feltöltéseinek: mindenki csak a saját mappájába ír,
-- olvasni a saját fájljait és az oktató mindent tud (aláírt, lejáró linkkel).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('answers', 'answers', false, 52428800, array['image/*','video/*','audio/*'])
on conflict (id) do update set public = false, file_size_limit = 52428800, allowed_mime_types = array['image/*','video/*','audio/*'];

drop policy if exists answers_insert on storage.objects;
create policy answers_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'answers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists answers_select on storage.objects;
create policy answers_select on storage.objects for select to authenticated
  using (bucket_id = 'answers' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists answers_delete on storage.objects;
create policy answers_delete on storage.objects for delete to authenticated
  using (bucket_id = 'answers' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
