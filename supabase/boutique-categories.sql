-- Rayons de la boutique (lib/site.ts → shopCategories) et sous-rayons. Appliqué le 2026-12-06.
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('Accessoires', 'Evenements', 'Bureau', 'Maison', 'Auto', 'Pratique'));
alter table public.products add column if not exists subcategory text not null default ''
  check (char_length(subcategory) <= 40);

-- Rayon Art (buste, sculptures). Appliqué le 2026-12-10.
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('Accessoires', 'Evenements', 'Bureau', 'Maison', 'Auto', 'Pratique', 'Art'));

-- Rayon Airsoft (holsters, porte-chargeurs, équipement). Appliqué le 2026-12-11.
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('Accessoires', 'Evenements', 'Bureau', 'Maison', 'Auto', 'Pratique', 'Art', 'Airsoft'));
