import crypto from 'node:crypto';

export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'youtube'
  | 'x'
  | 'linkedin';

export type AccountStatus = 'active' | 'paused' | 'blocked' | 'unlinked';
export type AccountAge = 'lt_1m' | 'm1_3' | 'm3_6' | 'gt_6m';

export interface SecurityLevelOut {
  level: number;
  name: string;
  color: 'red' | 'yellow' | 'green' | 'blue';
  age_bracket: AccountAge;
  daily_total_max: number;
  allowed_actions: string[];
}

export interface SandboxSocialAccount {
  id: string;
  platform: SocialPlatform;
  username: string;
  declared_age: AccountAge;
  security_level: SecurityLevelOut;
  status: AccountStatus;
  paused_until: string | null;
  pause_reason: string | null;
  linked_at: string;
  unlinked_at: string | null;
}

export interface SandboxTask {
  id: string;
  platform: SocialPlatform;
  action: 'view' | 'like' | 'follow' | 'subscribe' | 'page_like' | 'connection' | 'comment';
  target: string;
  reward_gross: number;
  user_amount: number;
  platform_amount: number;
  verification_status: 'pending' | 'manual_review' | 'approved' | 'rejected';
  assigned_at: string;
  submitted_at: string | null;
  verified_at: string | null;
  daily_task_number: number | null;
  title: string;
  instructions: string;
  screenshot_url?: string;
  notes?: string;
  rejection_reason?: string;
  is_available: boolean;
}

export interface SandboxMovement {
  id: number;
  type: string;
  amount: number;
  description: string;
  created_at: string;
}

export interface SandboxUser {
  id: string;
  email: string;
  display_name: string;
  role: string;
  country: string;
  timezone: string;
  passwordHash: string;
  pinHash: string;
  pinAttempts: number;
  pinLockedUntil: number | null;
  emailVerified: boolean;
  verificationCode: string;
  socialAccounts: SandboxSocialAccount[];
  tasks: SandboxTask[];
  movements: SandboxMovement[];
  dailyCompletedDates: Record<string, number>;
}

export interface SandboxResponse {
  status: number;
  body: unknown;
}

const DEMO_PASSWORD_HASH =
  '02581153fa5b7e4aba9f6090a4b3fa90:83ddc21a6e8c93372f95d2c868fbcd994d59d238d3e26a59cda4d5bbf2ee14ec79e6bf23b0f632a673adfa6ef1dc9924e44364ec16f33768f6a643ac58c7be33';
const DEMO_PIN_HASH =
  '654f6bba4ddc2b05d90bf38c238349f5:0cf6eb3df80074d47171f36baec962bc8cfc2a77542c6a47eb3fa314ca1ecf1d7de9d653727f59b69ac117d99ff3ba119dfcac42e420131e31406a1d1a1ea576';

const VALID_INVITE_CODES = new Set(['IMPULSA2026', 'AMNEXO2026']);

const SECURITY_LEVELS: Record<AccountAge, SecurityLevelOut> = {
  lt_1m: {
    level: 1,
    name: 'Recién nacida',
    color: 'red',
    age_bracket: 'lt_1m',
    daily_total_max: 10,
    allowed_actions: ['view', 'like'],
  },
  m1_3: {
    level: 2,
    name: 'En calentamiento',
    color: 'yellow',
    age_bracket: 'm1_3',
    daily_total_max: 25,
    allowed_actions: ['view', 'like', 'follow', 'page_like'],
  },
  m3_6: {
    level: 3,
    name: 'Estable',
    color: 'green',
    age_bracket: 'm3_6',
    daily_total_max: 50,
    allowed_actions: ['view', 'like', 'follow', 'page_like', 'subscribe', 'connection'],
  },
  gt_6m: {
    level: 4,
    name: 'Veterana',
    color: 'blue',
    age_bracket: 'gt_6m',
    daily_total_max: 100,
    allowed_actions: ['view', 'like', 'follow', 'page_like', 'subscribe', 'connection', 'comment'],
  },
};

function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(value: string, storedHash: string): boolean {
  const [salt, original] = storedHash.split(':');
  if (!salt || !original) return false;
  const derived = crypto.scryptSync(value, salt, 64);
  const originalBuf = Buffer.from(original, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

function createInitialTasks(): SandboxTask[] {
  const now = new Date().toISOString();
  return [
    {
      id: '10000000-0000-4000-8000-000000000101',
      platform: 'instagram',
      action: 'like',
      target: 'https://instagram.com/p/amnexo-cafe-101',
      reward_gross: 0.31,
      user_amount: 0.25,
      platform_amount: 0.06,
      verification_status: 'pending',
      assigned_at: now,
      submitted_at: null,
      verified_at: null,
      daily_task_number: null,
      title: 'Like a lanzamiento de café de especialidad colombiano',
      instructions:
        'Abre la publicación con tu cuenta vinculada, da Me gusta y toma una captura donde se vea el corazón rojo activo.',
      is_available: true,
    },
    {
      id: '10000000-0000-4000-8000-000000000102',
      platform: 'instagram',
      action: 'comment',
      target: 'https://instagram.com/reel/amnexo-finanzas-102',
      reward_gross: 0.56,
      user_amount: 0.45,
      platform_amount: 0.11,
      verification_status: 'pending',
      assigned_at: now,
      submitted_at: null,
      verified_at: null,
      daily_task_number: null,
      title: 'Comentario auténtico en reel de educación financiera',
      instructions:
        'Mira al menos 15 segundos del reel y deja un comentario positivo de 5 o más palabras sobre ahorro. Sube captura del comentario publicado.',
      is_available: true,
    },
    {
      id: '10000000-0000-4000-8000-000000000103',
      platform: 'instagram',
      action: 'follow',
      target: 'https://instagram.com/estudio.tierra.latam',
      reward_gross: 0.44,
      user_amount: 0.35,
      platform_amount: 0.09,
      verification_status: 'pending',
      assigned_at: now,
      submitted_at: null,
      verified_at: null,
      daily_task_number: null,
      title: 'Seguir a marca emprendedora de diseño sostenible',
      instructions:
        'Ingresa al perfil, pulsa Seguir y mantén el seguimiento activo por al menos 14 días. Sube captura mostrando el estado "Siguiendo".',
      is_available: true,
    },
    {
      id: '10000000-0000-4000-8000-000000000104',
      platform: 'instagram',
      action: 'view',
      target: 'https://instagram.com/reel/amnexo-freelance-104',
      reward_gross: 0.38,
      user_amount: 0.3,
      platform_amount: 0.08,
      verification_status: 'pending',
      assigned_at: now,
      submitted_at: null,
      verified_at: null,
      daily_task_number: null,
      title: 'Visualizar carrusel de herramientas para freelancers',
      instructions:
        'Revisa completo el contenido del carrusel y sube una captura de la última lámina.',
      is_available: true,
    },
    {
      id: '10000000-0000-4000-8000-000000000105',
      platform: 'instagram',
      action: 'like',
      target: 'https://instagram.com/p/comunidad-latam-dev',
      reward_gross: 0.25,
      user_amount: 0.2,
      platform_amount: 0.05,
      verification_status: 'pending',
      assigned_at: now,
      submitted_at: null,
      verified_at: null,
      daily_task_number: null,
      title: 'Like a publicación de comunidad tech LATAM',
      instructions:
        'Abre la publicación activa y da Me gusta. Adjunta la captura de pantalla como comprobante.',
      is_available: true,
    },
  ];
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

interface TokenRecord {
  userId: string;
  expiresAt: number;
}

class SandboxStore {
  private users = new Map<string, SandboxUser>();
  private challenges = new Map<string, { userId: string; expiresAt: number }>();
  private setupTokens = new Map<string, { userId: string; expiresAt: number }>();
  private accessTokens = new Map<string, TokenRecord>();
  private refreshTokens = new Map<string, TokenRecord>();
  private movementSeq = 1;

  constructor() {
    this.seedDemoUser();
  }

  private seedDemoUser(): void {
    const userId = '20000000-0000-4000-8000-000000000013';
    this.users.set('noel13@impulsa.app', {
      id: userId,
      email: 'noel13@impulsa.app',
      display_name: 'Noel',
      role: 'user',
      country: 'CO',
      timezone: 'America/Bogota',
      passwordHash: DEMO_PASSWORD_HASH,
      pinHash: DEMO_PIN_HASH,
      pinAttempts: 0,
      pinLockedUntil: null,
      emailVerified: true,
      verificationCode: '000000',
      socialAccounts: [
        {
          id: '30000000-0000-4000-8000-000000000001',
          platform: 'instagram',
          username: 'noel13_real_ig',
          declared_age: 'm1_3',
          security_level: SECURITY_LEVELS.m1_3,
          status: 'active',
          paused_until: null,
          pause_reason: null,
          linked_at: '2026-10-12T14:20:00.000Z',
          unlinked_at: null,
        },
      ],
      tasks: createInitialTasks(),
      movements: [],
      dailyCompletedDates: {},
    });
  }

  private issueTokens(userId: string): {
    access_token: string;
    refresh_token: string;
    token_type: 'bearer';
    expires_in: number;
  } {
    const access_token = `am_acc_${crypto.randomBytes(24).toString('hex')}`;
    const refresh_token = `am_ref_${crypto.randomBytes(24).toString('hex')}`;
    const accessTtlSec = 900;
    const refreshTtlSec = 60 * 60 * 24 * 30;

    this.accessTokens.set(access_token, {
      userId,
      expiresAt: Date.now() + accessTtlSec * 1000,
    });
    this.refreshTokens.set(refresh_token, {
      userId,
      expiresAt: Date.now() + refreshTtlSec * 1000,
    });

    return { access_token, refresh_token, token_type: 'bearer', expires_in: accessTtlSec };
  }

  private getUserById(userId: string): SandboxUser | undefined {
    for (const user of this.users.values()) {
      if (user.id === userId) return user;
    }
    return undefined;
  }

  private authenticate(bearerToken: string | undefined): SandboxUser | null {
    if (!bearerToken) return null;
    const record = this.accessTokens.get(bearerToken);
    if (!record || record.expiresAt < Date.now()) {
      if (record) this.accessTokens.delete(bearerToken);
      return null;
    }
    return this.getUserById(record.userId) ?? null;
  }

  handleRequest(
    method: string,
    path: string,
    body: Record<string, unknown>,
    bearerToken?: string,
    query?: Record<string, string>,
  ): SandboxResponse {
    // POST /auth/login
    if (method === 'POST' && path === '/auth/login') {
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      if (!email || !password) {
        return {
          status: 422,
          body: {
            error: {
              code: 'datos_invalidos',
              message: 'Revisa los datos ingresados e inténtalo de nuevo.',
              fields: [
                ...(!email ? [{ field: 'email', message: 'Este campo es obligatorio.' }] : []),
                ...(!password ? [{ field: 'password', message: 'Este campo es obligatorio.' }] : []),
              ],
            },
          },
        };
      }
      const user = this.users.get(email);
      if (!user || !verifySecret(password, user.passwordHash)) {
        return {
          status: 401,
          body: {
            error: {
              code: 'credenciales_invalidas',
              message: 'Correo o contraseña incorrectos.',
            },
          },
        };
      }
      if (!user.emailVerified) {
        return {
          status: 403,
          body: {
            error: {
              code: 'cuenta_sin_verificar',
              message: 'Primero verifica tu correo electrónico.',
            },
          },
        };
      }

      const challenge_token = `chl_${crypto.randomBytes(18).toString('hex')}`;
      this.challenges.set(challenge_token, {
        userId: user.id,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });

      return {
        status: 200,
        body: {
          status: 'pin_required',
          challenge_token,
          expires_in: 300,
          new_device: false,
        },
      };
    }

    // POST /auth/login/verify-pin
    if (method === 'POST' && path === '/auth/login/verify-pin') {
      const challenge_token = String(body.challenge_token ?? '');
      const pin = String(body.pin ?? '');
      const challenge = this.challenges.get(challenge_token);

      if (!challenge || challenge.expiresAt < Date.now()) {
        return {
          status: 401,
          body: {
            error: {
              code: 'sesion_expirada',
              message: 'Tu sesión venció. Vuelve a empezar.',
            },
          },
        };
      }

      const user = this.getUserById(challenge.userId);
      if (!user) {
        return {
          status: 401,
          body: {
            error: {
              code: 'credenciales_invalidas',
              message: 'Correo o contraseña incorrectos.',
            },
          },
        };
      }

      if (user.pinLockedUntil && user.pinLockedUntil > Date.now()) {
        return {
          status: 423,
          body: {
            error: {
              code: 'pin_bloqueado',
              message: 'Por seguridad, tu PIN está bloqueado temporalmente.',
            },
          },
        };
      }

      if (!verifySecret(pin, user.pinHash)) {
        user.pinAttempts += 1;
        if (user.pinAttempts >= 5) {
          user.pinLockedUntil = Date.now() + 30 * 60 * 1000;
          return {
            status: 423,
            body: {
              error: {
                code: 'pin_bloqueado',
                message: 'Por seguridad, tu PIN está bloqueado temporalmente.',
              },
            },
          };
        }
        return {
          status: 401,
          body: {
            error: {
              code: 'pin_incorrecto',
              message: `Ese PIN no es correcto. Te quedan ${5 - user.pinAttempts} intentos.`,
            },
          },
        };
      }

      user.pinAttempts = 0;
      user.pinLockedUntil = null;
      this.challenges.delete(challenge_token);
      const tokens = this.issueTokens(user.id);

      return {
        status: 200,
        body: {
          ...tokens,
          user: {
            id: user.id,
            email: user.email,
            display_name: user.display_name,
            timezone: user.timezone,
          },
        },
      };
    }

    // POST /auth/register
    if (method === 'POST' && path === '/auth/register') {
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      const invitation_code = String(body.invitation_code ?? '').trim().toUpperCase();
      const display_name = String(body.display_name ?? '').trim();
      const country = String(body.country ?? 'CO').trim().toUpperCase();
      const timezone = String(body.timezone ?? 'America/Bogota').trim();

      if (!VALID_INVITE_CODES.has(invitation_code)) {
        return {
          status: 400,
          body: {
            error: {
              code: 'codigo_invalido',
              message: 'El código de invitación no es válido para la beta cerrada.',
            },
          },
        };
      }

      if (this.users.has(email)) {
        return {
          status: 409,
          body: {
            error: {
              code: 'email_ya_registrado',
              message: 'Ese correo ya tiene una cuenta. Inicia sesión o recupera tu acceso.',
            },
          },
        };
      }

      const fields: Array<{ field: string; message: string }> = [];
      if (!display_name || display_name.length < 2) {
        fields.push({ field: 'display_name', message: 'Es demasiado corto.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fields.push({ field: 'email', message: 'El formato no es válido.' });
      }
      if (
        password.length < 8 ||
        !/[A-Z]/.test(password) ||
        !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^A-Za-z0-9]/.test(password)
      ) {
        fields.push({
          field: 'password',
          message: 'Tu contraseña no es lo bastante fuerte.',
        });
      }

      if (fields.length > 0) {
        return {
          status: 422,
          body: {
            error: {
              code: 'datos_invalidos',
              message: 'Revisa los datos ingresados e inténtalo de nuevo.',
              fields,
            },
          },
        };
      }

      const newUser: SandboxUser = {
        id: crypto.randomUUID(),
        email,
        display_name,
        role: 'user',
        country,
        timezone,
        passwordHash: hashSecret(password),
        pinHash: '',
        pinAttempts: 0,
        pinLockedUntil: null,
        emailVerified: false,
        verificationCode: '123456',
        socialAccounts: [
          {
            id: crypto.randomUUID(),
            platform: 'instagram',
            username: `${display_name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'nuevo'}_ig`,
            declared_age: 'm1_3',
            security_level: SECURITY_LEVELS.m1_3,
            status: 'active',
            paused_until: null,
            pause_reason: null,
            linked_at: new Date().toISOString(),
            unlinked_at: null,
          },
        ],
        tasks: createInitialTasks(),
        movements: [],
        dailyCompletedDates: {},
      };

      this.users.set(email, newUser);
      return {
        status: 201,
        body: {
          message: 'Cuenta creada. Revisa tu correo para ingresar el código de 6 dígitos.',
          email: newUser.email,
          resend_in_seconds: 45,
        },
      };
    }

    // POST /auth/verify-email
    if (method === 'POST' && path === '/auth/verify-email') {
      const email = String(body.email ?? '').trim().toLowerCase();
      const code = String(body.code ?? '').trim();
      const user = this.users.get(email);

      if (!user) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_disponible',
              message: 'No encontramos una cuenta asociada a ese correo.',
            },
          },
        };
      }

      if (code === '000000') {
        return {
          status: 400,
          body: {
            error: {
              code: 'codigo_expirado',
              message: 'Ese código venció. Pide uno nuevo.',
            },
          },
        };
      }

      if (code !== user.verificationCode) {
        return {
          status: 400,
          body: {
            error: {
              code: 'codigo_incorrecto',
              message: 'Código incorrecto.',
            },
          },
        };
      }

      user.emailVerified = true;
      const setup_token = `stp_${crypto.randomBytes(18).toString('hex')}`;
      this.setupTokens.set(setup_token, {
        userId: user.id,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });

      return {
        status: 200,
        body: { setup_token, expires_in: 600 },
      };
    }

    // POST /auth/setup-2fa
    if (method === 'POST' && path === '/auth/setup-2fa') {
      const setup_token = String(body.setup_token ?? '');
      const pin = String(body.pin ?? '');
      const pin_confirm = String(body.pin_confirm ?? '');
      const setupRecord = this.setupTokens.get(setup_token);

      if (!setupRecord || setupRecord.expiresAt < Date.now()) {
        return {
          status: 401,
          body: {
            error: {
              code: 'token_invalido',
              message: 'Este paso ya no es válido. Vuelve a empezar.',
            },
          },
        };
      }

      if (!/^\d{4}$/.test(pin) || pin !== pin_confirm) {
        return {
          status: 422,
          body: {
            error: {
              code: 'pins_no_coinciden',
              message: 'Los dos PIN no coinciden. Inténtalo de nuevo.',
            },
          },
        };
      }

      if (['1234', '4321', '0000', '1111', '2222', '9999'].includes(pin)) {
        return {
          status: 422,
          body: {
            error: {
              code: 'pin_debil',
              message: 'Ese PIN es muy fácil de adivinar. Elige otro.',
            },
          },
        };
      }

      const user = this.getUserById(setupRecord.userId);
      if (!user) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_disponible',
              message: 'Esta cuenta no está disponible.',
            },
          },
        };
      }

      user.pinHash = hashSecret(pin);
      this.setupTokens.delete(setup_token);
      const tokens = this.issueTokens(user.id);

      return {
        status: 201,
        body: {
          ...tokens,
          user: {
            id: user.id,
            email: user.email,
            display_name: user.display_name,
            timezone: user.timezone,
          },
        },
      };
    }

    // POST /auth/refresh
    if (method === 'POST' && path === '/auth/refresh') {
      const refresh_token = String(body.refresh_token ?? '');
      const record = this.refreshTokens.get(refresh_token);
      if (!record || record.expiresAt < Date.now()) {
        if (record) this.refreshTokens.delete(refresh_token);
        return {
          status: 401,
          body: {
            error: {
              code: 'refresh_invalido',
              message: 'Tu sesión venció. Inicia sesión de nuevo.',
            },
          },
        };
      }
      this.refreshTokens.delete(refresh_token);
      const tokens = this.issueTokens(record.userId);
      return { status: 200, body: tokens };
    }

    // Authenticated endpoints below
    const user = this.authenticate(bearerToken);
    if (!user) {
      return {
        status: 401,
        body: {
          error: {
            code: 'sesion_expirada',
            message: 'Tu sesión venció. Vuelve a empezar.',
          },
        },
      };
    }

    // GET /auth/me
    if (method === 'GET' && path === '/auth/me') {
      return {
        status: 200,
        body: {
          id: user.id,
          device_id: '40000000-0000-4000-8000-000000000001',
          email: user.email,
          display_name: user.display_name,
          role: user.role,
        },
      };
    }

    // POST /auth/logout
    if (method === 'POST' && path === '/auth/logout') {
      if (bearerToken) this.accessTokens.delete(bearerToken);
      return {
        status: 200,
        body: { message: 'Sesión cerrada.' },
      };
    }

    // ====================================================
    // SOCIAL ACCOUNTS (/social-accounts)
    // ====================================================

    // POST /social-accounts/connect
    if (method === 'POST' && path === '/social-accounts/connect') {
      const platform = String(body.platform ?? '') as SocialPlatform;
      const username = String(body.username ?? '').trim().replace(/^@+/, '');
      const declared_age = String(body.declared_age ?? '') as AccountAge;

      const validPlatforms: SocialPlatform[] = [
        'instagram',
        'tiktok',
        'facebook',
        'youtube',
        'x',
        'linkedin',
      ];
      if (!validPlatforms.includes(platform) || !(declared_age in SECURITY_LEVELS) || username.length < 3) {
        return {
          status: 422,
          body: {
            error: {
              code: 'datos_invalidos',
              message: 'Revisa los datos ingresados e inténtalo de nuevo.',
              fields: [
                ...(username.length < 3
                  ? [{ field: 'username', message: 'Es demasiado corto.' }]
                  : []),
              ],
            },
          },
        };
      }

      const activeOnPlatform = user.socialAccounts.filter(
        (acc) => acc.platform === platform && acc.status !== 'unlinked',
      );
      if (activeOnPlatform.length >= 2) {
        return {
          status: 400,
          body: {
            error: {
              code: 'max_cuentas_por_red',
              message: `Ya tienes 2 cuentas en ${platform}. Desvincula una primero.`,
            },
          },
        };
      }

      const unlinkedMatch = user.socialAccounts
        .filter(
          (acc) =>
            acc.platform === platform &&
            acc.username.toLowerCase() === username.toLowerCase() &&
            acc.status === 'unlinked' &&
            acc.unlinked_at,
        )
        .sort((a, b) => (b.unlinked_at ?? '').localeCompare(a.unlinked_at ?? ''))[0];

      if (unlinkedMatch?.unlinked_at) {
        const hoursSince =
          (Date.now() - new Date(unlinkedMatch.unlinked_at).getTime()) / (1000 * 60 * 60);
        if (hoursSince < 48) {
          const remaining = Math.max(1, Math.ceil(48 - hoursSince));
          return {
            status: 400,
            body: {
              error: {
                code: 'cooldown_revinculacion',
                message: `Acabas de desvincular esa cuenta. Podrás volver a vincularla en ${remaining} horas.`,
              },
            },
          };
        }
      }

      const created: SandboxSocialAccount = {
        id: crypto.randomUUID(),
        platform,
        username,
        declared_age,
        security_level: SECURITY_LEVELS[declared_age],
        status: 'active',
        paused_until: null,
        pause_reason: null,
        linked_at: new Date().toISOString(),
        unlinked_at: null,
      };
      user.socialAccounts.unshift(created);
      return { status: 201, body: created };
    }

    // GET /social-accounts
    if (method === 'GET' && path === '/social-accounts') {
      const visible = user.socialAccounts.filter((acc) => acc.status !== 'unlinked');
      return {
        status: 200,
        body: {
          accounts: visible,
          total: visible.length,
        },
      };
    }

    // GET /social-accounts/{id}
    const socialGetMatch = path.match(/^\/social-accounts\/([^/]+)$/);
    if (method === 'GET' && socialGetMatch) {
      const account = user.socialAccounts.find(
        (acc) => acc.id === socialGetMatch[1] && acc.status !== 'unlinked',
      );
      if (!account) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_encontrada',
              message: 'No encontramos esa cuenta social.',
            },
          },
        };
      }
      return { status: 200, body: account };
    }

    // POST /social-accounts/{id}/pause
    const socialPauseMatch = path.match(/^\/social-accounts\/([^/]+)\/pause$/);
    if (method === 'POST' && socialPauseMatch) {
      const account = user.socialAccounts.find(
        (acc) => acc.id === socialPauseMatch[1] && acc.status !== 'unlinked',
      );
      if (!account) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_encontrada',
              message: 'No encontramos esa cuenta social.',
            },
          },
        };
      }
      if (account.status === 'paused') {
        return {
          status: 400,
          body: {
            error: {
              code: 'cuenta_ya_pausada',
              message: 'Esta cuenta ya está pausada.',
            },
          },
        };
      }

      const hours = Number(body.hours ?? 24);
      if (!Number.isFinite(hours) || hours < 1 || hours > 720) {
        return {
          status: 422,
          body: {
            error: {
              code: 'datos_invalidos',
              message: 'La pausa debe ser entre 1 y 720 horas.',
            },
          },
        };
      }

      const reason = body.reason ? String(body.reason).trim() : null;
      account.status = 'paused';
      account.pause_reason = reason || null;
      account.paused_until = new Date(Date.now() + hours * 3600 * 1000).toISOString();
      return { status: 200, body: account };
    }

    // POST /social-accounts/{id}/resume
    const socialResumeMatch = path.match(/^\/social-accounts\/([^/]+)\/resume$/);
    if (method === 'POST' && socialResumeMatch) {
      const account = user.socialAccounts.find(
        (acc) => acc.id === socialResumeMatch[1] && acc.status !== 'unlinked',
      );
      if (!account) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_encontrada',
              message: 'No encontramos esa cuenta social.',
            },
          },
        };
      }
      if (account.status !== 'paused') {
        return {
          status: 400,
          body: {
            error: {
              code: 'cuenta_no_pausada',
              message: 'Esta cuenta no está pausada.',
            },
          },
        };
      }
      account.status = 'active';
      account.paused_until = null;
      account.pause_reason = null;
      return { status: 200, body: account };
    }

    // DELETE /social-accounts/{id}
    const socialDeleteMatch = path.match(/^\/social-accounts\/([^/]+)$/);
    if (method === 'DELETE' && socialDeleteMatch) {
      const account = user.socialAccounts.find(
        (acc) => acc.id === socialDeleteMatch[1] && acc.status !== 'unlinked',
      );
      if (!account) {
        return {
          status: 404,
          body: {
            error: {
              code: 'cuenta_no_encontrada',
              message: 'No encontramos esa cuenta social.',
            },
          },
        };
      }
      account.status = 'unlinked';
      account.unlinked_at = new Date().toISOString();
      return {
        status: 200,
        body: { message: 'Cuenta desvinculada. Podrás volver a vincularla en 48 horas.' },
      };
    }

    // ====================================================
    // TASKS & WALLET (/tasks)
    // ====================================================

    // GET /tasks/daily-limit
    if (method === 'GET' && path === '/tasks/daily-limit') {
      const date = todayKey();
      const completed_count = user.dailyCompletedDates[date] ?? 0;
      const max_daily = 3;
      return {
        status: 200,
        body: {
          date,
          completed_count,
          remaining: Math.max(0, max_daily - completed_count),
          max_daily,
        },
      };
    }

    // GET /tasks/available
    if (method === 'GET' && path === '/tasks/available') {
      const activePlatforms = new Set(
        user.socialAccounts.filter((a) => a.status === 'active').map((a) => a.platform),
      );
      const available = user.tasks.filter(
        (t) => t.is_available && activePlatforms.has(t.platform),
      );
      return { status: 200, body: { tasks: available, total: available.length } };
    }

    // GET /tasks/pending
    if (method === 'GET' && path === '/tasks/pending') {
      const pending = user.tasks.filter(
        (t) => !t.is_available && t.verification_status === 'pending',
      );
      return { status: 200, body: { tasks: pending, total: pending.length } };
    }

    // GET /tasks/history
    if (method === 'GET' && path === '/tasks/history') {
      const statusFilter = query?.status;
      const historyTasks = user.tasks.filter((t) =>
        !t.is_available && (statusFilter ? t.verification_status === statusFilter : true),
      );
      return { status: 200, body: { tasks: historyTasks, total: historyTasks.length } };
    }

    // POST /tasks/{id}/submit
    const submitMatch = path.match(/^\/tasks\/([^/]+)\/submit$/);
    if (method === 'POST' && submitMatch) {
      const taskId = submitMatch[1];
      const date = todayKey();
      const completedToday = user.dailyCompletedDates[date] ?? 0;

      if (completedToday >= 3) {
        return {
          status: 400,
          body: {
            error: {
              code: 'limite_diario_alcanzado',
              message: 'Ya completaste tus 3 tareas diarias gratuitas. ¡Apoyo Mutuo P2P está desbloqueado!',
            },
          },
        };
      }

      const task = user.tasks.find((t) => t.id === taskId);
      if (!task) {
        return {
          status: 404,
          body: {
            error: {
              code: 'tarea_no_existe',
              message: 'No encontramos esa tarea.',
            },
          },
        };
      }

      const screenshot_url = String(body.screenshot_url ?? '').trim();
      const notes = String(body.notes ?? '').trim();

      if (!screenshot_url) {
        return {
          status: 422,
          body: {
            error: {
              code: 'datos_invalidos',
              message: 'Revisa los datos ingresados e inténtalo de nuevo.',
              fields: [{ field: 'screenshot_url', message: 'Este campo es obligatorio.' }],
            },
          },
        };
      }

      task.is_available = false;
      task.verification_status = 'pending';
      task.submitted_at = new Date().toISOString();
      task.screenshot_url = screenshot_url;
      task.notes = notes;
      task.daily_task_number = completedToday + 1;
      user.dailyCompletedDates[date] = completedToday + 1;

      user.movements.unshift({
        id: this.movementSeq++,
        type: 'task_reward_pending',
        amount: task.user_amount,
        description: `${task.action} · ${task.title}`,
        created_at: new Date().toISOString(),
      });

      return {
        status: 200,
        body: task,
      };
    }

    // GET /tasks/wallet/balance
    if (method === 'GET' && path === '/tasks/wallet/balance') {
      const available = user.movements
        .filter((m) => m.type === 'task_reward')
        .reduce((acc, m) => acc + m.amount, 0);
      const pending = user.movements
        .filter((m) => m.type === 'task_reward_pending')
        .reduce((acc, m) => acc + m.amount, 0);
      const total_earned = available;

      return {
        status: 200,
        body: {
          available: Number(available.toFixed(2)),
          pending: Number(pending.toFixed(2)),
          total_earned: Number(total_earned.toFixed(2)),
        },
      };
    }

    // GET /tasks/wallet/movements (returns MovementOut[] directly, matching FastAPI)
    if (method === 'GET' && path === '/tasks/wallet/movements') {
      return {
        status: 200,
        body: user.movements,
      };
    }

    return {
      status: 404,
      body: {
        error: {
          code: 'no_encontrado',
          message: 'Endpoint no encontrado en el servidor.',
        },
      },
    };
  }
}

export const sandboxStore = new SandboxStore();
