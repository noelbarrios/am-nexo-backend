-- =====================================================================
-- IMPULSA v3.0 · db/schema.sql · PostgreSQL 15
-- Convención: tablas y columnas en inglés (snake_case), comentarios en español.
-- Dinero: NUMERIC(18,8) (las tareas pagan fracciones de centavo).
-- Mensajes de error de negocio: 'IMPULSA:<codigo>' para que FastAPI los mapee.
--
-- REGLAS DE NEGOCIO IMPLEMENTADAS AQUÍ (no en la app):
--  1. Tareas 1..3 del día = 100% IMPULSA (mantenimiento). Desde la #4: 80% usuario / 20% IMPULSA.
--  2. Referidos 15% / 5% / 2% calculados sobre lo que gana el usuario (80%) y
--     pagados desde el margen de IMPULSA (20%), con tope para que nunca quede negativo.
--  3. Bonos (racha, Power Hour, ruleta) salen de la cuenta 'incentives', no del margen.
--  4. Saldo = libro mayor inmutable (movements). users.balance es caché verificable.
--  5. P2P (karma) no tiene ninguna columna monetaria: cortafuegos de economías.
--  6. Retiros: cola con límites por nivel de confianza, KYC >= $500/mes y FOR UPDATE SKIP LOCKED.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS citext;    -- emails sin distinguir mayúsculas

-- ---------------------------------------------------------------------
-- 0. TIPOS ENUMERADOS
-- ---------------------------------------------------------------------
CREATE TYPE user_role          AS ENUM ('user','support','admin');
CREATE TYPE user_status        AS ENUM ('pending_verification','active','suspended','blocked','deleted');
CREATE TYPE kyc_status         AS ENUM ('none','required','pending','approved','rejected');
CREATE TYPE social_platform    AS ENUM ('instagram','tiktok','facebook','youtube','x','linkedin');
CREATE TYPE task_action        AS ENUM ('view','like','follow','subscribe','page_like','connection','comment');
CREATE TYPE account_age        AS ENUM ('lt_1m','m1_3','m3_6','gt_6m');
CREATE TYPE account_status     AS ENUM ('active','paused','blocked','unlinked');
CREATE TYPE verification_status AS ENUM ('pending','manual_review','approved','rejected');
CREATE TYPE movement_type      AS ENUM (
  'task_payment','referral_commission','bonus','deposit',
  'withdrawal','withdrawal_refund','smm_purchase','smm_refund',
  'store_purchase','store_refund','adjustment','clawback');
CREATE TYPE withdrawal_status  AS ENUM ('queued','processing','sent','completed','rejected','failed','cancelled');
CREATE TYPE crypto_method      AS ENUM ('usdt_trc20','ltc','btc');
CREATE TYPE warning_level      AS ENUM ('yellow','orange','red');
CREATE TYPE p2p_level          AS ENUM ('bronze','silver','gold','diamond');
CREATE TYPE p2p_mode           AS ENUM ('realtime','mailbox','async');
CREATE TYPE p2p_offer_status   AS ENUM ('open','matched','cancelled','expired');
CREATE TYPE p2p_contract_status AS ENUM ('pending_accept','active','completed','expired','disputed','cancelled');
CREATE TYPE smm_tier           AS ENUM ('standard','premium','vip');
CREATE TYPE smm_status         AS ENUM ('pending','in_progress','partial','completed','cancelled','refunded','provider_error');
CREATE TYPE store_product      AS ENUM ('cubacel','gold','gift_card','topup_latam','esim','tron_energy','visa_virtual');
CREATE TYPE store_status       AS ENUM ('pending','completed','failed','refunded');
CREATE TYPE ledger_account     AS ENUM ('operating','incentives','reserve');
CREATE TYPE notif_priority     AS ENUM ('critical','important','retention');
CREATE TYPE code_purpose       AS ENUM ('signup','pin_recovery','new_device');

-- ---------------------------------------------------------------------
-- 1. CONFIGURACIÓN (cambiar reglas sin redeploy)
-- ---------------------------------------------------------------------
CREATE TABLE app_config (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  description text,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO app_config(key, value, description) VALUES
 ('maintenance_tasks_per_day', '3',     'Tareas diarias 100% IMPULSA (Modo Wartime puede subirlo a 5)'),
 ('user_share',                '0.80',  'Parte del usuario desde la tarea #4'),
 ('platform_share',            '0.20',  'Parte de IMPULSA desde la tarea #4'),
 ('referral_rate_l1',          '0.15',  'Comisión nivel 1 (de por vida)'),
 ('referral_rate_l2',          '0.05',  'Comisión nivel 2'),
 ('referral_rate_l3',          '0.02',  'Comisión nivel 3'),
 ('referral_base',             '"user_share"', 'Base de cálculo: user_share | platform_share'),
 ('xp_per_paid_task',          '10',    'XP por tarea pagada'),
 ('xp_maintenance_bonus',      '50',    'XP al completar las tareas de mantenimiento del día'),
 ('kyc_threshold_monthly',     '500',   'KYC obligatorio al alcanzar este acumulado mensual de retiros (USD)'),
 ('withdraw_min_amount',       '1.00',  'Retiro mínimo (USD)'),
 ('withdraw_fee_pct',          '0.01',  'Comisión de retiro'),
 ('withdraw_fee_pct_gold',     '0.008', 'Comisión de retiro con Plan GOLD'),
 ('withdraw_max_attempts',     '5',     'Reintentos antes de marcar retiro como fallido y reembolsar'),
 ('withdraw_limits', '{"1":{"daily":5,"monthly":50,"delay_hours":24},"2":{"daily":20,"monthly":200,"delay_hours":12},"3":{"daily":50,"monthly":500,"delay_hours":6},"4":{"daily":100,"monthly":1000,"delay_hours":1}}',
   'Límites de retiro por nivel de confianza'),
 ('wartime_active',            'false', 'Modo Wartime activo'),
 ('wartime_pause_withdrawals', 'true',  'En Wartime pausar retiros'),
 ('reserve_pct',               '0.30',  'Fondo de reserva sobre recargas y compras'),
 ('push_daily_limit',          '3',     'Máximo de push no críticos por día'),
 ('invite_default_max_uses',   '5',     'Usos por código de invitación de usuario'),
 ('max_social_accounts_per_platform','2','Máx. cuentas por red social'),
 ('max_active_devices',        '3',     'Máx. dispositivos activos por usuario');

CREATE FUNCTION fn_cfg(p_key text) RETURNS jsonb LANGUAGE sql STABLE AS
$$ SELECT value FROM app_config WHERE key = p_key $$;

CREATE FUNCTION fn_cfg_num(p_key text) RETURNS numeric LANGUAGE sql STABLE AS
$$ SELECT (value #>> '{}')::numeric FROM app_config WHERE key = p_key $$;

CREATE FUNCTION fn_set_updated_at() RETURNS trigger LANGUAGE plpgsql AS
$$ BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ---------------------------------------------------------------------
-- 2. USUARIOS
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email              citext NOT NULL UNIQUE,
  display_name       text NOT NULL,
  password_hash      text,                       -- NULL si entra por OAuth
  oauth_provider     text CHECK (oauth_provider IN ('google','facebook')),
  oauth_subject      text,
  role               user_role   NOT NULL DEFAULT 'user',
  status             user_status NOT NULL DEFAULT 'pending_verification',
  email_verified_at  timestamptz,
  timezone           text NOT NULL DEFAULT 'America/Havana',
  country            char(2),
  -- 2FA con PIN de 4 dígitos (hash con bcrypt + pepper en la app; nunca el PIN en claro)
  pin_hash           text,
  pin_set_at         timestamptz,
  pin_failed_attempts smallint NOT NULL DEFAULT 0,
  pin_locked_until   timestamptz,
  -- Dinero (caché del libro mayor; ver v_balance_mismatch)
  balance            numeric(18,8) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  balance_frozen     boolean NOT NULL DEFAULT false,   -- alerta naranja/roja
  withdrawals_blocked boolean NOT NULL DEFAULT false,
  -- Confianza invisible (1 Novato, 2 Confiable, 3 Experto, 4 Élite)
  trust_level        smallint NOT NULL DEFAULT 1 CHECK (trust_level BETWEEN 1 AND 4),
  tasks_approved     int NOT NULL DEFAULT 0,
  tasks_rejected     int NOT NULL DEFAULT 0,
  -- KYC (lo hace QvaPay; aquí solo el estado)
  kyc_status         kyc_status NOT NULL DEFAULT 'none',
  kyc_checked_at     timestamptz,
  qvapay_user_id     text,
  gold_until         timestamptz,
  -- Gamificación
  xp                 bigint NOT NULL DEFAULT 0,
  global_level       smallint NOT NULL DEFAULT 1 CHECK (global_level BETWEEN 1 AND 6),
  streak_days        int NOT NULL DEFAULT 0,
  streak_best        int NOT NULL DEFAULT 0,
  last_streak_date   date,
  streak_shields     smallint NOT NULL DEFAULT 0,
  -- P2P (karma; SIN dinero)
  p2p_karma          int NOT NULL DEFAULT 100 CHECK (p2p_karma >= 0),
  p2p_banned         boolean NOT NULL DEFAULT false,
  p2p_exchanges      int NOT NULL DEFAULT 0,
  p2p_rating_sum     int NOT NULL DEFAULT 0,
  p2p_rating_count   int NOT NULL DEFAULT 0,
  p2p_level          p2p_level NOT NULL DEFAULT 'bronze',
  -- Referidos
  referred_by        uuid REFERENCES users(id),
  last_seen_at       timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,                -- soft-delete: nunca borramos datos
  CHECK (password_hash IS NOT NULL OR oauth_provider IS NOT NULL),
  CHECK (referred_by IS NULL OR referred_by <> id),
  UNIQUE (oauth_provider, oauth_subject)
);
CREATE INDEX ix_users_referred_by ON users(referred_by);
CREATE INDEX ix_users_status      ON users(status) WHERE deleted_at IS NULL;
CREATE INDEX ix_users_last_seen   ON users(last_seen_at);
CREATE TRIGGER trg_users_upd BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TABLE user_notification_prefs (
  user_id        uuid PRIMARY KEY REFERENCES users(id),
  tasks_enabled  boolean NOT NULL DEFAULT true,
  p2p_enabled    boolean NOT NULL DEFAULT true,
  promos_enabled boolean NOT NULL DEFAULT false,
  silence_until  timestamptz,
  fcm_tokens     text[] NOT NULL DEFAULT '{}'
);

CREATE FUNCTION fn_user_defaults() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO user_notification_prefs(user_id) VALUES (NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_user_defaults AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION fn_user_defaults();

-- Códigos por correo (verificación de registro, recuperación de PIN). Se guarda el HASH.
CREATE TABLE email_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id),
  purpose    code_purpose NOT NULL,
  code_hash  text NOT NULL,
  attempts   smallint NOT NULL DEFAULT 0,       -- máx. 3
  expires_at timestamptz NOT NULL,              -- 10 minutos
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_email_codes_user ON email_codes(user_id, purpose) WHERE used_at IS NULL;

-- Dispositivos / sesiones (máx. 3 activos)
CREATE TABLE user_devices (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id),
  fingerprint        text NOT NULL,
  label              text,
  last_ip            inet,
  refresh_token_hash text,
  trusted_at         timestamptz,
  last_active_at     timestamptz NOT NULL DEFAULT now(),
  revoked_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_device_active ON user_devices(user_id, fingerprint) WHERE revoked_at IS NULL;

CREATE FUNCTION fn_limit_devices() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.revoked_at IS NULL AND
     (SELECT count(*) FROM user_devices WHERE user_id = NEW.user_id AND revoked_at IS NULL)
       >= fn_cfg_num('max_active_devices') THEN
    RAISE EXCEPTION 'IMPULSA:max_dispositivos';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_limit_devices BEFORE INSERT ON user_devices FOR EACH ROW EXECUTE FUNCTION fn_limit_devices();

-- ---------------------------------------------------------------------
-- 3. BETA CERRADA: INVITACIONES Y LISTA DE ESPERA
-- ---------------------------------------------------------------------
CREATE TABLE invitations (
  id            bigserial PRIMARY KEY,
  code          text NOT NULL UNIQUE CHECK (code = upper(code) AND code ~ '^[A-Z0-9]{6,12}$'),
  owner_user_id uuid REFERENCES users(id),      -- NULL = código sembrado por admin
  max_uses      int NOT NULL DEFAULT 5 CHECK (max_uses > 0),
  uses          int NOT NULL DEFAULT 0 CHECK (uses >= 0),
  active        boolean NOT NULL DEFAULT true,
  expires_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (uses <= max_uses)
);
CREATE INDEX ix_invitations_owner ON invitations(owner_user_id);

CREATE TABLE invitation_uses (
  invitation_id bigint NOT NULL REFERENCES invitations(id),
  -- FK diferida: la app genera el UUID, llama a fn_consumir_invitacion y luego inserta el usuario en la misma transacción
  user_id       uuid   NOT NULL UNIQUE REFERENCES users(id) DEFERRABLE INITIALLY DEFERRED,
  used_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (invitation_id, user_id)
);

CREATE TABLE waitlist (
  id         bigserial PRIMARY KEY,
  email      citext NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  invited_at timestamptz
);

-- Consume un código de forma atómica. Devuelve el dueño (NULL si es código admin).
-- Llamar en la MISMA transacción que el INSERT del usuario (usar referred_by = resultado).
CREATE FUNCTION fn_consumir_invitacion(p_code text, p_new_user uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE inv invitations%ROWTYPE;
BEGIN
  SELECT * INTO inv FROM invitations WHERE code = upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND OR NOT inv.active OR (inv.expires_at IS NOT NULL AND inv.expires_at < now()) THEN
    RAISE EXCEPTION 'IMPULSA:codigo_invalido';
  END IF;
  IF inv.uses >= inv.max_uses THEN
    RAISE EXCEPTION 'IMPULSA:codigo_agotado';
  END IF;
  UPDATE invitations SET uses = uses + 1 WHERE id = inv.id;
  INSERT INTO invitation_uses(invitation_id, user_id) VALUES (inv.id, p_new_user);
  RETURN inv.owner_user_id;
END $$;

-- Al verificar el correo, el usuario recibe su propio código (enlace ?ref=CODIGO).
CREATE FUNCTION fn_crear_codigo_usuario() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_base text; v_code text; v_try int := 0;
BEGIN
  IF OLD.email_verified_at IS NULL AND NEW.email_verified_at IS NOT NULL THEN
    v_base := upper(regexp_replace(split_part(NEW.display_name, ' ', 1), '[^A-Za-z0-9]', '', 'g'));
    v_base := left(rpad(coalesce(nullif(v_base,''), 'USER'), 4, 'X'), 6);   -- mínimo 4 + año = 8 caracteres
    LOOP
      v_code := v_base || to_char(now(), 'YYYY');
      IF v_try > 0 THEN v_code := left(v_base, 4) || upper(substr(md5(random()::text), 1, 6)); END IF;
      BEGIN
        INSERT INTO invitations(code, owner_user_id, max_uses)
        VALUES (left(v_code, 12), NEW.id, fn_cfg_num('invite_default_max_uses')::int);
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        v_try := v_try + 1;
        IF v_try > 5 THEN RAISE; END IF;
      END;
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_user_code AFTER UPDATE OF email_verified_at ON users
  FOR EACH ROW EXECUTE FUNCTION fn_crear_codigo_usuario();

-- ---------------------------------------------------------------------
-- 4. REFERIDOS (árbol de 3 niveles, de por vida)
-- ---------------------------------------------------------------------
CREATE TABLE referrals (
  referred_id uuid NOT NULL REFERENCES users(id),
  referrer_id uuid NOT NULL REFERENCES users(id),
  level       smallint NOT NULL CHECK (level BETWEEN 1 AND 3),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (referred_id, level),
  CHECK (referred_id <> referrer_id)
);
CREATE INDEX ix_referrals_referrer ON referrals(referrer_id, level);

-- Al crear un usuario con referred_by se materializan los 3 niveles.
CREATE FUNCTION fn_registrar_referidos() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE l2 uuid; l3 uuid;
BEGIN
  IF NEW.referred_by IS NULL THEN RETURN NEW; END IF;
  INSERT INTO referrals(referred_id, referrer_id, level) VALUES (NEW.id, NEW.referred_by, 1);
  SELECT referred_by INTO l2 FROM users WHERE id = NEW.referred_by;
  IF l2 IS NOT NULL THEN
    INSERT INTO referrals(referred_id, referrer_id, level) VALUES (NEW.id, l2, 2);
    SELECT referred_by INTO l3 FROM users WHERE id = l2;
    IF l3 IS NOT NULL THEN
      INSERT INTO referrals(referred_id, referrer_id, level) VALUES (NEW.id, l3, 3);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_user_referrals AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION fn_registrar_referidos();

-- ---------------------------------------------------------------------
-- 5. CUENTAS SOCIALES Y ANTI-BANEO
-- ---------------------------------------------------------------------
CREATE TABLE security_levels (
  level           smallint PRIMARY KEY CHECK (level BETWEEN 1 AND 4),
  name            text NOT NULL,
  color           text NOT NULL,
  age_bracket     account_age NOT NULL UNIQUE,
  daily_total_max int NOT NULL,
  allowed_actions task_action[] NOT NULL
);
INSERT INTO security_levels VALUES
 (1,'Recién nacida','red',   'lt_1m', 10,  '{view,like}'),
 (2,'En calentamiento','yellow','m1_3',25, '{view,like,follow,page_like}'),
 (3,'Estable','green',       'm3_6',  50,  '{view,like,follow,page_like,subscribe,connection}'),
 (4,'Veterana','blue',       'gt_6m', 100, '{view,like,follow,page_like,subscribe,connection,comment}');

-- Límites por plataforma y nivel. 'growth' = follow/subscribe/connection/page_like/comment; 'light' = like/view.
-- Valores iniciales conservadores: AJUSTAR con datos reales de la beta.
CREATE TABLE platform_limits (
  platform             social_platform NOT NULL,
  security_level       smallint NOT NULL REFERENCES security_levels(level),
  daily_growth_max     int NOT NULL,
  daily_light_max      int NOT NULL,
  min_interval_seconds int NOT NULL,
  PRIMARY KEY (platform, security_level)
);
INSERT INTO platform_limits VALUES
 ('instagram',1,10,20,90),('instagram',2,20,35,75),('instagram',3,30,50,45),('instagram',4,50,100,30),
 ('tiktok',1,15,30,60),('tiktok',2,30,50,50),('tiktok',3,50,80,30),('tiktok',4,80,150,20),
 ('facebook',1,15,30,60),('facebook',2,30,50,45),('facebook',3,50,80,30),('facebook',4,80,120,20),
 ('youtube',1,10,50,180),('youtube',2,15,100,150),('youtube',3,25,150,120),('youtube',4,40,200,120),
 ('x',1,15,30,60),('x',2,30,50,50),('x',3,50,80,30),('x',4,80,150,20),
 ('linkedin',1,10,20,240),('linkedin',2,15,30,200),('linkedin',3,20,40,150),('linkedin',4,30,60,120);

CREATE TABLE social_accounts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id),
  platform       social_platform NOT NULL,
  username       citext NOT NULL,
  declared_age   account_age NOT NULL,
  security_level smallint NOT NULL REFERENCES security_levels(level),
  status         account_status NOT NULL DEFAULT 'active',
  paused_until   timestamptz,
  pause_reason   text,
  linked_at      timestamptz NOT NULL DEFAULT now(),
  unlinked_at    timestamptz,                -- cooldown de 48h para re-vincular
  updated_at     timestamptz NOT NULL DEFAULT now()
);
-- Una cuenta real (plataforma+username) solo puede estar activa en un usuario
CREATE UNIQUE INDEX ux_social_active ON social_accounts(platform, username) WHERE status <> 'unlinked';
CREATE INDEX ix_social_user ON social_accounts(user_id) WHERE status <> 'unlinked';
CREATE TRIGGER trg_social_upd BEFORE UPDATE ON social_accounts FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE FUNCTION fn_social_account_rules() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- nivel de seguridad derivado de la antigüedad declarada
  SELECT level INTO NEW.security_level FROM security_levels WHERE age_bracket = NEW.declared_age;
  IF TG_OP = 'INSERT' THEN
    IF (SELECT count(*) FROM social_accounts
         WHERE user_id = NEW.user_id AND platform = NEW.platform AND status <> 'unlinked')
       >= fn_cfg_num('max_social_accounts_per_platform') THEN
      RAISE EXCEPTION 'IMPULSA:max_cuentas_por_red';
    END IF;
    -- cooldown de 48h tras desvincular el mismo usuario
    IF EXISTS (SELECT 1 FROM social_accounts
                WHERE platform = NEW.platform AND username = NEW.username
                  AND user_id = NEW.user_id AND status = 'unlinked'
                  AND unlinked_at > now() - interval '48 hours') THEN
      RAISE EXCEPTION 'IMPULSA:cooldown_revinculacion';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_social_rules BEFORE INSERT OR UPDATE OF declared_age ON social_accounts
  FOR EACH ROW EXECUTE FUNCTION fn_social_account_rules();

-- Actividad diaria por cuenta (para límites y distribución temporal)
CREATE TABLE account_daily_activity (
  social_account_id uuid NOT NULL REFERENCES social_accounts(id),
  activity_date     date NOT NULL,
  growth_count      int NOT NULL DEFAULT 0,
  light_count       int NOT NULL DEFAULT 0,
  total_count        int NOT NULL DEFAULT 0,
  last_action_at    timestamptz,
  PRIMARY KEY (social_account_id, activity_date)
);

-- ¿Puede esta cuenta hacer esta acción ahora? Devuelve 'ok' o un código de motivo.
CREATE FUNCTION fn_cuenta_puede_actuar(p_account uuid, p_action task_action) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE a social_accounts%ROWTYPE; lv security_levels%ROWTYPE; pl platform_limits%ROWTYPE;
        act account_daily_activity%ROWTYPE; v_tz text; v_date date; v_growth boolean;
BEGIN
  SELECT * INTO a FROM social_accounts WHERE id = p_account;
  IF NOT FOUND OR a.status = 'unlinked' THEN RETURN 'cuenta_no_vinculada'; END IF;
  IF a.status = 'blocked' THEN RETURN 'cuenta_bloqueada'; END IF;
  IF a.status = 'paused' AND (a.paused_until IS NULL OR a.paused_until > now()) THEN RETURN 'cuenta_pausada'; END IF;
  SELECT * INTO lv FROM security_levels WHERE level = a.security_level;
  IF NOT (p_action = ANY (lv.allowed_actions)) THEN RETURN 'accion_no_permitida_nivel'; END IF;
  SELECT * INTO pl FROM platform_limits WHERE platform = a.platform AND security_level = a.security_level;
  SELECT timezone INTO v_tz FROM users WHERE id = a.user_id;
  v_date := (now() AT TIME ZONE v_tz)::date;
  SELECT * INTO act FROM account_daily_activity WHERE social_account_id = p_account AND activity_date = v_date;
  IF FOUND THEN
    IF act.total_count >= lv.daily_total_max THEN RETURN 'limite_diario_total'; END IF;
    v_growth := p_action IN ('follow','subscribe','connection','page_like','comment');
    IF v_growth AND act.growth_count >= pl.daily_growth_max THEN RETURN 'limite_diario_crecimiento'; END IF;
    IF NOT v_growth AND act.light_count >= pl.daily_light_max THEN RETURN 'limite_diario_ligeras'; END IF;
    IF act.last_action_at IS NOT NULL
       AND act.last_action_at > now() - make_interval(secs => pl.min_interval_seconds) THEN
      RETURN 'enfriamiento_activo';
    END IF;
  END IF;
  RETURN 'ok';
END $$;

CREATE FUNCTION fn_registrar_accion_cuenta(p_account uuid, p_action task_action) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_tz text; v_date date; v_growth boolean;
BEGIN
  SELECT u.timezone INTO v_tz FROM social_accounts a JOIN users u ON u.id = a.user_id WHERE a.id = p_account;
  v_date := (now() AT TIME ZONE v_tz)::date;
  v_growth := p_action IN ('follow','subscribe','connection','page_like','comment');
  INSERT INTO account_daily_activity(social_account_id, activity_date, growth_count, light_count, total_count, last_action_at)
  VALUES (p_account, v_date, (v_growth)::int, (NOT v_growth)::int, 1, now())
  ON CONFLICT (social_account_id, activity_date) DO UPDATE SET
    growth_count = account_daily_activity.growth_count + (v_growth)::int,
    light_count  = account_daily_activity.light_count  + (NOT v_growth)::int,
    total_count  = account_daily_activity.total_count + 1,
    last_action_at = now();
END $$;

-- ---------------------------------------------------------------------
-- 6. LIBRO MAYOR (movements) Y CUENTAS DE IMPULSA (platform_ledger)
-- ---------------------------------------------------------------------
CREATE TABLE movements (
  id              bigserial PRIMARY KEY,
  user_id         uuid NOT NULL REFERENCES users(id),
  type            movement_type NOT NULL,
  amount          numeric(18,8) NOT NULL CHECK (amount <> 0),   -- + abono, - cargo
  balance_after   numeric(18,8) NOT NULL CHECK (balance_after >= 0),
  ref_type        text,
  ref_id          text,
  description     text,
  metadata        jsonb NOT NULL DEFAULT '{}',
  idempotency_key text UNIQUE,                                  -- evita doble abono por reintentos/webhooks
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_movements_user ON movements(user_id, created_at DESC);
CREATE INDEX ix_movements_ref  ON movements(ref_type, ref_id);

-- Inmutable: los errores se corrigen con un movimiento inverso, nunca con UPDATE/DELETE.
CREATE FUNCTION fn_movements_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'IMPULSA:movements_inmutable'; END $$;
CREATE TRIGGER trg_movements_immutable BEFORE UPDATE OR DELETE ON movements
  FOR EACH ROW EXECUTE FUNCTION fn_movements_immutable();

CREATE TABLE platform_ledger (
  id          bigserial PRIMARY KEY,
  account     ledger_account NOT NULL,
  amount      numeric(18,8) NOT NULL CHECK (amount <> 0),      -- + ingreso, - gasto/pago
  category    text NOT NULL,   -- maintenance, task_commission, referral_payout, bonus_payout, reserve_alloc, smm_margin...
  ref_type    text,
  ref_id      text,
  description text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_pledger_acc ON platform_ledger(account, created_at DESC);
CREATE INDEX ix_pledger_cat ON platform_ledger(category, created_at DESC);
-- Nota: 'reserve' es un registro de segregación (memo) del 30% de recargas; no duplica ingresos de 'operating'.

-- ÚNICA vía para tocar saldos. Bloquea la fila del usuario, valida y registra.
CREATE FUNCTION fn_aplicar_movimiento(
  p_user uuid, p_type movement_type, p_amount numeric,
  p_ref_type text DEFAULT NULL, p_ref_id text DEFAULT NULL,
  p_desc text DEFAULT NULL, p_idem text DEFAULT NULL, p_meta jsonb DEFAULT '{}'
) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_bal numeric; v_frozen boolean; v_new numeric; v_id bigint;
BEGIN
  IF p_idem IS NOT NULL THEN
    SELECT id INTO v_id FROM movements WHERE idempotency_key = p_idem;
    IF FOUND THEN RETURN v_id; END IF;
  END IF;
  SELECT balance, balance_frozen INTO v_bal, v_frozen FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:usuario_no_existe'; END IF;
  IF p_amount < 0 AND v_frozen AND p_type NOT IN ('clawback','adjustment') THEN
    RAISE EXCEPTION 'IMPULSA:saldo_congelado';
  END IF;
  v_new := v_bal + p_amount;
  IF v_new < 0 THEN RAISE EXCEPTION 'IMPULSA:saldo_insuficiente'; END IF;
  UPDATE users SET balance = v_new WHERE id = p_user;
  INSERT INTO movements(user_id, type, amount, balance_after, ref_type, ref_id, description, idempotency_key, metadata)
  VALUES (p_user, p_type, p_amount, v_new, p_ref_type, p_ref_id, p_desc, p_idem, p_meta)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- ---------------------------------------------------------------------
-- 7. TAREAS (PR.SOCIAL) + REPARTO 3 MANTENIMIENTO / 80-20
-- ---------------------------------------------------------------------
CREATE TABLE daily_task_counters (
  user_id             uuid NOT NULL REFERENCES users(id),
  task_date           date NOT NULL,                -- fecha local del usuario
  completed_count     int NOT NULL DEFAULT 0,       -- tareas aprobadas hoy (1..3 = mantenimiento)
  maintenance_done_at timestamptz,                  -- cuándo desbloqueó el P2P hoy
  PRIMARY KEY (user_id, task_date)
);

CREATE TABLE tasks (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users(id),
  social_account_id   uuid NOT NULL REFERENCES social_accounts(id),
  prsocial_order_id   bigint NOT NULL,
  platform            social_platform NOT NULL,
  action              task_action NOT NULL,
  target              text NOT NULL,
  reward_gross        numeric(18,8) NOT NULL CHECK (reward_gross > 0),   -- lo que paga PR.SOCIAL
  -- Se completan al aprobar:
  daily_task_number   int,
  is_maintenance_task boolean,
  user_amount         numeric(18,8),     -- abono al usuario (0 en mantenimiento)
  platform_amount     numeric(18,8),     -- parte bruta de IMPULSA antes de referidos
  referral_paid       numeric(18,8) NOT NULL DEFAULT 0,
  bonus_paid          numeric(18,8) NOT NULL DEFAULT 0,
  verification_status verification_status NOT NULL DEFAULT 'pending',
  verification_method text,              -- screenshot_ai | api | random_audit | manual | instant
  screenshot_key      text,              -- clave en Cloudflare R2
  ai_result           jsonb,
  reject_reason       text,
  assigned_at         timestamptz NOT NULL DEFAULT now(),
  scheduled_for       timestamptz,       -- bloque horario (distribución temporal)
  submitted_at        timestamptz,
  verified_at         timestamptz,
  UNIQUE (user_id, prsocial_order_id),
  CHECK (verification_status <> 'approved' OR daily_task_number IS NOT NULL)
);
CREATE INDEX ix_tasks_user    ON tasks(user_id, assigned_at DESC);
CREATE INDEX ix_tasks_review  ON tasks(verification_status) WHERE verification_status IN ('pending','manual_review');

CREATE FUNCTION fn_nivel_confianza(p_approved int, p_rejected int) RETURNS smallint
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_approved >= 500 AND rate >= 99 THEN 4
    WHEN p_approved >= 201 AND rate >= 98 THEN 3
    WHEN p_approved >= 51  AND rate >= 95 THEN 2
    ELSE 1 END::smallint
  FROM (SELECT CASE WHEN p_approved + p_rejected = 0 THEN 100.0
                    ELSE 100.0 * p_approved / (p_approved + p_rejected) END AS rate) r
$$;

CREATE FUNCTION fn_nivel_global(p_xp bigint) RETURNS smallint LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p_xp >= 25000 THEN 6 WHEN p_xp >= 10000 THEN 5 WHEN p_xp >= 5000 THEN 4
              WHEN p_xp >= 2000 THEN 3 WHEN p_xp >= 500 THEN 2 ELSE 1 END::smallint $$;

-- Cálculo puro del reparto (útil para mostrar el precio al usuario antes de hacer la tarea)
CREATE FUNCTION fn_calcular_reparto(p_reward numeric, p_task_number int)
RETURNS TABLE(is_maintenance boolean, user_amount numeric, platform_amount numeric)
LANGUAGE plpgsql STABLE AS $$
DECLARE v_us numeric := fn_cfg_num('user_share');
BEGIN
  IF p_task_number <= fn_cfg_num('maintenance_tasks_per_day') THEN
    RETURN QUERY SELECT true, 0::numeric, p_reward;
  ELSE
    RETURN QUERY SELECT false, round(p_reward * v_us, 8), p_reward - round(p_reward * v_us, 8);
  END IF;
END $$;

-- Comisiones de referidos pagadas por cada tarea
CREATE TABLE referral_commissions (
  id             bigserial PRIMARY KEY,
  task_id        uuid NOT NULL REFERENCES tasks(id),
  beneficiary_id uuid NOT NULL REFERENCES users(id),
  source_user_id uuid NOT NULL REFERENCES users(id),
  level          smallint NOT NULL CHECK (level BETWEEN 1 AND 3),
  rate           numeric(6,4) NOT NULL,
  base_amount    numeric(18,8) NOT NULL,
  amount         numeric(18,8) NOT NULL CHECK (amount > 0),
  movement_id    bigint NOT NULL REFERENCES movements(id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, level)
);
CREATE INDEX ix_refcomm_benef ON referral_commissions(beneficiary_id, created_at DESC);

-- APROBAR TAREA: corazón financiero. Idempotente y atómica.
-- p_bonus_pct: bono por racha/Power Hour (ej. 0.15). Se paga desde 'incentives'.
CREATE FUNCTION fn_aprobar_tarea(p_task uuid, p_bonus_pct numeric DEFAULT 0, p_method text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  t tasks%ROWTYPE; u users%ROWTYPE; r record;
  v_date date; v_n int; v_maint_limit int; v_maint boolean;
  v_user numeric := 0; v_plat numeric; v_base numeric; v_rate numeric; v_comm numeric;
  v_ref_total numeric := 0; v_bonus numeric := 0; v_mov bigint;
  v_streak int; v_xp bigint; v_unlocked boolean := false;
BEGIN
  SELECT * INTO t FROM tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:tarea_no_existe'; END IF;
  IF t.verification_status NOT IN ('pending','manual_review') THEN
    RETURN jsonb_build_object('already', true, 'status', t.verification_status);
  END IF;

  SELECT * INTO u FROM users WHERE id = t.user_id FOR UPDATE;   -- serializa el contador diario del usuario
  IF u.status <> 'active' THEN RAISE EXCEPTION 'IMPULSA:usuario_no_activo'; END IF;

  v_date := (now() AT TIME ZONE u.timezone)::date;
  v_maint_limit := fn_cfg_num('maintenance_tasks_per_day')::int;

  INSERT INTO daily_task_counters(user_id, task_date, completed_count) VALUES (u.id, v_date, 1)
  ON CONFLICT (user_id, task_date) DO UPDATE SET completed_count = daily_task_counters.completed_count + 1
  RETURNING completed_count INTO v_n;

  v_maint := v_n <= v_maint_limit;
  v_xp := u.xp;

  -- 1) Reparto: mantenimiento = todo IMPULSA; pagada = 80/20
  IF v_maint THEN
    v_plat := t.reward_gross;
  ELSE
    v_user := round(t.reward_gross * fn_cfg_num('user_share'), 8);
    v_plat := t.reward_gross - v_user;
  END IF;

  -- 2) Pago al usuario
  IF v_user > 0 THEN
    PERFORM fn_aplicar_movimiento(u.id, 'task_payment', v_user, 'task', t.id::text,
              'Tarea #' || v_n || ' ' || t.platform || ' ' || t.action, 'task:' || t.id);
    v_xp := v_xp + fn_cfg_num('xp_per_paid_task')::bigint;
  END IF;

  -- 3) Referidos (solo tareas pagadas), pagados desde el margen de IMPULSA con tope
  IF NOT v_maint THEN
    v_base := CASE WHEN fn_cfg('referral_base') = '"platform_share"'::jsonb THEN v_plat ELSE v_user END;
    FOR r IN SELECT referrer_id, level FROM referrals WHERE referred_id = u.id ORDER BY level LOOP
      v_rate := fn_cfg_num('referral_rate_l' || r.level);
      v_comm := round(v_base * v_rate, 8);
      v_comm := LEAST(v_comm, v_plat - v_ref_total);          -- IMPULSA nunca queda en negativo
      CONTINUE WHEN v_comm <= 0;
      PERFORM 1 FROM users WHERE id = r.referrer_id AND status = 'active';
      CONTINUE WHEN NOT FOUND;
      v_mov := fn_aplicar_movimiento(r.referrer_id, 'referral_commission', v_comm, 'task', t.id::text,
                 'Comisión nivel ' || r.level, 'ref:' || t.id || ':' || r.level);
      INSERT INTO referral_commissions(task_id, beneficiary_id, source_user_id, level, rate, base_amount, amount, movement_id)
      VALUES (t.id, r.referrer_id, u.id, r.level, v_rate, v_base, v_comm, v_mov);
      v_ref_total := v_ref_total + v_comm;
    END LOOP;

    -- 4) Bono de racha / Power Hour desde el presupuesto de incentivos (no del margen)
    IF p_bonus_pct > 0 THEN
      v_bonus := round(v_user * p_bonus_pct, 8);
      IF v_bonus > 0 THEN
        PERFORM fn_aplicar_movimiento(u.id, 'bonus', v_bonus, 'task', t.id::text,
                  'Bono ' || round(p_bonus_pct * 100) || '%', 'bonus:' || t.id);
        INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
        VALUES ('incentives', -v_bonus, 'bonus_payout', 'task', t.id::text);
      END IF;
    END IF;
  END IF;

  -- 5) Contabilidad de IMPULSA
  INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
  VALUES ('operating', v_plat, CASE WHEN v_maint THEN 'maintenance' ELSE 'task_commission' END, 'task', t.id::text);
  IF v_ref_total > 0 THEN
    INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
    VALUES ('operating', -v_ref_total, 'referral_payout', 'task', t.id::text);
  END IF;

  -- 6) Hito diario: tareas de mantenimiento completas => desbloquea P2P y avanza racha
  v_streak := u.streak_days;
  IF v_n = v_maint_limit THEN
    UPDATE daily_task_counters SET maintenance_done_at = now() WHERE user_id = u.id AND task_date = v_date;
    v_unlocked := true;
    v_xp := v_xp + fn_cfg_num('xp_maintenance_bonus')::bigint;
    v_streak := CASE WHEN u.last_streak_date = v_date     THEN u.streak_days
                     WHEN u.last_streak_date = v_date - 1 THEN u.streak_days + 1
                     ELSE 1 END;
  END IF;

  -- 7) Estado final de la tarea y del usuario
  UPDATE tasks SET daily_task_number = v_n, is_maintenance_task = v_maint, user_amount = v_user,
         platform_amount = v_plat, referral_paid = v_ref_total, bonus_paid = v_bonus,
         verification_status = 'approved', verification_method = coalesce(p_method, verification_method),
         verified_at = now()
   WHERE id = t.id;

  UPDATE users SET
    tasks_approved = tasks_approved + 1,
    trust_level = fn_nivel_confianza(tasks_approved + 1, tasks_rejected),
    xp = v_xp, global_level = fn_nivel_global(v_xp),
    streak_days = v_streak, streak_best = GREATEST(streak_best, v_streak),
    last_streak_date = CASE WHEN v_unlocked THEN v_date ELSE last_streak_date END
  WHERE id = u.id;

  RETURN jsonb_build_object('task_number', v_n, 'maintenance', v_maint, 'user_amount', v_user,
           'platform_amount', v_plat - v_ref_total, 'referral_paid', v_ref_total, 'bonus', v_bonus,
           'p2p_unlocked', v_unlocked, 'streak', v_streak);
END $$;

CREATE FUNCTION fn_rechazar_tarea(p_task uuid, p_reason text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE t tasks%ROWTYPE;
BEGIN
  SELECT * INTO t FROM tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:tarea_no_existe'; END IF;
  IF t.verification_status NOT IN ('pending','manual_review') THEN RETURN; END IF;
  UPDATE tasks SET verification_status = 'rejected', reject_reason = p_reason, verified_at = now() WHERE id = p_task;
  UPDATE users SET tasks_rejected = tasks_rejected + 1,
                   trust_level = fn_nivel_confianza(tasks_approved, tasks_rejected + 1)
   WHERE id = t.user_id;
END $$;

-- ---------------------------------------------------------------------
-- 8. ADVERTENCIAS PROGRESIVAS (Amarillo / Naranja / Rojo)
-- ---------------------------------------------------------------------
CREATE TABLE user_warnings (
  id            bigserial PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES users(id),
  level         warning_level NOT NULL,
  trigger_code  text NOT NULL,    -- inactive_3d, no_maintenance_2d, low_approval, p2p_fraud, account_banned...
  message       text,             -- mensaje generado por el agente de retención
  recovery_plan jsonb,            -- ej. {"days_required":7,"days_done":3}
  starts_at     timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz,
  resolved_at   timestamptz,
  resolved_by   uuid REFERENCES users(id)
);
CREATE INDEX ix_warnings_open ON user_warnings(user_id, level) WHERE resolved_at IS NULL;

-- Naranja => P2P suspendido + retiros pausados + saldo congelado. Rojo => además cuenta bloqueada.
CREATE FUNCTION fn_aplicar_advertencia() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.level = 'orange' THEN
    UPDATE users SET balance_frozen = true, withdrawals_blocked = true WHERE id = NEW.user_id;
  ELSIF NEW.level = 'red' THEN
    UPDATE users SET balance_frozen = true, withdrawals_blocked = true, status = 'suspended' WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_warning_apply AFTER INSERT ON user_warnings FOR EACH ROW EXECUTE FUNCTION fn_aplicar_advertencia();

-- Al resolver, si no queda naranja/roja abierta se levantan las restricciones.
CREATE FUNCTION fn_resolver_advertencia() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.resolved_at IS NULL AND NEW.resolved_at IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM user_warnings WHERE user_id = NEW.user_id AND resolved_at IS NULL
                      AND level IN ('orange','red') AND id <> NEW.id) THEN
    UPDATE users SET balance_frozen = false, withdrawals_blocked = false,
                     status = CASE WHEN status = 'suspended' THEN 'active' ELSE status END
     WHERE id = NEW.user_id AND status <> 'blocked';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_warning_resolve AFTER UPDATE OF resolved_at ON user_warnings
  FOR EACH ROW EXECUTE FUNCTION fn_resolver_advertencia();

-- ---------------------------------------------------------------------
-- 9. DEPÓSITOS (recargas QvaPay) Y WEBHOOKS
-- ---------------------------------------------------------------------
CREATE TABLE deposits (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  remote_id     text NOT NULL UNIQUE,         -- 'impulsa_recarga_<user>_<ts>' enviado a QvaPay
  amount        numeric(18,8) NOT NULL CHECK (amount > 0),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','failed')),
  purpose_code  text NOT NULL DEFAULT 'P-1' CHECK (purpose_code IN ('P-1','P-2','P-3','P-4')),
  qvapay_invoice_id text,
  pay_url       text,
  movement_id   bigint REFERENCES movements(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  paid_at       timestamptz
);
CREATE INDEX ix_deposits_user ON deposits(user_id, created_at DESC);

CREATE TABLE qvapay_webhook_events (
  id              bigserial PRIMARY KEY,
  event_key       text NOT NULL UNIQUE,       -- remote_id + tipo; garantiza idempotencia
  signature_valid boolean NOT NULL,           -- resultado de la verificación HMAC-SHA256
  payload         jsonb NOT NULL,
  received_at     timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz,
  error           text
);

-- Acredita un depósito. Idempotente. La app SOLO la llama si signature_valid = true.
CREATE FUNCTION fn_acreditar_deposito(p_remote_id text, p_qvapay_invoice text DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE d deposits%ROWTYPE; v_mov bigint;
BEGIN
  SELECT * INTO d FROM deposits WHERE remote_id = p_remote_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:deposito_no_existe'; END IF;
  IF d.status = 'paid' THEN RETURN d.movement_id; END IF;
  v_mov := fn_aplicar_movimiento(d.user_id, 'deposit', d.amount, 'deposit', d.id::text,
             'Recarga vía QvaPay', 'dep:' || d.id);
  UPDATE deposits SET status = 'paid', paid_at = now(), movement_id = v_mov,
         qvapay_invoice_id = coalesce(p_qvapay_invoice, qvapay_invoice_id) WHERE id = d.id;
  -- Fondo de reserva: 30% de lo que entra queda segregado (memo)
  INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
  VALUES ('reserve', round(d.amount * fn_cfg_num('reserve_pct'), 8), 'reserve_alloc', 'deposit', d.id::text);
  RETURN v_mov;
END $$;

-- ---------------------------------------------------------------------
-- 10. RETIROS (cola)
-- ---------------------------------------------------------------------
CREATE TABLE withdrawals (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id),
  amount           numeric(18,8) NOT NULL CHECK (amount > 0),   -- lo que se descuenta del saldo
  fee              numeric(18,8) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  net_amount       numeric(18,8) NOT NULL CHECK (net_amount > 0),
  method           crypto_method NOT NULL,
  wallet_address   text NOT NULL,
  status           withdrawal_status NOT NULL DEFAULT 'queued',
  priority         smallint NOT NULL DEFAULT 3,  -- 1 pequeño(<10) 2 confiable 3 normal 4 grande(>50)
  purpose_code     text NOT NULL DEFAULT 'P-1' CHECK (purpose_code IN ('P-1','P-2','P-3','P-4')),
  process_after    timestamptz NOT NULL,         -- colchón por nivel de confianza
  next_attempt_at  timestamptz,
  attempts         smallint NOT NULL DEFAULT 0,
  locked_at        timestamptz,
  qvapay_tx_id     text,
  error_message    text,
  movement_id      bigint REFERENCES movements(id),
  refund_movement_id bigint REFERENCES movements(id),
  requested_at     timestamptz NOT NULL DEFAULT now(),
  processed_at     timestamptz,
  CHECK (net_amount = amount - fee)
);
CREATE INDEX ix_wd_queue ON withdrawals(priority, requested_at) WHERE status = 'queued';
CREATE INDEX ix_wd_user  ON withdrawals(user_id, requested_at DESC);

-- Solicitar retiro: valida TODO en la BD y descuenta el saldo al instante (anti doble gasto).
-- El PIN de 2FA lo valida la app antes de llamar a esta función.
CREATE FUNCTION fn_solicitar_retiro(
  p_user uuid, p_amount numeric, p_method crypto_method, p_wallet text, p_purpose text DEFAULT 'P-1'
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  u users%ROWTYPE; v_lim jsonb; v_day_start timestamptz; v_daily numeric; v_monthly numeric;
  v_fee_pct numeric; v_fee numeric; v_id uuid := gen_random_uuid(); v_prio smallint; v_mov bigint;
BEGIN
  SELECT * INTO u FROM users WHERE id = p_user FOR UPDATE;
  IF NOT FOUND OR u.status <> 'active' THEN RAISE EXCEPTION 'IMPULSA:usuario_no_activo'; END IF;
  IF u.email_verified_at IS NULL OR u.pin_hash IS NULL THEN RAISE EXCEPTION 'IMPULSA:seguridad_incompleta'; END IF;
  IF u.withdrawals_blocked OR u.balance_frozen THEN RAISE EXCEPTION 'IMPULSA:retiros_pausados'; END IF;
  IF fn_cfg('wartime_active') = 'true'::jsonb AND fn_cfg('wartime_pause_withdrawals') = 'true'::jsonb THEN
    RAISE EXCEPTION 'IMPULSA:wartime_retiros_pausados';
  END IF;
  IF p_amount < fn_cfg_num('withdraw_min_amount') THEN RAISE EXCEPTION 'IMPULSA:monto_minimo'; END IF;
  IF p_amount > u.balance THEN RAISE EXCEPTION 'IMPULSA:saldo_insuficiente'; END IF;

  v_lim := fn_cfg('withdraw_limits') -> u.trust_level::text;
  v_day_start := date_trunc('day', now() AT TIME ZONE u.timezone) AT TIME ZONE u.timezone;

  SELECT coalesce(sum(amount),0) INTO v_daily FROM withdrawals
   WHERE user_id = p_user AND requested_at >= v_day_start AND status NOT IN ('rejected','cancelled','failed');
  SELECT coalesce(sum(amount),0) INTO v_monthly FROM withdrawals
   WHERE user_id = p_user AND requested_at >= date_trunc('month', now()) AND status NOT IN ('rejected','cancelled','failed');

  IF v_daily + p_amount   > (v_lim ->> 'daily')::numeric   THEN RAISE EXCEPTION 'IMPULSA:limite_diario_retiro'; END IF;
  IF v_monthly + p_amount > (v_lim ->> 'monthly')::numeric THEN RAISE EXCEPTION 'IMPULSA:limite_mensual_retiro'; END IF;
  IF v_monthly + p_amount >= fn_cfg_num('kyc_threshold_monthly') AND u.kyc_status <> 'approved' THEN
    RAISE EXCEPTION 'IMPULSA:kyc_requerido';
  END IF;

  v_fee_pct := CASE WHEN u.gold_until > now() THEN fn_cfg_num('withdraw_fee_pct_gold') ELSE fn_cfg_num('withdraw_fee_pct') END;
  v_fee := round(p_amount * v_fee_pct, 8);
  IF p_amount - v_fee <= 0 THEN RAISE EXCEPTION 'IMPULSA:monto_minimo'; END IF;

  v_prio := CASE WHEN p_amount < 10 THEN 1 WHEN u.trust_level >= 3 THEN 2 WHEN p_amount > 50 THEN 4 ELSE 3 END;

  v_mov := fn_aplicar_movimiento(p_user, 'withdrawal', -p_amount, 'withdrawal', v_id::text,
             'Retiro ' || p_method, 'wd:' || v_id);
  INSERT INTO withdrawals(id, user_id, amount, fee, net_amount, method, wallet_address, priority,
                          purpose_code, process_after, movement_id)
  VALUES (v_id, p_user, p_amount, v_fee, p_amount - v_fee, p_method, p_wallet, v_prio, p_purpose,
          now() + make_interval(hours => (v_lim ->> 'delay_hours')::int), v_mov);
  IF v_fee > 0 THEN
    INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
    VALUES ('operating', v_fee, 'withdrawal_fee', 'withdrawal', v_id::text);
  END IF;
  RETURN v_id;
END $$;

-- Worker: toma el siguiente retiro. SKIP LOCKED permite varios workers sin pisarse.
-- El límite de QvaPay (1 retiro / 5 s) lo hace cumplir el worker (Redis); aquí solo se ordena.
-- Orden: antiguos >7 días primero (evitar quejas), luego prioridad (pequeños, confiables, normales, grandes).
CREATE FUNCTION fn_siguiente_retiro() RETURNS SETOF withdrawals LANGUAGE plpgsql AS $$
BEGIN
  IF fn_cfg('wartime_active') = 'true'::jsonb AND fn_cfg('wartime_pause_withdrawals') = 'true'::jsonb THEN
    RETURN;
  END IF;
  RETURN QUERY
  UPDATE withdrawals w SET status = 'processing', attempts = attempts + 1, locked_at = now()
   WHERE w.id = (
     SELECT id FROM withdrawals
      WHERE status = 'queued' AND process_after <= now()
        AND (next_attempt_at IS NULL OR next_attempt_at <= now())
      ORDER BY (requested_at < now() - interval '7 days') DESC, priority ASC, requested_at ASC
      FOR UPDATE SKIP LOCKED LIMIT 1)
  RETURNING w.*;
END $$;

-- Resultado del intento. ok=true => 'sent'. ok=false y reintentable => vuelve a la cola con backoff;
-- si se agotan reintentos o p_final=true (rechazo definitivo) => se reembolsa el saldo.
CREATE FUNCTION fn_resolver_retiro(p_id uuid, p_ok boolean, p_tx text DEFAULT NULL,
                                   p_error text DEFAULT NULL, p_final boolean DEFAULT false)
RETURNS withdrawal_status LANGUAGE plpgsql AS $$
DECLARE w withdrawals%ROWTYPE; v_mov bigint;
BEGIN
  SELECT * INTO w FROM withdrawals WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:retiro_no_existe'; END IF;
  IF w.status <> 'processing' THEN RETURN w.status; END IF;
  IF p_ok THEN
    UPDATE withdrawals SET status = 'sent', qvapay_tx_id = p_tx, processed_at = now(), locked_at = NULL WHERE id = p_id;
    RETURN 'sent';
  END IF;
  IF NOT p_final AND w.attempts < fn_cfg_num('withdraw_max_attempts') THEN
    UPDATE withdrawals SET status = 'queued', error_message = p_error, locked_at = NULL,
           next_attempt_at = now() + make_interval(secs => 5 * power(2, w.attempts - 1)::int)   -- 5s,10s,20s...
     WHERE id = p_id;
    RETURN 'queued';
  END IF;
  v_mov := fn_aplicar_movimiento(w.user_id, 'withdrawal_refund', w.amount, 'withdrawal', w.id::text,
             'Reembolso de retiro', 'wdref:' || w.id);
  IF w.fee > 0 THEN
    INSERT INTO platform_ledger(account, amount, category, ref_type, ref_id)
    VALUES ('operating', -w.fee, 'withdrawal_fee_refund', 'withdrawal', w.id::text);
  END IF;
  UPDATE withdrawals SET status = CASE WHEN p_final THEN 'rejected'::withdrawal_status ELSE 'failed'::withdrawal_status END,
         error_message = p_error, refund_movement_id = v_mov, processed_at = now(), locked_at = NULL
   WHERE id = p_id;
  RETURN CASE WHEN p_final THEN 'rejected'::withdrawal_status ELSE 'failed'::withdrawal_status END;
END $$;

-- ---------------------------------------------------------------------
-- 11. P2P APOYO MUTUO (karma, SIN dinero)
-- ---------------------------------------------------------------------
-- ¿Tiene hoy el P2P desbloqueado? (mantenimiento completo, sin naranja/roja, sin baneo P2P)
CREATE FUNCTION fn_p2p_desbloqueado(p_user uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM users u
    JOIN daily_task_counters c ON c.user_id = u.id AND c.task_date = (now() AT TIME ZONE u.timezone)::date
    WHERE u.id = p_user AND u.status = 'active' AND NOT u.p2p_banned AND c.maintenance_done_at IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM user_warnings w
    WHERE w.user_id = p_user AND w.resolved_at IS NULL AND w.level IN ('orange','red'))
$$;

CREATE TABLE p2p_offers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  give_account  uuid NOT NULL REFERENCES social_accounts(id),   -- cuenta con la que ayudo
  give_action   task_action NOT NULL,
  give_qty      int NOT NULL CHECK (give_qty BETWEEN 1 AND 1000),
  want_account  uuid NOT NULL REFERENCES social_accounts(id),   -- cuenta que quiero hacer crecer
  want_action   task_action NOT NULL,
  want_qty      int NOT NULL CHECK (want_qty BETWEEN 1 AND 1000),
  mode          p2p_mode NOT NULL DEFAULT 'realtime',
  status        p2p_offer_status NOT NULL DEFAULT 'open',
  created_at    timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
CREATE INDEX ix_p2p_offers_open ON p2p_offers(want_action, give_action, mode) WHERE status = 'open';

CREATE FUNCTION fn_p2p_offer_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT fn_p2p_desbloqueado(NEW.user_id) THEN RAISE EXCEPTION 'IMPULSA:p2p_bloqueado'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_p2p_offer_guard BEFORE INSERT ON p2p_offers FOR EACH ROW EXECUTE FUNCTION fn_p2p_offer_guard();

CREATE TABLE p2p_contracts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_a_id       uuid NOT NULL REFERENCES p2p_offers(id),
  offer_b_id       uuid REFERENCES p2p_offers(id),       -- NULL en modo async (bandeja)
  user_a           uuid NOT NULL REFERENCES users(id),
  user_b           uuid NOT NULL REFERENCES users(id),
  status           p2p_contract_status NOT NULL DEFAULT 'pending_accept',
  accept_deadline  timestamptz NOT NULL DEFAULT now() + interval '30 seconds',
  deadline_at      timestamptz,                          -- temporizador de 15 min al aceptar
  proof_a_key      text,  proof_b_key text,              -- capturas en R2
  verdict_a        jsonb, verdict_b   jsonb,             -- veredicto IA por captura
  rating_a_to_b    smallint CHECK (rating_a_to_b BETWEEN 1 AND 5),
  rating_b_to_a    smallint CHECK (rating_b_to_a BETWEEN 1 AND 5),
  created_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz,
  CHECK (user_a <> user_b)
);
CREATE INDEX ix_p2p_contracts_users ON p2p_contracts(user_a, user_b);
CREATE INDEX ix_p2p_contracts_active ON p2p_contracts(status, deadline_at) WHERE status IN ('pending_accept','active');

CREATE TABLE p2p_chat_messages (
  id           bigserial PRIMARY KEY,
  contract_id  uuid NOT NULL REFERENCES p2p_contracts(id),
  sender_id    uuid NOT NULL REFERENCES users(id),
  body         text NOT NULL CHECK (length(body) <= 1000),
  blocked      boolean NOT NULL DEFAULT false,   -- moderación IA (prohibido hablar de dinero)
  block_reason text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_p2p_chat ON p2p_chat_messages(contract_id, created_at);

CREATE TABLE p2p_disputes (
  id           bigserial PRIMARY KEY,
  contract_id  uuid NOT NULL UNIQUE REFERENCES p2p_contracts(id),
  opened_by    uuid NOT NULL REFERENCES users(id),
  reason       text NOT NULL,
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  winner_id    uuid REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  resolved_at  timestamptz
);
-- Tribunal de Pares: 3 jurados Diamante votan a quién dan la razón
CREATE TABLE p2p_dispute_votes (
  dispute_id bigint NOT NULL REFERENCES p2p_disputes(id),
  juror_id   uuid   NOT NULL REFERENCES users(id),
  vote_for   uuid   NOT NULL REFERENCES users(id),
  voted_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (dispute_id, juror_id)
);

CREATE FUNCTION fn_nivel_p2p(p_exchanges int, p_rating_sum int, p_rating_count int) RETURNS p2p_level
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_exchanges >= 501 AND avg_r >= 4.8 THEN 'diamond'
    WHEN p_exchanges >= 201 AND avg_r >= 4.5 THEN 'gold'
    WHEN p_exchanges >= 51  AND avg_r >= 4.0 THEN 'silver'
    ELSE 'bronze' END::p2p_level
  FROM (SELECT CASE WHEN p_rating_count = 0 THEN 0 ELSE p_rating_sum::numeric / p_rating_count END AS avg_r) x
$$;

-- Cierra el contrato: karma y XP para ambos. (Sin movimientos de dinero.)
CREATE FUNCTION fn_cerrar_contrato_p2p(p_contract uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c p2p_contracts%ROWTYPE; v_u uuid;
BEGIN
  SELECT * INTO c FROM p2p_contracts WHERE id = p_contract FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:contrato_no_existe'; END IF;
  IF c.status = 'completed' THEN RETURN; END IF;
  IF c.status <> 'active' THEN RAISE EXCEPTION 'IMPULSA:contrato_no_activo'; END IF;
  UPDATE p2p_contracts SET status = 'completed', completed_at = now() WHERE id = p_contract;
  FOREACH v_u IN ARRAY ARRAY[c.user_a, c.user_b] LOOP
    UPDATE users SET p2p_exchanges = p2p_exchanges + 1, p2p_karma = p2p_karma + 10,
           xp = xp + 30, global_level = fn_nivel_global(xp + 30),
           p2p_level = fn_nivel_p2p(p2p_exchanges + 1, p2p_rating_sum, p2p_rating_count)
     WHERE id = v_u;
  END LOOP;
END $$;

CREATE FUNCTION fn_calificar_p2p(p_contract uuid, p_rater uuid, p_stars smallint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE c p2p_contracts%ROWTYPE; v_ratee uuid;
BEGIN
  SELECT * INTO c FROM p2p_contracts WHERE id = p_contract FOR UPDATE;
  IF NOT FOUND OR c.status <> 'completed' THEN RAISE EXCEPTION 'IMPULSA:contrato_no_completado'; END IF;
  IF p_rater = c.user_a THEN
    IF c.rating_a_to_b IS NOT NULL THEN RETURN; END IF;
    UPDATE p2p_contracts SET rating_a_to_b = p_stars WHERE id = p_contract; v_ratee := c.user_b;
  ELSIF p_rater = c.user_b THEN
    IF c.rating_b_to_a IS NOT NULL THEN RETURN; END IF;
    UPDATE p2p_contracts SET rating_b_to_a = p_stars WHERE id = p_contract; v_ratee := c.user_a;
  ELSE RAISE EXCEPTION 'IMPULSA:no_participante'; END IF;
  UPDATE users SET p2p_rating_sum = p2p_rating_sum + p_stars, p2p_rating_count = p2p_rating_count + 1,
         p2p_level = fn_nivel_p2p(p2p_exchanges, p2p_rating_sum + p_stars, p2p_rating_count + 1),
         xp = xp + CASE WHEN p_stars = 5 THEN 20 ELSE 0 END
   WHERE id = v_ratee;
END $$;

-- ---------------------------------------------------------------------
-- 12. SMM (reventa) Y TIENDA QVAPAY
-- ---------------------------------------------------------------------
CREATE TABLE smm_services (
  id                  serial PRIMARY KEY,
  platform            social_platform NOT NULL,
  service_type        task_action NOT NULL,
  tier                smm_tier NOT NULL,
  name                text NOT NULL,
  price_per_1000      numeric(12,4) NOT NULL CHECK (price_per_1000 > 0),   -- se recalcula cada 24h
  provider_cost_per_1000 numeric(12,4),
  min_qty             int NOT NULL DEFAULT 100,
  max_qty             int NOT NULL DEFAULT 100000,
  provider_service_ids jsonb NOT NULL DEFAULT '{}',   -- {"jap":123,"smmfollows":456,"peakerr":789}
  active              boolean NOT NULL DEFAULT true,
  UNIQUE (platform, service_type, tier)
);

CREATE TABLE smm_orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES users(id),
  service_id       int NOT NULL REFERENCES smm_services(id),
  tier             smm_tier NOT NULL,
  target           text NOT NULL,                      -- URL o @usuario del anunciante
  quantity         int NOT NULL CHECK (quantity > 0),
  price_charged    numeric(18,8) NOT NULL CHECK (price_charged > 0),
  estimated_cost   numeric(18,8),
  status           smm_status NOT NULL DEFAULT 'pending',
  internal_qty     int NOT NULL DEFAULT 0,             -- cubierto por usuarios propios ("Usuarios Primero")
  external_qty     int NOT NULL DEFAULT 0,             -- comprado en paneles externos
  delivered_qty    int NOT NULL DEFAULT 0,
  provider         text,                               -- jap | smmfollows | peakerr
  provider_order_id text,
  provider_attempts jsonb NOT NULL DEFAULT '[]',       -- historial del fallback JAP -> SMMFollows -> Peakerr
  refill_until     timestamptz,
  refill_requested_at timestamptz,
  movement_id      bigint REFERENCES movements(id),
  refund_movement_id bigint REFERENCES movements(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz,
  CHECK (internal_qty + external_qty <= quantity)
);
CREATE INDEX ix_smm_user   ON smm_orders(user_id, created_at DESC);
CREATE INDEX ix_smm_active ON smm_orders(status) WHERE status IN ('pending','in_progress','partial');

CREATE FUNCTION fn_crear_orden_smm(p_user uuid, p_service int, p_qty int, p_target text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE s smm_services%ROWTYPE; v_id uuid := gen_random_uuid(); v_price numeric; v_mov bigint;
BEGIN
  SELECT * INTO s FROM smm_services WHERE id = p_service AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:servicio_no_disponible'; END IF;
  IF p_qty < s.min_qty OR p_qty > s.max_qty THEN RAISE EXCEPTION 'IMPULSA:cantidad_fuera_de_rango'; END IF;
  v_price := round(s.price_per_1000 * p_qty / 1000, 8);
  v_mov := fn_aplicar_movimiento(p_user, 'smm_purchase', -v_price, 'smm_order', v_id::text,
             s.name, 'smm:' || v_id);            -- el saldo queda "congelado" en el cargo hasta completar/reembolsar
  INSERT INTO smm_orders(id, user_id, service_id, tier, target, quantity, price_charged, estimated_cost,
                         movement_id, refill_until)
  VALUES (v_id, p_user, p_service, s.tier, p_target, p_qty, v_price,
          round(coalesce(s.provider_cost_per_1000,0) * p_qty / 1000, 8), v_mov,
          CASE WHEN s.tier IN ('premium','vip') THEN now() + interval '30 days' END);
  RETURN v_id;
END $$;

-- Reembolso total o parcial (p_amount NULL = proporcional a lo no entregado)
CREATE FUNCTION fn_reembolsar_orden_smm(p_order uuid, p_amount numeric DEFAULT NULL) RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE o smm_orders%ROWTYPE; v_amt numeric; v_mov bigint;
BEGIN
  SELECT * INTO o FROM smm_orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:orden_no_existe'; END IF;
  IF o.refund_movement_id IS NOT NULL THEN RETURN o.refund_movement_id; END IF;
  v_amt := coalesce(p_amount, round(o.price_charged * (o.quantity - o.delivered_qty)::numeric / o.quantity, 8));
  IF v_amt <= 0 OR v_amt > o.price_charged THEN RAISE EXCEPTION 'IMPULSA:monto_reembolso_invalido'; END IF;
  v_mov := fn_aplicar_movimiento(o.user_id, 'smm_refund', v_amt, 'smm_order', o.id::text,
             'Reembolso pedido SMM', 'smmref:' || o.id);
  UPDATE smm_orders SET refund_movement_id = v_mov,
         status = CASE WHEN v_amt = o.price_charged THEN 'refunded'::smm_status ELSE 'partial'::smm_status END,
         completed_at = now()
   WHERE id = o.id;
  RETURN v_mov;
END $$;

CREATE TABLE store_orders (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id),
  product       store_product NOT NULL,
  description   text NOT NULL,
  base_cost     numeric(18,8) NOT NULL CHECK (base_cost > 0),   -- lo que cobra QvaPay
  fee           numeric(18,8) NOT NULL DEFAULT 0 CHECK (fee >= 0),  -- margen IMPULSA
  total_charged numeric(18,8) NOT NULL,
  status        store_status NOT NULL DEFAULT 'pending',
  purpose_code  text NOT NULL DEFAULT 'P-4' CHECK (purpose_code IN ('P-1','P-2','P-3','P-4')),
  qvapay_ref    text,
  payload       jsonb NOT NULL DEFAULT '{}',   -- teléfono Cubacel, voucher, QR eSIM...
  movement_id   bigint REFERENCES movements(id),
  refund_movement_id bigint REFERENCES movements(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  completed_at  timestamptz,
  CHECK (total_charged = base_cost + fee)
);
CREATE INDEX ix_store_user ON store_orders(user_id, created_at DESC);

CREATE FUNCTION fn_crear_orden_tienda(p_user uuid, p_product store_product, p_desc text,
  p_base numeric, p_fee numeric, p_payload jsonb DEFAULT '{}', p_purpose text DEFAULT 'P-4') RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_id uuid := gen_random_uuid(); v_mov bigint;
BEGIN
  v_mov := fn_aplicar_movimiento(p_user, 'store_purchase', -(p_base + p_fee), 'store_order', v_id::text,
             p_desc, 'store:' || v_id);
  INSERT INTO store_orders(id, user_id, product, description, base_cost, fee, total_charged, payload, purpose_code, movement_id)
  VALUES (v_id, p_user, p_product, p_desc, p_base, p_fee, p_base + p_fee, p_payload, p_purpose, v_mov);
  RETURN v_id;
END $$;

-- Si QvaPay falla definitivamente se revierte el saldo
CREATE FUNCTION fn_reembolsar_orden_tienda(p_order uuid) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE o store_orders%ROWTYPE; v_mov bigint;
BEGIN
  SELECT * INTO o FROM store_orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'IMPULSA:orden_no_existe'; END IF;
  IF o.refund_movement_id IS NOT NULL THEN RETURN o.refund_movement_id; END IF;
  v_mov := fn_aplicar_movimiento(o.user_id, 'store_refund', o.total_charged, 'store_order', o.id::text,
             'Reembolso tienda', 'storeref:' || o.id);
  UPDATE store_orders SET status = 'refunded', refund_movement_id = v_mov, completed_at = now() WHERE id = o.id;
  RETURN v_mov;
END $$;

-- ---------------------------------------------------------------------
-- 13. NOTIFICACIONES (máx. 3 push no críticos al día, silencio 23:00-07:00)
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  id           bigserial PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users(id),
  priority     notif_priority NOT NULL,
  pref_key     text CHECK (pref_key IN ('tasks','p2p','promos','security')),
  title        text NOT NULL,
  body         text NOT NULL,
  data         jsonb NOT NULL DEFAULT '{}',
  push_sent_at timestamptz,         -- NULL = solo en la campanita interna
  read_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_notif_user   ON notifications(user_id, created_at DESC);
CREATE INDEX ix_notif_pushed ON notifications(user_id, push_sent_at) WHERE push_sent_at IS NOT NULL;

CREATE FUNCTION fn_puede_enviar_push(p_user uuid, p_priority notif_priority, p_pref text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql STABLE AS $$
DECLARE u users%ROWTYPE; pr user_notification_prefs%ROWTYPE; v_local timestamp; v_hoy int;
BEGIN
  IF p_priority = 'critical' THEN RETURN true; END IF;
  SELECT * INTO u  FROM users WHERE id = p_user;
  SELECT * INTO pr FROM user_notification_prefs WHERE user_id = p_user;
  IF pr.silence_until IS NOT NULL AND pr.silence_until > now() THEN RETURN false; END IF;
  IF (p_pref = 'tasks'  AND NOT pr.tasks_enabled)  OR
     (p_pref = 'p2p'    AND NOT pr.p2p_enabled)    OR
     (p_pref = 'promos' AND NOT pr.promos_enabled) THEN RETURN false; END IF;
  v_local := now() AT TIME ZONE u.timezone;
  IF v_local::time >= time '23:00' OR v_local::time < time '07:00' THEN RETURN false; END IF;
  SELECT count(*) INTO v_hoy FROM notifications
   WHERE user_id = p_user AND push_sent_at IS NOT NULL AND priority <> 'critical'
     AND (push_sent_at AT TIME ZONE u.timezone)::date = v_local::date;
  RETURN v_hoy < fn_cfg_num('push_daily_limit');
END $$;

-- ---------------------------------------------------------------------
-- 14. AUDITORÍA Y VISTAS DE CONTROL
-- ---------------------------------------------------------------------
CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  actor_id   uuid REFERENCES users(id),
  action     text NOT NULL,
  entity     text,
  entity_id  text,
  details    jsonb NOT NULL DEFAULT '{}',
  ip         inet,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_entity ON audit_log(entity, entity_id);

-- Si devuelve filas, algo tocó el saldo sin pasar por fn_aplicar_movimiento. Revisar a diario.
CREATE VIEW v_balance_mismatch AS
SELECT u.id AS user_id, u.balance AS cached_balance, coalesce(sum(m.amount),0) AS ledger_balance
FROM users u LEFT JOIN movements m ON m.user_id = u.id
GROUP BY u.id, u.balance
HAVING u.balance <> coalesce(sum(m.amount),0);

CREATE VIEW v_platform_balance AS
SELECT account, sum(amount) AS balance FROM platform_ledger GROUP BY account;

-- Salud financiera: pasivo con usuarios vs. retiros en cola
CREATE VIEW v_liquidity AS
SELECT (SELECT coalesce(sum(balance),0) FROM users WHERE status = 'active')                     AS user_liabilities,
       (SELECT coalesce(sum(net_amount),0) FROM withdrawals WHERE status IN ('queued','processing')) AS pending_withdrawals,
       (SELECT count(*) FROM withdrawals WHERE status IN ('queued','processing'))               AS pending_count;

-- Usuarios en riesgo para el panel admin
CREATE VIEW v_users_at_risk AS
SELECT w.level, u.id AS user_id, u.display_name, u.balance, u.last_seen_at,
       w.trigger_code, w.starts_at, w.expires_at
FROM user_warnings w JOIN users u ON u.id = w.user_id
WHERE w.resolved_at IS NULL;

COMMIT;

-- Ejemplo de código admin para sembrar la beta (ejecutar a mano):
-- INSERT INTO invitations(code, owner_user_id, max_uses) VALUES ('BETA2026', NULL, 20);
