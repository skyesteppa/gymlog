-- Gymlog · v7: "Samen tillen" — totaal getilde kilo's per profiel (berekend op het eigen toestel).
alter table public.profiles add column if not exists lifted_kg numeric not null default 0 check (lifted_kg >= 0 and lifted_kg < 1000000000);
