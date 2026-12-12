-- Photo chosen in the admin for a category card on the home page. Null = automatic (newest product photo in that category).
alter table categories add column if not exists image text;
