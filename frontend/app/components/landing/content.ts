export type LandingNavItem = {
  label: string;
  href: string;
};

export type LandingFooterGroup = {
  title: string;
  links: LandingNavItem[];
};

export const landingNavItems: LandingNavItem[] = [
  { label: "Preparación", href: "#preparacion" },
  { label: "Qué hace", href: "#que-hace" },
  { label: "Cómo funciona", href: "#como-funciona" },
  { label: "Privacidad", href: "#privacidad" },
  { label: "Recursos", href: "#recursos" },
];

export const hero = {
  eyebrow: "Aula virtual para investigación educativa",
  title: "Aula virtual que registra, con consentimiento del estudiante, si su mirada sigue la clase",
  subtitle:
    "AtenDynex es un aula virtual en la que el estudiante realiza lecturas, videos y evaluaciones como en cualquier curso en línea. Durante la sesión, y solo con su consentimiento, la cámara web registra cada 5 segundos si el rostro y la mirada están orientados hacia la pantalla. Con esos registros se analiza cómo cambia la orientación a lo largo de la clase: cuánto se mantiene, cuándo se desvía y cuánto tarda en volver. Se trata de conducta visible, no de lo que el estudiante piensa; por eso los resultados los revisan docentes y observadores. Las imágenes se procesan en el propio equipo: no se guardan ni se envían.",
  primaryCta: "Ingresar a la plataforma",
  secondaryCta: "Preparación de la sesión",
  primaryHref: "/login",
  secondaryHref: "#preparacion",
  tertiaryCta: "Evaluación institucional y documentación técnica",
  tertiaryHref: "/documentacion",
  facts: [
    { title: "Qué es", text: "Un aula virtual con lecturas, videos y evaluaciones." },
    { title: "Qué registra", text: "Si el rostro y la mirada del estudiante están orientados hacia la pantalla, cada 5 segundos." },
    { title: "Para qué", text: "Investigar qué tan estable es esa orientación durante una clase." },
  ],
} as const;

export const heroVisual = {
  sessionLabel: "SESIÓN AUTORIZADA",
  title: "Evidencia observable",
  localLabel: "Local",
  metrics: [
    { label: "SEÑAL", value: "Disponible" },
    { label: "CONTEXTO", value: "Registrado" },
    { label: "ESTADO", value: "Por revisar" },
  ],
  reviewTitle: "Revisión humana",
  reviewSubtitle: "Interpretación dentro del protocolo",
  privacyNote: "Privacidad por diseño",
  consentNote: "Consentimiento activo",
} as const;

export const whatItDoes = {
  eyebrow: "Lo que hace y lo que no",
  title: "Una herramienta, no un producto milagroso",
  doesTitle: "Lo que hace",
  does: [
    "Procesa localmente señales visuales autorizadas mediante la cámara.",
    "Evalúa la calidad y suficiencia de la señal antes de producir resultados.",
    "Registra evidencia observable asociada a la orientación hacia la tarea.",
    "Mantiene un estado no observable cuando la señal resulta insuficiente.",
    "Permite contrastar inferencias con anotaciones humanas independientes.",
    "Transmite datos derivados únicamente cuando el consentimiento y el protocolo lo autorizan.",
  ],
  doesNotTitle: "Lo que NO hace",
  doesNot: [
    "No mide directamente la atención ni otros estados cognitivos.",
    "No identifica ni verifica biométricamente al estudiante.",
    "No transmite imágenes ni video en el funcionamiento previsto.",
    "No emite diagnósticos psicológicos, médicos ni educativos.",
    "No sustituye el criterio del docente o del investigador.",
    "No ejecuta decisiones o intervenciones automáticas sobre el estudiante.",
  ],
  closing:
    "La herramienta aporta evidencia complementaria; su interpretación siempre requiere contexto educativo, revisión humana y un protocolo previamente aprobado.",
} as const;

export const howItWorks = {
  eyebrow: "Cómo funciona",
  title: "Cuatro pasos, control en cada uno",
  steps: [
    {
      title: "Consentimiento y permisos",
      description:
        "La sesión comienza únicamente cuando existe consentimiento registrado y autorización para utilizar la cámara.",
    },
    {
      title: "Calibración y control de calidad",
      description:
        "La herramienta verifica que la señal sea observable y establece una referencia local para la sesión.",
    },
    {
      title: "Procesamiento edge",
      description:
        "Las señales visuales se procesan en el navegador y se transforman en características derivadas autorizadas.",
    },
    {
      title: "Contraste y análisis",
      description:
        "Las inferencias pueden contrastarse con anotaciones humanas, resultados académicos y otros instrumentos definidos en el protocolo.",
    },
  ],
} as const;

export const privacy = {
  eyebrow: "Arquitectura técnica",
  title: "La señal visual permanece en el dispositivo",
  description:
    "AtenDynex está diseñado para procesar localmente la señal de cámara. El backend recibe únicamente eventos derivados cuando su persistencia está habilitada y existe autorización vigente.",
  cards: [
    {
      title: "Procesamiento local",
      description:
        "La cámara se analiza temporalmente en el navegador. Las imágenes y el video no se almacenan ni se envían en el modo previsto.",
    },
    {
      title: "Consentimiento vigente",
      description:
        "La captura depende de las finalidades autorizadas. La ausencia, expiración o revocación del consentimiento detiene el tratamiento correspondiente.",
    },
    {
      title: "Datos derivados trazables",
      description:
        "Los eventos autorizados registran versión, sesión, calidad y procedencia sin incorporar la imagen original.",
    },
  ],
  cta: "Leer política de privacidad completa",
  href: "/privacidad",
} as const;

export const preparation = {
  eyebrow: "Antes de la sesión",
  title: "Preparación de 2 minutos para que la calibración funcione al primer intento",
  subtitle:
    "La calibración ocular compara la mirada del estudiante al centro, a la izquierda y a la derecha. Si la luz o la postura cambian, la señal no es estable y la calibración debe repetirse.",
  steps: [
    { title: "Luz de frente", description: "La luz debe llegar de frente o de lado. Conviene evitar ventanas o lámparas detrás de la cabeza." },
    { title: "Rostro centrado", description: "El rostro debe quedar en el centro de la cámara, a unos 50–70 cm de la pantalla." },
    { title: "Cámara libre", description: "Se deben cerrar Zoom, Meet u otras aplicaciones que usen la cámara y aceptar el permiso del navegador." },
    { title: "Navegador recomendado", description: "Se recomienda Chrome o Edge actualizados, en pantalla completa y con buena conexión." },
    { title: "Solo los ojos", description: "Durante la calibración la cabeza permanece quieta y solo los ojos se mueven hacia el punto." },
    { title: "Regreso al centro", description: "En el paso final se mira el punto central igual que al inicio, sin acercarse ni girar." },
  ],
  avoidTitle: "Se debe evitar",
  avoid: [
    "Moverse o acomodarse entre los pasos de la calibración.",
    "Mirar a los lados girando la cabeza en lugar de los ojos.",
    "Lentes con reflejo fuerte o una gorra que tape los ojos.",
  ],
} as const;

export const roles = {
  eyebrow: "Roles",
  title: "Qué hace cada rol en la prueba",
  cards: [
    {
      title: "Estudiante",
      task: "Acepta el consentimiento, calibra la cámara y sigue las lecturas, los videos y la evaluación del curso.",
      bullets: [
        "Accede a cursos, materiales y evaluaciones.",
        "Controla el inicio de la cámara mediante el flujo autorizado.",
        "Recibe mensajes claros cuando la señal no es observable.",
      ],
    },
    {
      title: "Docente",
      task: "Organiza el curso y programa las ventanas de observación de cada puesto del aula.",
      bullets: [
        "Gestiona cursos, materiales y evaluaciones.",
        "Consulta calificaciones y progreso académico.",
        "Accede únicamente a resúmenes autorizados por el protocolo.",
      ],
    },
    {
      title: "Observador",
      task: "Observa al estudiante asignado durante 5 segundos y registra lo que ve con una sola selección.",
      bullets: [
        "Registra conducta visible durante ventanas sincronizadas.",
        "Trabaja sin consultar predicciones del modelo.",
        "Puede declarar evidencia incierta o no observable.",
      ],
    },
    {
      title: "Investigador",
      task: "Revisa resultados agregados y seudonimizados para contrastar el modelo con las anotaciones.",
      bullets: [
        "Consulta evidencia pseudonimizada y autorizada.",
        "Contrasta inferencias con anotaciones humanas.",
        "Revisa cobertura, incertidumbre y métricas del artefacto.",
      ],
    },
  ],
} as const;

export const requirements = {
  eyebrow: "Requisitos",
  title: "Qué se necesita para evaluar AtenDynex",
  items: [
    "Navegador moderno compatible con cámara y WebAssembly.",
    "Conexión HTTPS para habilitar los permisos de cámara.",
    "Cámara web disponible y autorizada por el participante.",
    "Consentimiento registrado y vigente para la finalidad aplicable.",
    "Recursos suficientes para cargar y ejecutar el procesamiento local.",
    "Conectividad con AtenDynex para persistir eventos derivados autorizados.",
  ],
  note: "Los detalles técnicos adicionales están en la documentación.",
  href: "/documentacion",
} as const;

export const useCases = {
  eyebrow: "Casos de uso",
  title: "Aplicaciones previstas",
  cards: [
    {
      title: "Actividades de educación superior",
      description:
        "Recopilación complementaria de evidencia observable durante lecturas, videos y evaluaciones digitales, bajo un protocolo autorizado.",
    },
    {
      title: "Investigación educativa",
      description:
        "Construcción y validación de modelos mediante contraste con observaciones humanas, autoinformes y resultados académicos.",
    },
    {
      title: "Pilotos institucionales",
      description:
        "Evaluación técnica de compatibilidad, latencia, calidad de señal y comportamiento del procesamiento edge antes de ampliar el uso.",
    },
  ],
} as const;

export const docs = {
  eyebrow: "Recursos",
  title: "Documentación y enlaces",
  links: [
    { title: "Documentación general", href: "/documentacion", external: false },
    { title: "Privacidad y tratamiento de datos", href: "/privacidad", external: false },
    { title: "Seguridad de la plataforma", href: "/seguridad", external: false },
    { title: "Términos de uso", href: "/terminos", external: false },
    { title: "Acceso a AtenDynex", href: "/login", external: false },
  ],
} as const;

export const finalCta = {
  title: "Acceso para participantes",
  participantDescription:
    "El participante ingresa con la cuenta asignada por su docente. Antes de la primera sesión conviene revisar la guía de preparación.",
  participantButton: "Ingresar a la plataforma",
  participantHref: "/login",
  institutionalTitle: "Evaluación de AtenDynex en una institución",
  description:
    "Los requisitos técnicos y metodológicos permiten planificar una evaluación controlada de la herramienta con una institución o un equipo de investigación.",
  button: "Solicitar evaluación institucional",
  href: "/documentacion",
  note: "Evaluación sujeta a disponibilidad, protocolo aplicable y autorización institucional",
} as const;

export const landingFooter = {
  description:
    "Herramienta técnica para la observación de evidencia en contextos educativos.",
  groups: [
    {
      title: "Herramienta",
      links: [
        { label: "Qué hace", href: "#que-hace" },
        { label: "Cómo funciona", href: "#como-funciona" },
        { label: "Privacidad", href: "#privacidad" },
        { label: "Requisitos", href: "#requisitos" },
      ],
    },
    {
      title: "Recursos",
      links: [
        { label: "Documentación", href: "/documentacion" },
        { label: "Seguridad", href: "/seguridad" },
        { label: "Acceso", href: "/login" },
        { label: "Privacidad", href: "/privacidad" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Política de privacidad", href: "/privacidad" },
        { label: "Términos de uso", href: "/terminos" },
      ],
    },
  ] satisfies LandingFooterGroup[],
  copyright:
    "© 2026 AtenDynex. Herramienta técnica para observación educativa e investigación.",
} as const;
