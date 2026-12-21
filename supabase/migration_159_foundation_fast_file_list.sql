-- 159: Foundation, the teacher's Decks page took about 6 seconds, because the storage rule asked "is this the teacher?" again for every file.
-- Now it asks once per request. Who can read what is the same. Run it again if migration 153 is ever run again.
begin;
drop policy if exists "fcourse files read" on storage.objects;
create policy "fcourse files read" on storage.objects for select to authenticated
  using (bucket_id = 'fcourse' and ((select is_teacher()) or fcourse_can_read_object(name)));
commit;
