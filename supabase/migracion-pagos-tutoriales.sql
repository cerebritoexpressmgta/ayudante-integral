-- =====================================================================
--  AYUDANTE INTEGRAL · Reporte de pagos + Tutoriales
--  Ejecutar UNA vez en Supabase → SQL Editor. Es idempotente (se puede repetir).
--  Seguridad: RLS activado SIN políticas (solo el backend con la service_role puede leer o escribir).
-- =====================================================================

-- ---------- Pagos reportados por los clientes (los revisa el administrador) ----------
create table if not exists pagos_reportados (
  id            bigint generated always as identity primary key,
  uid           text not null references usuarios(uid) on update cascade on delete cascade,
  correo        text not null default '',
  nombre        text not null default '',
  plan          text not null default '',
  ciclo         text not null default 'Mensual',
  monto         numeric(12,2) not null default 0,
  metodo        text not null default '',
  fecha_pago    date,
  referencia    text not null default '',
  nota          text not null default '',
  comprobante   text not null default '',       -- ruta del archivo en el bucket privado "comprobantes"
  estado        text not null default 'Pendiente',   -- Pendiente / Confirmado / Rechazado
  motivo        text not null default '',       -- motivo del rechazo (lo ve el cliente)
  creado        timestamptz not null default now(),
  revisado      timestamptz,
  revisado_por  text not null default ''
);
-- un cliente solo puede tener UN reporte pendiente a la vez
create unique index if not exists pagos_reportados_uno_pendiente on pagos_reportados (uid) where estado = 'Pendiente';
create index if not exists pagos_reportados_uid_idx on pagos_reportados (uid, id desc);
alter table pagos_reportados enable row level security;

-- ---------- Tutoriales (video + pasos por pestaña; los edita el administrador) ----------
create table if not exists tutoriales (
  clave        text primary key,
  panel        text not null default 'usuario',   -- usuario / admin
  titulo       text not null default '',
  descripcion  text not null default '',
  pasos        text not null default '',          -- un paso por línea
  video_url    text not null default '',
  orden        int  not null default 0,
  actualizado  timestamptz not null default now()
);
alter table tutoriales enable row level security;

-- ---------- Almacenamiento ----------
-- Comprobantes de pago: PRIVADO (solo se ven con un enlace temporal que genera el servidor al administrador)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Videos de tutoriales: público (los ven todos los usuarios), máximo 50 MB cada uno
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutoriales', 'tutoriales', true, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;
