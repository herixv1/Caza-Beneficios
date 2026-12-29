-- Esquema de cuentas/sync de Corevia para Supabase — NO EJECUTADO.
--
-- Este archivo es solo la definición preparada. No se ha ejecutado en
-- ningún proyecto: no existe proyecto Supabase de Corevia, ni tabla, ni
-- cuentas. Si algún día se activa la función (ver README.md), una
-- persona deberá crear el proyecto y ejecutar este SQL manualmente en
-- el editor SQL de Supabase, revisándolo antes.
--
-- Seguridad: el cliente web solo usaría la clave pública «anon» del
-- proyecto junto con Row Level Security (RLS). La clave «anon» no es
-- un secreto: lo que protege los datos son las políticas de abajo, que
-- limitan cada fila a su propietario (auth.uid() = user_id). Nunca se
-- debe usar en el navegador ninguna clave privilegiada de servidor
-- (las que saltan RLS): esa clase de clave no aparece aquí ni debe
-- aparecer en el cliente.
--
-- Modelo: una fila por usuario con su perfil, progreso y favoritos.

create table if not exists public.corevia_estado (
  user_id uuid primary key
    references auth.users (id) on delete cascade,
  perfil jsonb not null default '{}'::jsonb
    check (jsonb_typeof(perfil) = 'object'),
  progreso jsonb not null default '{}'::jsonb
    check (jsonb_typeof(progreso) = 'object'),
  favoritos jsonb not null default '[]'::jsonb
    check (jsonb_typeof(favoritos) = 'array'),
  -- Versión para concurrencia optimista: el adaptador inserta con 1 y
  -- actualiza condicionando a la versión leída (ver supabase-adapter.js).
  version integer not null default 1
    check (version >= 1),
  actualizado_en timestamptz not null default now()
);

comment on table public.corevia_estado is
  'Estado sincronizado por usuario de Corevia (perfil, progreso, favoritos). Una fila por usuario; acceso solo del propietario vía RLS.';

-- Row Level Security: sin políticas aplicables, nadie accede.
alter table public.corevia_estado enable row level security;

-- Permisos de tabla: solo usuarios autenticados; el rol anónimo no
-- tiene acceso a la tabla (y sin sesión tampoco hay auth.uid()).
revoke all on table public.corevia_estado from anon;
grant select, insert, update, delete
  on table public.corevia_estado to authenticated;

-- Políticas: cada quien solo ve y toca su propia fila.
-- (drop ... if exists hace el script re-ejecutable sin duplicarlas.)

drop policy if exists corevia_estado_select_propio on public.corevia_estado;
create policy corevia_estado_select_propio
  on public.corevia_estado
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists corevia_estado_insert_propio on public.corevia_estado;
create policy corevia_estado_insert_propio
  on public.corevia_estado
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists corevia_estado_update_propio on public.corevia_estado;
create policy corevia_estado_update_propio
  on public.corevia_estado
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists corevia_estado_delete_propio on public.corevia_estado;
create policy corevia_estado_delete_propio
  on public.corevia_estado
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Notas:
-- * Borrar el usuario de Auth borra su fila (on delete cascade).
-- * No hay políticas para el rol anónimo ni acceso público de lectura:
--   los favoritos/perfil de una persona no son datos públicos.
-- * actualizado_en lo escribe el adaptador en cada guardado; el
--   default now() cubre inserciones hechas fuera del adaptador.
