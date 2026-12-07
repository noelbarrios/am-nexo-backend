export default function Home() {
  return (
    <main className="min-h-screen bg-white text-gray-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-green-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">I</span>
            </div>
            <span className="text-xl font-bold">IMPULSA</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-600">
            <a href="#como-funciona" className="hover:text-blue-600 transition-colors">Cómo funciona</a>
            <a href="#beneficios" className="hover:text-blue-600 transition-colors">Beneficios</a>
            <a href="#apoyo-mutuo" className="hover:text-blue-600 transition-colors">Apoyo Mutuo</a>
            <a href="#referidos" className="hover:text-blue-600 transition-colors">Referidos</a>
          </div>
          <div className="flex items-center gap-3">
            <button className="hidden sm:block text-sm font-medium text-gray-700 hover:text-blue-600 transition-colors">
              Iniciar sesión
            </button>
            <button className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-all shadow-sm hover:shadow-md">
              Crear cuenta
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-white to-green-50"></div>
        <div className="absolute top-20 -left-20 w-72 h-72 bg-blue-200 rounded-full opacity-30 blur-3xl"></div>
        <div className="absolute bottom-0 -right-20 w-96 h-96 bg-green-200 rounded-full opacity-30 blur-3xl"></div>

        <div className="relative max-w-7xl mx-auto px-6 py-24 md:py-32 text-center">
          <div className="inline-flex items-center gap-2 bg-white border border-blue-100 rounded-full px-4 py-1.5 mb-8 shadow-sm">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            <span className="text-xs font-medium text-gray-700">Beta cerrada · Acceso por invitación</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6">
            Gana dinero con tus
            <span className="block bg-gradient-to-r from-blue-600 to-green-500 bg-clip-text text-transparent">
              redes sociales
            </span>
          </h1>

          <p className="text-xl md:text-2xl text-gray-600 max-w-3xl mx-auto mb-10">
            Tareas simples que toman segundos. Sin experiencia. Sin inversión. Disponible en <strong>web, móvil y escritorio</strong>.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button className="w-full sm:w-auto px-8 py-4 bg-blue-600 text-white rounded-xl text-lg font-semibold hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5">
              Comenzar ahora
            </button>
            <button className="w-full sm:w-auto px-8 py-4 bg-white text-blue-600 border-2 border-blue-100 rounded-xl text-lg font-semibold hover:border-blue-600 transition-all">
              Ver cómo funciona
            </button>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-gray-500">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
              Retiros en USDT, LTC o BTC
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
              Pagos por QvaPay
            </div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
              Funciona offline
            </div>
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">¿Cómo funciona?</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Tres pasos simples para empezar a ganar desde hoy mismo.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="group bg-gradient-to-br from-blue-50 to-white p-8 rounded-2xl border border-blue-100 hover:shadow-xl transition-all">
              <div className="w-14 h-14 bg-blue-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-xl">1</span>
              </div>
              <h3 className="text-2xl font-bold mb-3">Regístrate</h3>
              <p className="text-gray-600">Crea tu cuenta con un código de invitación. Verifica tu correo y configura tu PIN de seguridad.</p>
            </div>

            <div className="group bg-gradient-to-br from-green-50 to-white p-8 rounded-2xl border border-green-100 hover:shadow-xl transition-all">
              <div className="w-14 h-14 bg-green-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-xl">2</span>
              </div>
              <h3 className="text-2xl font-bold mb-3">Conecta tus redes</h3>
              <p className="text-gray-600">Vincula Instagram, TikTok, YouTube, Facebook o X. Recibirás tareas personalizadas para cada plataforma.</p>
            </div>

            <div className="group bg-gradient-to-br from-purple-50 to-white p-8 rounded-2xl border border-purple-100 hover:shadow-xl transition-all">
              <div className="w-14 h-14 bg-purple-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                <span className="text-white font-bold text-xl">3</span>
              </div>
              <h3 className="text-2xl font-bold mb-3">Gana y retira</h3>
              <p className="text-gray-600">Completa tareas, acumula saldo y retira cuando quieras. Sin mínimos, sin esperas.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Beneficios */}
      <section id="beneficios" className="py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">¿Por qué IMPULSA?</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Pensada para Cuba, diseñada para todos.</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: "Multiplataforma", desc: "Accede desde web, móvil o escritorio. Tu cuenta funciona igual en todos.", icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
              { title: "Modo offline", desc: "Internet inestable no es problema. Las tareas se guardan en tu dispositivo.", icon: "M5 13l4 4L19 7" },
              { title: "Retiros flexibles", desc: "Recibe en USDT, LTC, BTC o por QvaPay. Tú eliges cómo cobrar.", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
              { title: "Seguridad real", desc: "PIN de 2 factores, dispositivos vinculados y cifrado de extremo a extremo.", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
            ].map((b, i) => (
              <div key={i} className="bg-white p-6 rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-lg transition-all">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={b.icon} />
                  </svg>
                </div>
                <h3 className="text-lg font-bold mb-2">{b.title}</h3>
                <p className="text-sm text-gray-600">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Apoyo Mutuo (P2P) */}
      <section id="apoyo-mutuo" className="py-24 bg-white">
        <div className="max-w-5xl mx-auto px-6">
          <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-green-600 rounded-3xl p-10 md:p-16 text-white shadow-2xl">
            <div className="flex flex-col md:flex-row items-center gap-10">
              <div className="flex-1">
                <div className="inline-block bg-white/20 backdrop-blur-sm rounded-full px-4 py-1.5 text-xs font-semibold mb-6">
                  🔥 Función exclusiva
                </div>
                <h2 className="text-4xl md:text-5xl font-bold mb-6">Apoyo Mutuo</h2>
                <p className="text-lg opacity-90 mb-6 leading-relaxed">
                  Intercambia servicios directamente con otros usuarios. Tú pones tu habilidad, ellos ponen la suya. Sin intermediarios.
                </p>
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
                    <span>Contratos con reputación verificada</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
                    <span>Chat en tiempo real y modo asincrónico</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/></svg>
                    <span>Sistema de disputas con votación comunitaria</span>
                  </div>
                </div>
              </div>

              <div className="flex-shrink-0 w-full md:w-72">
                <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-6">
                  <div className="text-center">
                    <div className="text-5xl font-bold mb-2">3</div>
                    <div className="text-sm opacity-90 mb-4">tareas diarias</div>
                    <div className="w-full h-px bg-white/20 my-4"></div>
                    <div className="text-xs opacity-75">
                      Completa 3 tareas al día para desbloquear Apoyo Mutuo.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Referidos */}
      <section id="referidos" className="py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">Invita y gana</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">Gana comisiones cuando tus amigos completen tareas. Hasta 3 niveles.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {[
              { nivel: "Nivel 1", desc: "Tus referidos directos", color: "from-blue-500 to-blue-600" },
              { nivel: "Nivel 2", desc: "Los referidos de tus referidos", color: "from-green-500 to-green-600" },
              { nivel: "Nivel 3", desc: "Tercer nivel de la red", color: "from-purple-500 to-purple-600" },
            ].map((n, i) => (
              <div key={i} className={`bg-gradient-to-br ${n.color} rounded-2xl p-8 text-white shadow-lg`}>
                <div className="text-sm font-semibold opacity-80 mb-2">{n.nivel}</div>
                <div className="text-lg font-bold mb-3">{n.desc}</div>
                <div className="text-3xl font-extrabold">Comisión</div>
              </div>
            ))}
          </div>

          <div className="text-center mt-12">
            <button className="px-8 py-4 bg-gray-900 text-white rounded-xl font-semibold hover:bg-gray-800 transition-all shadow-lg">
              Obtener mi código de invitación
            </button>
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">¿Listo para empezar?</h2>
          <p className="text-xl text-gray-600 mb-10">
            Miles de cubanos ya están ganando con IMPULSA. Te esperamos.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button className="px-10 py-4 bg-blue-600 text-white rounded-xl text-lg font-bold hover:bg-blue-700 transition-all shadow-lg hover:shadow-xl">
              Crear cuenta gratis
            </button>
            <button className="px-10 py-4 bg-white text-gray-700 border-2 border-gray-200 rounded-xl text-lg font-bold hover:border-gray-400 transition-all">
              Ver preguntas frecuentes
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 mb-12">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-green-500 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-lg">I</span>
                </div>
                <span className="text-xl font-bold">IMPULSA</span>
              </div>
              <p className="text-gray-400 text-sm">
                Gana dinero con tus redes sociales. Simple, rápido, seguro.
              </p>
            </div>
            <div>
              <h4 className="font-bold mb-4">Producto</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#como-funciona" className="hover:text-white transition-colors">Cómo funciona</a></li>
                <li><a href="#apoyo-mutuo" className="hover:text-white transition-colors">Apoyo Mutuo</a></li>
                <li><a href="#referidos" className="hover:text-white transition-colors">Referidos</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">Soporte</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#" className="hover:text-white transition-colors">Centro de ayuda</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Contacto</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Estado del servicio</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#" className="hover:text-white transition-colors">Términos</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Privacidad</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Cookies</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-8 text-center text-gray-500 text-sm">
            <p>&copy; 2026 IMPULSA · Hecho con ❤️ en La Habana, Cuba</p>
          </div>
        </div>
      </footer>
    </main>
  )
}