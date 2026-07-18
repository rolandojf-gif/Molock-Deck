// Intelligence feed para el terminal de Moloch Deck.
//
// El contenido es estatico pero ROTA cada dia de forma determinista:
// cada vector tiene un pool de variantes y el dia del calendario elige
// cual se muestra. Los pools tienen longitudes distintas y cada vector
// usa un offset propio, de modo que el tablero completo no se repite en
// bloque (el ciclo combinado dura cientos de dias).
//
// Estructura lista para alimentarse desde JSON externo: si algun dia hay
// backend, basta con reemplazar getIntelForDate por un fetch que devuelva
// la misma forma { date, cycle, signal, ticker, primary[], secondary[] }.
//
// Trend tokens: "up-strong" | "up" | "flat" | "down" | "down-strong"
// Level tokens: "Low" | "Medium" | "High" | "Extreme"

// ---------------------------------------------------------------------------
// Helpers de fecha
// ---------------------------------------------------------------------------

function dayNumber(date) {
  // Entero estable que incrementa en 1 cada dia natural (hora local).
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function formatDate(date) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${date.getFullYear()}`;
}

function dayOfYear(date) {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const now = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((now - start) / 86400000);
}

function quarter(date) {
  return Math.floor(date.getMonth() / 3) + 1;
}

// ---------------------------------------------------------------------------
// Moloch Signal — pool de cierres geopoliticos (longitud 10)
// ---------------------------------------------------------------------------

const SIGNAL_POOL = [
  {
    quote: "Cada lab sabe que la pausa es óptima. Ninguno puede pausarse primero. Moloch sigue sonriendo.",
    context: "Tras el acuerdo Trump-Xi sobre AI freeze: tres releases frontier en 18 días.",
  },
  {
    quote: "El cuello de botella dejó de ser el modelo. Ahora es la red eléctrica, y la red eléctrica no escala con capital.",
    context: "Cuatro clusters frenados por permisos en EE.UU. mientras el Golfo firma gigavatios sin fricción.",
  },
  {
    quote: "Los export controls no frenaron a China. La obligaron a ser eficiente. Eso es estrictamente peor para el moat occidental.",
    context: "DeepSeek y Huawei reducen el gap a meses, no años, con hardware doméstico.",
  },
  {
    quote: "La safety se volvió producto, el producto se volvió moat, y el moat se volvió la nueva forma de la regulación.",
    context: "Los grandes labs absorben el compliance que mata a los pequeños. Nadie llama a eso captura.",
  },
  {
    quote: "Cuando el agente decide y el humano firma, la soberanía humana no desaparece: se convierte en un trámite estético.",
    context: "Despliegue de agentes en finanzas, RRHH y defensa sin marco de responsabilidad claro.",
  },
  {
    quote: "No habrá un día en que la AGI tome el poder. Habrá mil días en que aceptemos una sugerencia más.",
    context: "La pérdida de agencia no se anuncia: se mide en borradores que aceptas con cambios cosméticos.",
  },
  {
    quote: "La carrera no la gana el modelo más inteligente. La gana quien aguante más tiempo perdiendo dinero.",
    context: "Márgenes de inferencia frontier por debajo del 40% para todos menos Anthropic.",
  },
  {
    quote: "Durante 18 días, la inteligencia más avanzada del mundo estuvo apagada por decreto. Todos entendieron quién manda.",
    context: "Orden de Comercio del 12 de junio: 90 minutos de margen, apagón global de dos modelos frontier, vetting antes de volver.",
  },
  {
    quote: "El SOTA vive en San Francisco. Los pesos que ejecuta el resto del mundo se suben desde Hangzhou y Beijing.",
    context: "Open weights chinos: 41% de las descargas de Hugging Face; los seis modelos más usados de OpenRouter.",
  },
  {
    quote: "La capacidad máxima ya no se vende. Se concede, con lista de aprobados y cláusula tácita de revocación.",
    context: "Fable público con clasificadores; Mythos solo para organizaciones vetadas vía Glasswing. El estrato es el producto.",
  },
];

// ---------------------------------------------------------------------------
// Ticker — pool de sets de señales (longitud 9)
// ---------------------------------------------------------------------------

const TICKER_POOL = [
  [
    { time: "16:02", text: "TSMC adelanta calendario Rubin sample a Q3 2026" },
    { time: "14:31", text: "Optimus V3: primera tarea autónoma en Fremont sin teleoperador" },
    { time: "13:08", text: "DeepSeek V4.1 sample apareció en HuggingFace bajo licencia abierta" },
    { time: "11:15", text: "Stargate Texas frena por permisos eléctricos: 4 GW bloqueados" },
    { time: "10:42", text: "Anthropic memo interno filtrado sobre alignment dataset Fable 5" },
  ],
  [
    { time: "17:20", text: "xAI confirma Colossus 2 operativo con ~1M GPUs en Memphis" },
    { time: "15:44", text: "OpenAI sube límites de Operator: agentes en tareas multi-app" },
    { time: "12:53", text: "Broadcom cierra contrato de custom silicon con un quinto hyperscaler" },
    { time: "11:02", text: "G42 anuncia datacenter de 5 GW en Abu Dhabi financiado con petróleo" },
    { time: "09:30", text: "Gemini 3 Ultra lidera en razonamiento matemático, no en adopción" },
  ],
  [
    { time: "18:11", text: "Huawei Ascend 920: yields de HBM mejoran un 30% trimestral" },
    { time: "16:35", text: "Senado EE.UU. cita a los 4 grandes labs por concentración de compute" },
    { time: "14:07", text: "Figure 03 levanta $5B; pilots con BMW y Walmart en expansión" },
    { time: "12:20", text: "Alibaba Qwen 4 domina el mercado de habla china y SE Asia" },
    { time: "10:05", text: "Microsoft reasigna capex de Office a inferencia: señal de prioridad" },
  ],
  [
    { time: "17:48", text: "DeepSeek hostea inferencia a $0.14/M tokens: presión brutal sobre Occidente" },
    { time: "15:12", text: "UE activa fase 2 del AI Act: labs frontier evitan deployment en territorio" },
    { time: "13:39", text: "Claude Code supera 1M de desarrolladores activos mensuales" },
    { time: "11:50", text: "Nvidia Blackwell Ultra a full output; cola de pedidos hasta 2027" },
    { time: "09:14", text: "Muse Spark 1.1 de Meta apuesta por contexto 1M; tracción por ver" },
  ],
  [
    { time: "16:58", text: "Stargate fase 1 online: primer entrenamiento a escala gigavatio" },
    { time: "14:22", text: "Tesla FSD V14: 1 intervención cada 10.000 millas en autopista" },
    { time: "12:41", text: "Devin v3 y Cursor Composer en workflows enterprise reales, no demo" },
    { time: "10:33", text: "TSMC Arizona N2 dual-fab operativa; tensión con la fab doméstica" },
    { time: "08:50", text: "DeepSeek publica paper de eficiencia: 3x sobre GPT-5 en coste" },
  ],
  [
    { time: "18:27", text: "Anthropic supera $15B ARR; enterprise sigue migrando desde OpenAI" },
    { time: "15:55", text: "Reporte: hiring junior de software cae 35% interanual en EE.UU." },
    { time: "13:18", text: "Baidu abandona de facto la carrera frontier; pivota a aplicaciones" },
    { time: "11:07", text: "MCP se consolida como estándar: OpenAI y Google adoptan el protocolo" },
    { time: "09:42", text: "Saudi PIF entra en ronda de xAI con ticket de $10B" },
  ],
  [
    { time: "17:03", text: "OpenAI lanza Sora 2 con audio nativo; presión sobre creators y stock media" },
    { time: "15:29", text: "China restringe exportación de tierras raras clave para packaging" },
    { time: "13:44", text: "Optimus: Tesla apunta a 5.000 unidades internas para fin de año" },
    { time: "11:36", text: "AMD MI400 gana cuota en hyperscalers de segundo nivel" },
    { time: "09:58", text: "Yudkowsky publica respuesta a Aschenbrenner: el debate se recalienta" },
  ],
  [
    { time: "17:41", text: "Moonshot libera Kimi K3: 2,8T MoE, cuarto del frontier mundial" },
    { time: "15:16", text: "K3 promete pesos en Hugging Face el 27 de julio bajo MIT modificada" },
    { time: "13:02", text: "Fortune habla de nuevo shock DeepSeek en mercados tras el release de K3" },
    { time: "11:27", text: "GPT-5.6 Sol corre a 750 tok/s sobre Cerebras: inferencia como espectáculo" },
    { time: "09:35", text: "K3 Swarm Max: sub-agentes paralelos entrenados con RL propio de Moonshot" },
  ],
  [
    { time: "18:05", text: "OpenAI lanza la familia GPT-5.6: Sol, Terra y Luna" },
    { time: "16:12", text: "Reflection AI activa lease de $6.3B en Colossus 2 con GB300 hasta 2029" },
    { time: "14:23", text: "Comercio levanta los controles sobre Fable 5 y Mythos 5 tras 18 días de apagón" },
    { time: "12:08", text: "SPRIND lanza €125M para crear tres labs frontier europeos" },
    { time: "10:19", text: "OpenRouter: los seis modelos más usados ya son abiertos y chinos" },
  ],
];

// ---------------------------------------------------------------------------
// Vectores primarios — cada uno con su pool de variantes
// ---------------------------------------------------------------------------

const VECTORS_PRIMARY = [
  {
    id: "frontier-labs",
    title: "Frontier Labs Pulse",
    subtitle: "Quién marca el ritmo de la carrera AGI",
    variants: [
      {
        level: "Extreme",
        headline: "Anthropic captura enterprise. OpenAI defiende consumer. xAI sorprende en compute. Meta sangra talento.",
        rows: [
          { name: "OpenAI", trend: "up", note: "GPT-5.6 + Sora 2 + agentes nativos en macOS/iOS" },
          { name: "Anthropic", trend: "up-strong", note: "Fable 5 lidera coding; ARR >$15B" },
          { name: "Google DeepMind", trend: "flat", note: "Gemini 3 sólido, no diferenciador" },
          { name: "Meta", trend: "down", note: "Muse Spark sin tracción frontier; éxodo a xAI y Anthropic" },
          { name: "xAI", trend: "up", note: "Grok 4.5 frontier-tier; Colossus 2 con 1M GPUs" },
        ],
        signal: "Tres labs occidentales superan $10B ARR. La carrera ya no es técnica: es financiera.",
        risk: "Concentración de capital — 4 actores controlan ~90% del compute frontier global.",
      },
      {
        level: "High",
        headline: "OpenAI recupera narrativa con Sora 2 y agentes de consumo. El frente se mueve a distribución.",
        rows: [
          { name: "OpenAI", trend: "up-strong", note: "Sora 2 con audio; Operator escala a tareas multi-app" },
          { name: "Anthropic", trend: "up", note: "Mantiene enterprise; sin jugada de consumo" },
          { name: "Google DeepMind", trend: "up", note: "Gemini 3 Ultra gana en razonamiento puro" },
          { name: "Meta", trend: "down", note: "Pivota a open weights como defensa, no como visión" },
          { name: "xAI", trend: "flat", note: "Grok integra en X; monetización aún difusa" },
        ],
        signal: "El moat se desplaza del benchmark a quién controla el punto de entrada del usuario.",
        risk: "Si la capacidad se comoditiza, el premium tiene que justificar por qué cuesta 10x.",
      },
      {
        level: "Extreme",
        headline: "xAI irrumpe: Colossus 2 cambia el orden de compute. Grok 4.5 ya es frontier de pleno derecho.",
        rows: [
          { name: "xAI", trend: "up-strong", note: "Colossus 2 ~1M GPUs; el mayor cluster individual del mundo" },
          { name: "OpenAI", trend: "flat", note: "Defiende posición; Stargate aún ramping" },
          { name: "Anthropic", trend: "up", note: "Enterprise blindado, indiferente a la guerra de compute" },
          { name: "Google DeepMind", trend: "flat", note: "TPU v7 propio; menos dependiente de Nvidia" },
          { name: "Meta", trend: "down", note: "Capex enorme, retorno difuso" },
        ],
        signal: "Musk convirtió capital y velocidad de construcción en ventaja de compute en 18 meses.",
        risk: "El compute crudo no es producto. xAI aún tiene que convertir GPUs en revenue.",
      },
      {
        level: "High",
        headline: "Google DeepMind resurge: Gemini 3 cierra el gap técnico y tiene la mejor distribución del planeta.",
        rows: [
          { name: "Google DeepMind", trend: "up-strong", note: "Gemini 3 en Search, Android, Workspace por defecto" },
          { name: "OpenAI", trend: "flat", note: "Sigue liderando mindshare, no necesariamente uso" },
          { name: "Anthropic", trend: "up", note: "Enterprise premium; el adulto de la sala" },
          { name: "xAI", trend: "up", note: "Compute sí, producto enterprise no" },
          { name: "Meta", trend: "down", note: "Llama pierde tracción frente a open weights chinos" },
        ],
        signal: "Si la distribución gana a la capacidad, Google tiene la partida más fácil de todas.",
        risk: "El elefante burocrático puede pisar al ajedrecista: integración lenta, decisiones diluidas.",
      },
      {
        level: "Extreme",
        headline: "DeepSeek abre pesos frontier y desordena el tablero. Meta entra en crisis de relevancia.",
        rows: [
          { name: "DeepSeek", trend: "up-strong", note: "V4 abierto fuerza recortes de precio en todo Occidente" },
          { name: "Anthropic", trend: "up", note: "Aislado del shock: enterprise no migra por precio" },
          { name: "OpenAI", trend: "flat", note: "Presión en API; defiende con producto y distribución" },
          { name: "Google DeepMind", trend: "flat", note: "Subsidia inferencia para defender share" },
          { name: "Meta", trend: "down-strong", note: "Su tesis open source la ejecuta mejor China" },
        ],
        signal: "El open source chino se comió la propuesta de valor de Meta sin pedir permiso.",
        risk: "Comoditización de capacidad: el suelo de precio aún no se ha encontrado.",
      },
      {
        level: "High",
        headline: "Semana de consolidación: nadie rompe el equilibrio, todos queman caja para mantener posición.",
        rows: [
          { name: "OpenAI", trend: "flat", note: "Run rate hacia $20B; presión de costes de inferencia" },
          { name: "Anthropic", trend: "up", note: "Crecimiento enterprise sostenido, sin ruido" },
          { name: "Google DeepMind", trend: "flat", note: "Estable; ventaja de balance sheet infinita" },
          { name: "xAI", trend: "flat", note: "Digiere Colossus 2; siguiente release en cocina" },
          { name: "Meta", trend: "down", note: "Reorganización interna del equipo de superinteligencia" },
        ],
        signal: "En las semanas tranquilas se decide quién aguanta el invierno de márgenes.",
        risk: "La paciencia de los inversores no es infinita y los costes de inferencia tampoco bajan solos.",
      },
      {
        level: "Extreme",
        headline: "La era Mythos: Anthropic estrena clase sobre Opus, OpenAI responde en 30 días con Sol. Moonshot se sienta a la mesa.",
        rows: [
          { name: "Anthropic", trend: "up-strong", note: "Fable 5 SOTA en casi todo; primer modelo Mythos-class público" },
          { name: "OpenAI", trend: "up-strong", note: "GPT-5.6 Sol reclama coding con la mitad de tokens" },
          { name: "Moonshot", trend: "up-strong", note: "Kimi K3 cuarto del frontier, con pesos abiertos" },
          { name: "Google DeepMind", trend: "flat", note: "Digiere Gemini 3; siguiente movimiento en cocina" },
          { name: "Meta", trend: "down", note: "Muse Spark compite en contexto, no en frontier" },
        ],
        signal: "Dos releases frontier en 30 días y un tercero abierto: la ventaja ya se mide en semanas.",
        risk: "Nadie amortiza un modelo antes de que el siguiente lo devalúe. La cadencia es el nuevo riesgo financiero.",
      },
      {
        level: "High",
        headline: "Kimi K3 redefine 'abierto': el cuarto mejor modelo del mundo, gratis de pesos.",
        rows: [
          { name: "Moonshot", trend: "up-strong", note: "2,8T MoE abierto; solo Fable 5 y Sol por delante" },
          { name: "DeepSeek", trend: "up", note: "La eficiencia ya no es solo suya; la corona abierta se disputa" },
          { name: "Anthropic", trend: "flat", note: "Premium intacto de momento; presión creciente abajo" },
          { name: "OpenAI", trend: "flat", note: "Presión de precio en API; defiende con eficiencia de Sol" },
          { name: "Meta", trend: "down-strong", note: "Su tesis open source la ejecuta China. Otra vez." },
        ],
        signal: "El moat cerrado se mide ahora en meses entre release frontier y réplica abierta equivalente.",
        risk: "Tercer shock chino de precios en 18 meses: el suelo sigue sin aparecer.",
      },
      {
        level: "Extreme",
        headline: "Anthropic dispara revenue y refuerza la narrativa de confianza. El enterprise se decanta.",
        rows: [
          { name: "Anthropic", trend: "up-strong", note: "Fable 5 estándar de facto en coding enterprise" },
          { name: "OpenAI", trend: "flat", note: "Domina consumo; enterprise más disputado" },
          { name: "Google DeepMind", trend: "up", note: "Gemini gana cuota en pymes vía Workspace" },
          { name: "xAI", trend: "flat", note: "Grok crece en consumo, ausente en enterprise serio" },
          { name: "DeepSeek", trend: "up", note: "Captura el segmento sensible a precio globalmente" },
        ],
        signal: "Vender confianza resultó ser mejor negocio que vender inevitabilidad. De momento.",
        risk: "Si la safety deja de diferenciar producto, el premium de Anthropic se evapora.",
      },
    ],
  },

  {
    id: "compute-datacenter",
    title: "Compute & Datacenter Watch",
    subtitle: "Silicio, fabs, hyperscalers, energía",
    variants: [
      {
        level: "High",
        headline: "El cuello de botella ya no son los chips. Es la energía firme y los permisos de red.",
        rows: [
          { name: "Nvidia", trend: "up", note: "Blackwell Ultra a full output; Rubin sample en Q3" },
          { name: "AMD", trend: "up", note: "MI400 gana cuota en hyperscalers no-frontier" },
          { name: "TSMC", trend: "flat", note: "N2 en producción; CoWoS-L sigue siendo bottleneck" },
          { name: "Hyperscalers", trend: "up", note: "Stargate fase 1 online; capex 2026 >$420B" },
        ],
        signal: "Texas y Virginia bloquean 4 GW de permisos en Q1. Capex sin energía firmada.",
        risk: "Mercados eléctricos saturados: nuevos clusters dependen de gas y nuclear privado.",
      },
      {
        level: "High",
        headline: "Transición Blackwell → Rubin: Nvidia comprime el ciclo de producto a 12 meses.",
        rows: [
          { name: "Nvidia", trend: "up-strong", note: "Rubin sample adelantado; cola de pedidos hasta 2027" },
          { name: "AMD", trend: "up", note: "MI400 competitivo en precio/rendimiento" },
          { name: "Broadcom", trend: "up", note: "Custom silicon para 5 hyperscalers; ASIC en auge" },
          { name: "TSMC", trend: "flat", note: "Packaging avanzado limita el ramp, no el wafer" },
        ],
        signal: "El ritmo de Nvidia obliga a depreciar hardware antes de amortizarlo. Trampa de capex.",
        risk: "Quien compra al pico del ciclo se queda con silicio caro y obsolescencia acelerada.",
      },
      {
        level: "Medium",
        headline: "El embudo es el packaging: CoWoS y HBM marcan el techo real de despliegue.",
        rows: [
          { name: "TSMC", trend: "flat", note: "CoWoS-L ampliando capacidad, aún por debajo de demanda" },
          { name: "SK Hynix", trend: "up", note: "HBM3E domina; HBM4 en sampling" },
          { name: "Nvidia", trend: "up", note: "Asegura capacidad de packaging con años de antelación" },
          { name: "Broadcom", trend: "up", note: "Diseña alrededor de las restricciones de empaquetado" },
        ],
        signal: "No faltan transistores. Falta la capacidad de pegarlos juntos con suficiente ancho de banda.",
        risk: "Un cuello en HBM o CoWoS frena toda la cadena por mucho wafer que haya.",
      },
      {
        level: "Extreme",
        headline: "Guerra de capex: los hyperscalers comprometen >$420B y reasignan presupuesto interno.",
        rows: [
          { name: "Microsoft", trend: "up-strong", note: "Reasigna capex de Office a inferencia; Stargate prioritario" },
          { name: "Google", trend: "up", note: "TPU v7 propio reduce dependencia de Nvidia" },
          { name: "Amazon", trend: "up", note: "Trainium 3 escala; Anthropic ancla la demanda" },
          { name: "Meta", trend: "flat", note: "Capex enorme con retorno aún difuso" },
        ],
        signal: "El capex IA ya supera al de telecos en su pico histórico. Nadie quiere quedarse corto.",
        risk: "Si el revenue no acompaña al capex en 24 meses, el mercado castiga a todos a la vez.",
      },
      {
        level: "High",
        headline: "La energía manda: PPAs nucleares y gas privado deciden dónde se construye, no el silicio.",
        rows: [
          { name: "Energía", trend: "up-strong", note: "PPAs nucleares firmados por hyperscalers a 20 años" },
          { name: "Nvidia", trend: "flat", note: "Output listo; el límite está aguas arriba" },
          { name: "Hyperscalers", trend: "up", note: "Compran centrales enteras para garantizar firmeza" },
          { name: "Red eléctrica", trend: "down", note: "Permisos e interconexión: cuello regulatorio" },
        ],
        signal: "El nuevo mapa de datacenters lo dibuja la red eléctrica, no la fibra ni el talento.",
        risk: "Compute construido sin energía firmada es capital varado esperando un enchufe.",
      },
      {
        level: "High",
        headline: "El compute se financiariza: leases plurianuales convierten capacidad futura en activo negociable.",
        rows: [
          { name: "Reflection AI", trend: "up-strong", note: "$6.3B en Colossus 2; GB300 asegurados hasta 2029" },
          { name: "Nvidia", trend: "up", note: "Vende años de producción futura por contrato" },
          { name: "Cerebras", trend: "up", note: "Sol a 750 tok/s: la inferencia especializada gana estatus" },
          { name: "Hyperscalers", trend: "flat", note: "Compiten ahora con labs por su propia capacidad" },
        ],
        signal: "Quien no firmó compute en 2026 no entrena frontier en 2028. La firma es la carrera.",
        risk: "Contratos a tres años sobre hardware que se deprecia en 18 meses: alguien queda atrapado.",
      },
      {
        level: "Medium",
        headline: "Refrigeración líquida pasa de opción a requisito. La densidad térmica redefine el datacenter.",
        rows: [
          { name: "Nvidia", trend: "up", note: "Racks NVL72 exigen líquido directo a chip" },
          { name: "Hyperscalers", trend: "up", note: "Retrofit masivo de instalaciones existentes" },
          { name: "AMD", trend: "flat", note: "MI400 con perfil térmico competitivo" },
          { name: "Energía", trend: "flat", note: "El PUE deja de ser métrica de marketing" },
        ],
        signal: "Cada vatio en refrigeración es un vatio que no entrena. La eficiencia térmica es estrategia.",
        risk: "Instalaciones legacy sin capacidad de líquido quedan obsoletas para frontier.",
      },
    ],
  },

  {
    id: "china-stack",
    title: "China Stack Monitor",
    subtitle: "Stack chino: modelos, chips, eficiencia",
    variants: [
      {
        level: "High",
        headline: "Eficiencia algorítmica china reduce el gap a ~10 meses. Los export controls produjeron lo opuesto.",
        rows: [
          { name: "DeepSeek", trend: "up-strong", note: "V4 abierto, eficiencia ~3x sobre GPT-5" },
          { name: "Huawei", trend: "up", note: "Ascend 920 + CloudMatrix 384 ≈ NVL72 doméstico" },
          { name: "Alibaba", trend: "up", note: "Qwen 4 lidera en chino; expansión SE Asia" },
          { name: "ByteDance", trend: "up", note: "Doubao captura mercado interno; talento masivo" },
          { name: "Baidu", trend: "down", note: "Foundation models sin tracción comercial" },
        ],
        signal: "Open weights chinos comoditizan inferencia global por debajo de $1 / M tokens.",
        risk: "Si Huawei resuelve yields HBM, el moat de Nvidia en China cae en 12 meses.",
      },
      {
        level: "Extreme",
        headline: "Huawei da el salto: Ascend 920 con yields de HBM al alza es competidor real, no simbólico.",
        rows: [
          { name: "Huawei", trend: "up-strong", note: "Yields HBM +30% trimestral; CloudMatrix escala" },
          { name: "SMIC", trend: "up", note: "Proceso N+2 maduro pese a sanciones" },
          { name: "DeepSeek", trend: "up", note: "Optimiza para hardware doméstico, no para Nvidia" },
          { name: "Alibaba", trend: "flat", note: "Cloud apuesta por silicio nacional" },
        ],
        signal: "La soberanía de cómputo china dejó de ser aspiración. Es hoja de ruta con fechas.",
        risk: "Un Ascend competitivo erosiona el moat de Nvidia justo en su mayor mercado potencial.",
      },
      {
        level: "High",
        headline: "Alibaba Qwen domina el mundo de habla china y se expande a Sudeste Asiático.",
        rows: [
          { name: "Alibaba", trend: "up-strong", note: "Qwen 4 líder en chino; tracción en SE Asia" },
          { name: "DeepSeek", trend: "up", note: "Referencia en eficiencia y open weights" },
          { name: "Tencent", trend: "flat", note: "Hunyuan video competitivo con Sora 1" },
          { name: "Baidu", trend: "down", note: "Pierde la batalla de foundation models" },
        ],
        signal: "China no necesita ganar en inglés. Le basta con dominar su mercado y su esfera de influencia.",
        risk: "Un estándar regional chino fragmenta el mercado global de modelos en dos bloques.",
      },
      {
        level: "High",
        headline: "Los export controls de 2025 cumplen un año: forzaron eficiencia, no rendición.",
        rows: [
          { name: "DeepSeek", trend: "up", note: "Paper de eficiencia: 3x en coste sobre frontier occidental" },
          { name: "Huawei", trend: "up", note: "Cadena de suministro doméstica cada vez más completa" },
          { name: "SMIC", trend: "flat", note: "Capacidad limitada pero suficiente para demanda interna" },
          { name: "Política", trend: "up", note: "Subsidios estatales masivos a silicio nacional" },
        ],
        signal: "Bloquear el acceso a chips premium aceleró la innovación que pretendía frenar. Backfire de manual.",
        risk: "China optimizó tanto que ahora exporta eficiencia barata al resto del mundo.",
      },
      {
        level: "Extreme",
        headline: "Kimi K3: el tercer shockwave. La narrativa 'chino = barato' muere; ahora es premium y abierto.",
        rows: [
          { name: "Moonshot", trend: "up-strong", note: "2,8T MoE, cuarto del frontier; pesos prometidos el 27 jul" },
          { name: "DeepSeek", trend: "up", note: "Referencia de eficiencia; K3 le disputa la corona abierta" },
          { name: "Alibaba", trend: "up", note: "Qwen mantiene el dominio de uso en su esfera" },
          { name: "Huawei", trend: "up", note: "El stack doméstico entrena frontier sin pedir permiso" },
        ],
        signal: "41% de las descargas de Hugging Face ya son chinas. La capa de distribución cambió de manos.",
        risk: "Si el estándar de facto del open source es chino, el tooling global hereda sus defaults.",
      },
      {
        level: "Medium",
        headline: "Tierras raras y packaging: China mueve la palanca de la cadena de suministro física.",
        rows: [
          { name: "Política", trend: "up", note: "Restricción de exportación de tierras raras clave" },
          { name: "Huawei", trend: "up", note: "Integra verticalmente para evitar dependencias" },
          { name: "Tencent", trend: "flat", note: "Enfoca en aplicaciones, no en foundation race" },
          { name: "ByteDance", trend: "up", note: "Doubao consolida en mercado interno" },
        ],
        signal: "La guerra de chips tiene una capa física —materiales— donde China tiene cartas que jugar.",
        risk: "Una restricción de materiales golpea el packaging occidental antes que el diseño.",
      },
    ],
  },

  {
    id: "geopolitical",
    title: "Geopolitical Pressure Map",
    subtitle: "EE.UU. · China · UE · Taiwán · Golfo · India · Japón",
    variants: [
      {
        level: "Extreme",
        headline: "Acuerdo Trump-Xi sobre AI freeze: papel mojado. G42 desplaza a la UE como tercer polo.",
        rows: [
          { name: "EE.UU.", trend: "up", note: "Stargate $500B aprobado; export controls ampliados a memoria" },
          { name: "China", trend: "up", note: "Plan 2030 reasignado a IA; subsidios SMIC + Huawei" },
          { name: "UE", trend: "down", note: "AI Act fase 2 vigente; frontier labs evitan deployment" },
          { name: "Golfo (G42, Saudi)", trend: "up-strong", note: "Capex >$80B; alianzas con OpenAI y xAI" },
          { name: "Taiwán", trend: "flat", note: "TSMC dual-fab Arizona; tensión sobre N2 doméstico" },
        ],
        signal: "El Golfo emerge como tercer hub de cómputo, financiado por petróleo, no por VC.",
        risk: "No hay Schelling point a la vista. Coordinación EE.UU.-China estructuralmente imposible.",
      },
      {
        level: "Extreme",
        headline: "El Golfo compra su asiento en la mesa: capital soberano sin la fricción regulatoria occidental.",
        rows: [
          { name: "Golfo (G42, Saudi)", trend: "up-strong", note: "Datacenter de 5 GW en Abu Dhabi; PIF entra en xAI" },
          { name: "EE.UU.", trend: "flat", note: "Permite la alianza para mantener al Golfo fuera de China" },
          { name: "China", trend: "flat", note: "Corteja al Golfo como mercado y como financiador" },
          { name: "UE", trend: "down", note: "Sin capital ni energía para competir en esta liga" },
        ],
        signal: "Quien tiene energía barata y capital paciente compra cómputo sin pedir permiso a nadie.",
        risk: "El Golfo como bisagra geopolítica: puede inclinar el equilibrio según a quién venda.",
      },
      {
        level: "High",
        headline: "La UE se queda fuera: el AI Act fase 2 ahuyenta el deployment frontier de su territorio.",
        rows: [
          { name: "UE", trend: "down-strong", note: "Labs retrasan o evitan lanzar en territorio europeo" },
          { name: "EE.UU.", trend: "up", note: "Captura el talento y la inversión que la UE repele" },
          { name: "China", trend: "flat", note: "Indiferente a la regulación europea" },
          { name: "India", trend: "up", note: "Se posiciona como alternativa regulatoria pragmática" },
        ],
        signal: "Europa eligió regular antes que construir. Ahora regula una industria que no tiene.",
        risk: "Soberanía tecnológica europea: cada trimestre de retraso la hace estructuralmente irreversible.",
      },
      {
        level: "Extreme",
        headline: "Taiwán sigue siendo el punto único de fallo del mundo. Arizona ayuda, no resuelve.",
        rows: [
          { name: "Taiwán", trend: "flat", note: "TSMC concentra >90% del wafer avanzado mundial" },
          { name: "EE.UU.", trend: "up", note: "Arizona N2 dual-fab operativa; diversificación parcial" },
          { name: "China", trend: "flat", note: "Presión militar y económica constante sobre la isla" },
          { name: "Japón", trend: "up", note: "TSMC Kumamoto + Rapidus como hedge regional" },
        ],
        signal: "Toda la pila de IA descansa sobre una isla de 36.000 km² bajo presión geopolítica diaria.",
        risk: "Una crisis en el estrecho congela la producción frontier mundial durante años.",
      },
      {
        level: "High",
        headline: "India y Japón se posicionan como tercer y cuarto eje, cada uno con su jugada.",
        rows: [
          { name: "India", trend: "up", note: "Reliance + Adani en datacenters; mercado y talento masivos" },
          { name: "Japón", trend: "up", note: "Sakana + Rakuten cierran gap; alineación EE.UU. firme" },
          { name: "EE.UU.", trend: "flat", note: "Cultiva aliados para contener a China" },
          { name: "China", trend: "flat", note: "Compite por influencia en el sur global" },
        ],
        signal: "La carrera bipolar se vuelve multipolar por los bordes: India y Japón ya no son espectadores.",
        risk: "Más actores capaces = más difícil cualquier coordinación o régimen de control.",
      },
      {
        level: "Extreme",
        headline: "Cumbre EE.UU.-China: fotos, comunicados y cero mecanismos de verificación. Teatro.",
        rows: [
          { name: "EE.UU.", trend: "flat", note: "Habla de coordinación, acelera Stargate en paralelo" },
          { name: "China", trend: "flat", note: "Firma principios, subsidia silicio doméstico en paralelo" },
          { name: "UE", trend: "down", note: "Convidada de piedra en una mesa de dos" },
          { name: "Golfo", trend: "up", note: "Aprovecha la parálisis para ganar posición" },
        ],
        signal: "Sin verificación, todo acuerdo de IA es una servilleta firmada que ambos pueden romper sin coste.",
        risk: "La diplomacia da cobertura política mientras la carrera real continúa intacta debajo.",
      },
      {
        level: "Extreme",
        headline: "El kill-switch estrenado: Comercio apaga dos modelos frontier 18 días. El acceso condicional ya es doctrina.",
        rows: [
          { name: "EE.UU.", trend: "up", note: "Demuestra que puede apagar el frontier mundial a voluntad" },
          { name: "Labs", trend: "down", note: "Soberanía cero frente a su propio gobierno; 90 min de margen" },
          { name: "UE", trend: "down", note: "Aprende que depender de modelos americanos es riesgo político" },
          { name: "India · Golfo", trend: "up", note: "Aceleran modelos y compute propios tras el precedente" },
        ],
        signal: "El precedente vale más que el apagón: todo acceso frontier lleva ahora cláusula tácita de revocación.",
        risk: "Cada gobierno del mundo acaba de recibir la misma idea gratis.",
      },
      {
        level: "High",
        headline: "EE.UU. endurece controles a memoria HBM: el frente de sanciones sube un peldaño.",
        rows: [
          { name: "EE.UU.", trend: "up", note: "Export controls ahora alcanzan HBM avanzada" },
          { name: "China", trend: "up", note: "Acelera HBM doméstica como respuesta directa" },
          { name: "Corea (SK/Samsung)", trend: "flat", note: "Atrapadas entre cliente chino y presión de EE.UU." },
          { name: "Taiwán", trend: "flat", note: "Beneficiaria indirecta del bloqueo a China" },
        ],
        signal: "La guerra de chips se libra ahora en la memoria, no solo en el cómputo.",
        risk: "Cada vuelta de tuerca acelera la autosuficiencia china que pretende impedir.",
      },
    ],
  },

  {
    id: "tesla-rwai",
    title: "Tesla / Real-World AI",
    subtitle: "Embodied AI · FSD · Optimus · Robotics",
    variants: [
      {
        level: "Medium",
        headline: "Optimus V3 entra en Fremont: 500 unidades, tareas reales. Demo → deployment, aún no moat.",
        rows: [
          { name: "Tesla FSD", trend: "up", note: "V14: 1 intervención cada 10K millas en autopista" },
          { name: "Optimus V3", trend: "up", note: "Grok integrado; BoM <$25K; primera producción interna" },
          { name: "Figure", trend: "up", note: "Figure 03 levanta $5B; pilots con BMW y Walmart" },
          { name: "xAI ↔ Tesla", trend: "up", note: "Grok-Vision compartido FSD/Optimus; sinergia data" },
        ],
        signal: "Embodied AI pasó de demo a deployment en 2026. Ningún actor tiene aún defensibilidad.",
        risk: "Si FSD no se generaliza fuera de EE.UU. en 2026, la narrativa de Tesla colapsa.",
      },
      {
        level: "High",
        headline: "Optimus acelera: Tesla apunta a 5.000 unidades internas como prueba de escalado.",
        rows: [
          { name: "Optimus V3", trend: "up-strong", note: "Objetivo 5.000 unidades internas a fin de año" },
          { name: "Tesla", trend: "up", note: "Líneas de producción como primer cliente cautivo" },
          { name: "Figure", trend: "flat", note: "Pilots externos; menos integración vertical" },
          { name: "Apptronik", trend: "flat", note: "Expansión con Mercedes; sin foundation propio" },
        ],
        signal: "Tesla usa su propia fábrica como dataset y como cliente. Bucle cerrado de datos físicos.",
        risk: "Producir 5.000 robots es ingeniería. Que hagan algo económicamente útil es otra historia.",
      },
      {
        level: "Medium",
        headline: "FSD V14 mejora métricas de intervención. La autonomía real se mide en millas, no en demos.",
        rows: [
          { name: "Tesla FSD", trend: "up-strong", note: "1 intervención / 10K millas en autopista; ciudad peor" },
          { name: "Waymo", trend: "up", note: "Sin conductor real en 4 ciudades; modelo distinto" },
          { name: "xAI ↔ Tesla", trend: "up", note: "Grok-Vision mejora percepción en cola larga" },
          { name: "Regulación", trend: "flat", note: "Aprobaciones lentas fuera de EE.UU." },
        ],
        signal: "La diferencia entre 10K y 100K millas por intervención es la diferencia entre demo y producto.",
        risk: "La cola larga de casos raros es donde la autonomía se gana o se estrella, literalmente.",
      },
      {
        level: "Medium",
        headline: "La competencia en humanoides se calienta: Figure y Apptronik levantan capital y pilots.",
        rows: [
          { name: "Figure", trend: "up-strong", note: "Figure 03 con $5B; pilots BMW y Walmart en expansión" },
          { name: "Optimus", trend: "up", note: "Ventaja de integración vertical y datos propios" },
          { name: "Apptronik", trend: "up", note: "Acuerdo con Mercedes; foco en logística" },
          { name: "Unitree", trend: "flat", note: "China presiona en precio en gama baja" },
        ],
        signal: "El humanoide pasó de proyecto de vanidad a categoría con capital institucional serio.",
        risk: "Mucho capital persiguiendo un caso de uso económico que todavía nadie ha demostrado a escala.",
      },
      {
        level: "Low",
        headline: "Semana de consolidación en real-world AI: avances incrementales, sin saltos de narrativa.",
        rows: [
          { name: "Tesla FSD", trend: "flat", note: "Refinamiento de V14; sin nuevo hito público" },
          { name: "Optimus", trend: "flat", note: "Iteración de hardware; producción interna gradual" },
          { name: "Figure", trend: "flat", note: "Ejecuta pilots; sin anuncios" },
          { name: "xAI ↔ Tesla", trend: "up", note: "Integración de datos continúa silenciosamente" },
        ],
        signal: "El progreso en lo físico es lento y poco fotogénico. Por eso se subestima sistemáticamente.",
        risk: "El mercado paga por demos espectaculares; el valor real se acumula sin titulares.",
      },
    ],
  },

  {
    id: "agentic-radar",
    title: "Agentic Automation Radar",
    subtitle: "Agentes de código, browser y workflow",
    variants: [
      {
        level: "High",
        headline: "Claude Code + Codex devoran trabajo de mid-level engineers. Hiring junior cae 35% YoY.",
        rows: [
          { name: "Claude Code", trend: "up-strong", note: "Adopción enterprise dispara; SDK + Skills + plugins" },
          { name: "Codex (OpenAI)", trend: "up", note: "Operator + Codex unificados; APIs profundas" },
          { name: "MCP", trend: "up", note: "Estándar de facto; Anthropic + OpenAI + Google compatibles" },
          { name: "Devin / Cursor", trend: "up", note: "Workflows autónomos en uso real, no demo" },
        ],
        signal: "Output de mid-level eng multiplica x4. El mercado laboral cognitivo no se ajusta tan rápido.",
        risk: "Los agentes capturan margen del SaaS vertical: amenaza directa a productividad-as-a-service.",
      },
      {
        level: "High",
        headline: "MCP se consolida como el TCP/IP de los agentes: interoperabilidad entre los tres grandes.",
        rows: [
          { name: "MCP", trend: "up-strong", note: "OpenAI y Google adoptan; estándar cross-lab real" },
          { name: "Claude Code", trend: "up", note: "Ecosistema de plugins crece sobre el protocolo" },
          { name: "Browser agents", trend: "up", note: "Operator y Computer Use en producción regulada" },
          { name: "Enterprise", trend: "up", note: "Integraciones nativas con stacks internos" },
        ],
        signal: "Cuando los rivales adoptan tu protocolo, ganaste la capa que importa: la de integración.",
        risk: "Un estándar compartido también comoditiza: nadie posee el lock-in que esperaba.",
      },
      {
        level: "Extreme",
        headline: "El mercado laboral acusa el golpe: hiring junior de software se desploma interanual.",
        rows: [
          { name: "Mercado laboral", trend: "down-strong", note: "Hiring junior -35% YoY en EE.UU." },
          { name: "Claude Code", trend: "up", note: "Un senior con agentes rinde por un equipo" },
          { name: "Codex", trend: "up", note: "Tareas de entrada automatizadas casi por completo" },
          { name: "Educación", trend: "down", note: "El bootcamp clásico pierde su promesa de empleo" },
        ],
        signal: "La escalera profesional pierde sus primeros peldaños. ¿De dónde sale el senior de 2032?",
        risk: "Sin entrada junior, la pipeline de talento experto se rompe a medio plazo.",
      },
      {
        level: "High",
        headline: "Browser agents salen del laboratorio: Operator y Computer Use en flujos regulados reales.",
        rows: [
          { name: "Browser agents", trend: "up-strong", note: "Tareas multi-app en producción con humano en el loop" },
          { name: "Codex (OpenAI)", trend: "up", note: "Operator amplía límites de autonomía" },
          { name: "Claude Code", trend: "up", note: "Computer Use en entornos enterprise controlados" },
          { name: "Compliance", trend: "flat", note: "Marcos de auditoría de acciones de agentes incipientes" },
        ],
        signal: "El agente que actúa en tu navegador es más útil y más peligroso que el que solo escribe texto.",
        risk: "Acción autónoma sin trazabilidad: el hueco de responsabilidad se ensancha con cada deploy.",
      },
      {
        level: "High",
        headline: "Los agentes empiezan a comerse el SaaS vertical: la lógica de negocio se mueve al modelo.",
        rows: [
          { name: "Agentes", trend: "up-strong", note: "Reemplazan capas de software vertical especializado" },
          { name: "SaaS vertical", trend: "down", note: "Su foso —workflows propietarios— se vuelve replicable" },
          { name: "Claude Code", trend: "up", note: "Construir interno se vuelve más barato que comprar" },
          { name: "Enterprise", trend: "up", note: "Internaliza con agentes lo que antes licenciaba" },
        ],
        signal: "Si un agente reconstruye tu producto en una tarde, tu moat era el coste de construirlo.",
        risk: "Una generación de empresas SaaS descubre que vendía fricción, no valor.",
      },
      {
        level: "High",
        headline: "El multiagente se vuelve producto de serie: Swarm Max y modo ultra empaquetan el enjambre.",
        rows: [
          { name: "Moonshot", trend: "up-strong", note: "K3 Swarm Max: sub-agentes paralelos vía RL propio" },
          { name: "OpenAI", trend: "up", note: "Modo ultra de GPT-5.6 descompone trabajo entre subagentes" },
          { name: "Claude Code", trend: "up", note: "Fable 5: migraciones de meses comprimidas a días" },
          { name: "Enterprise", trend: "flat", note: "Gobernanza de enjambres: todavía no existe" },
        ],
        signal: "La unidad de trabajo dejó de ser el agente. Es el enjambre coordinado y facturable.",
        risk: "Cien sub-agentes cometen errores coordinados a la velocidad de cien sub-agentes.",
      },
      {
        level: "Medium",
        headline: "Adopción real vs hype: los pilots maduran a producción, pero el ROI aún se discute.",
        rows: [
          { name: "Claude Code", trend: "up", note: "De experimento a herramienta diaria en equipos punteros" },
          { name: "Devin / Replit", trend: "flat", note: "Workflows autónomos útiles en tareas acotadas" },
          { name: "Enterprise", trend: "flat", note: "ROI claro en coding; difuso en knowledge work" },
          { name: "MCP", trend: "up", note: "Reduce coste de integración entre herramientas" },
        ],
        signal: "El agente funciona donde la tarea es verificable. Donde no lo es, el hype va por delante.",
        risk: "Confundir capacidad de demo con fiabilidad en producción quema presupuestos enteros.",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Vectores secundarios
// ---------------------------------------------------------------------------

const VECTORS_SECONDARY = [
  {
    id: "model-economics",
    title: "Model Economics",
    subtitle: "Pricing · márgenes · open weights",
    variants: [
      {
        level: "Medium",
        headline: "El tablero de precios de julio: del premium Mythos al ancla abierta china.",
        rows: [
          { name: "Fable 5", trend: "flat", note: "$10 / $50 — premium Mythos-class asumido sin fuga visible" },
          { name: "GPT-5.6 Terra", trend: "down", note: "Rendimiento GPT-5.6-tier a precio de gama media" },
          { name: "Kimi K3 (open)", trend: "down-strong", note: "$3 / $15 con pesos abiertos: nueva ancla de precio" },
          { name: "DeepSeek V4 (open)", trend: "down", note: "$0.14 / $0.28 hosted; el suelo sigue siendo suyo" },
        ],
        signal: "El precio del frontier ya no lo fija el líder: lo condiciona el cuarto clasificado abierto.",
        risk: "Premium sostenible solo donde 'casi tan bueno' no baste. Ese territorio se encoge cada release.",
      },
      {
        level: "High",
        headline: "DeepSeek arrastra el precio al suelo: la inferencia open hostea por debajo de $0.30.",
        rows: [
          { name: "DeepSeek V4", trend: "down-strong", note: "$0.14 / $0.28 — referencia de precio global" },
          { name: "GPT-5.6", trend: "down", note: "Recorta API para no perder developers" },
          { name: "Gemini 3", trend: "down", note: "Subsidio agresivo vía Google Cloud" },
          { name: "Fable 5", trend: "flat", note: "No compite en precio; vende fiabilidad" },
        ],
        signal: "Cuando el suelo lo fija un actor sin presión de márgenes, todos los demás sangran.",
        risk: "Una guerra de precios que ninguno gana y que solo el de bolsillo más hondo sobrevive.",
      },
      {
        level: "Medium",
        headline: "Distillation cambia la ecuación: 90% de la capacidad a 1/10 del coste para enterprise.",
        rows: [
          { name: "Distillation", trend: "up-strong", note: "Modelos enterprise destilados, baratos y específicos" },
          { name: "Open weights", trend: "up", note: "Base para destilar sin pagar al lab frontier" },
          { name: "Frontier API", trend: "down", note: "Se reserva para tareas que de verdad lo exigen" },
          { name: "Fable 5", trend: "flat", note: "Premium en lo que la destilación no alcanza" },
        ],
        signal: "La mayoría de tareas no necesitan frontier. Necesitan suficientemente bueno y barato.",
        risk: "Si el 90% del trabajo se destila, el revenue frontier se concentra en un nicho pequeño.",
      },
      {
        level: "High",
        headline: "Compresión de márgenes: el coste por token cae más rápido que el precio que el mercado tolera.",
        rows: [
          { name: "Inferencia", trend: "down", note: "Coste por token en caída libre trimestre a trimestre" },
          { name: "GPT-5.6", trend: "down", note: "Presión por igualar el precio de los abiertos" },
          { name: "Anthropic", trend: "flat", note: "Único con margen sano vía premium enterprise" },
          { name: "Caching / batch", trend: "up", note: "Optimizaciones que rescatan parte del margen" },
        ],
        signal: "Vender inteligencia barata a escala sin quemar caja sigue siendo el problema no resuelto.",
        risk: "El que no tenga distribución propia o premium defendible no llega a 2028.",
      },
      {
        level: "High",
        headline: "La paradoja de julio: el mejor modelo cuesta $10/$50; el cuarto mejor, $3/$15 con pesos gratis.",
        rows: [
          { name: "Fable 5", trend: "flat", note: "$10 / $50: el premium Mythos se paga, de momento" },
          { name: "GPT-5.6 Sol", trend: "up", note: "Un tercio más barato que Fable en tareas equivalentes" },
          { name: "Kimi K3", trend: "down-strong", note: "$3 / $15 y pesos abiertos: reescribe el rate card global" },
          { name: "Distillation", trend: "up", note: "K3 bajo MIT modificada: base legal para destilar barato" },
        ],
        signal: "La distancia entre el mejor y el cuarto se paga a 3x el precio. Cada release la estrecha.",
        risk: "El día que 'casi Fable' baste para tu caso de uso, el premium se evapora sin previo aviso.",
      },
      {
        level: "Medium",
        headline: "Economía de tokens: caching, batch y contextos largos redefinen el coste real de uso.",
        rows: [
          { name: "Prompt caching", trend: "up", note: "Reduce coste efectivo hasta 10x en cargas repetidas" },
          { name: "Contexto largo", trend: "up", note: "1M+ tokens cambia qué workflows son viables" },
          { name: "Batch API", trend: "up", note: "Tareas no urgentes a fracción del precio" },
          { name: "DeepSeek", trend: "flat", note: "Presiona el precio nominal; el efectivo se optimiza" },
        ],
        signal: "El precio de lista miente: el coste real depende de cómo estructuras el uso, no del rate card.",
        risk: "Optimizar coste sin optimizar valor produce eficiencia hacia la irrelevancia.",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Resolver: vista del dia
// ---------------------------------------------------------------------------

function resolveVector(vector, idx, offset, dateLabel) {
  const pool = vector.variants;
  const v = pool[((idx + offset) % pool.length + pool.length) % pool.length];
  return {
    id: vector.id,
    title: vector.title,
    subtitle: vector.subtitle,
    date: dateLabel,
    ...v,
  };
}

export function getIntelForDate(date = new Date()) {
  const idx = dayNumber(date);
  const dateLabel = formatDate(date);
  const signal = SIGNAL_POOL[((idx % SIGNAL_POOL.length) + SIGNAL_POOL.length) % SIGNAL_POOL.length];
  const ticker = TICKER_POOL[((idx % TICKER_POOL.length) + TICKER_POOL.length) % TICKER_POOL.length];

  return {
    date: dateLabel,
    cycle: `Q${quarter(date)} ${date.getFullYear()} · día ${dayOfYear(date)}`,
    signal: {
      id: "moloch-signal",
      title: "Moloch Signal",
      quote: signal.quote,
      context: signal.context,
    },
    ticker,
    primary: VECTORS_PRIMARY.map((vector, i) => resolveVector(vector, idx, i * 2 + 1, dateLabel)),
    secondary: VECTORS_SECONDARY.map((vector, i) => resolveVector(vector, idx, i * 3 + 2, dateLabel)),
  };
}
