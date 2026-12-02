-- Kode verifikasi email (6 digit, disimpan sebagai hash). Hanya Edge Function verify-email (service role) yang boleh mengakses.
create table if not exists public.email_codes (
  uid text primary key,
  code_hash text,
  expires_at timestamptz not null default now(),
  attempts int not null default 0,
  sent_at timestamptz not null default now(),
  window_start timestamptz not null default now(),
  sends int not null default 1
);

alter table public.email_codes enable row level security;
-- sengaja tanpa policy: anon dan authenticated tidak bisa membaca atau menulis; service role melewati RLS.
revoke all on public.email_codes from anon, authenticated;
