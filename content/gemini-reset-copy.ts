import type { Language } from "@/lib/i18n";

type ResetGuideCopy = {
  latest: string;
  details: string;
  unavailable: string;
  empty: string;
  scope: string;
  allModels: string;
  everyone: string;
  paid: string;
  unspecified: string;
  history: string;
  alerts: string;
  pacific: string;
  rules: string;
  app: [string, string];
  antigravity: [string, string];
  api: [string, string];
};

export const geminiResetCopy: Record<Language, ResetGuideCopy> = {
  ar: {
    latest: "آخر إعادة ضبط لحصة Gemini",
    details: "تفاصيل إعادة الضبط والسجل",
    unavailable: "تعذّر جلب سجل إعادة الضبط. حاول مجددًا بعد قليل.",
    empty: "لا يوجد إعلان موثّق عن إعادة ضبط Gemini حتى الآن.",
    scope: "تخصّ هذه الإعلانات حصة Gemini في Antigravity. راجع حسابك لمعرفة حصتك المتبقية ووقت تجديدها.",
    allModels: "جميع النماذج، بما فيها Gemini",
    everyone: "جميع المستخدمين",
    paid: "المستخدمون المشتركون",
    unspecified: "لم يُحدَّد المستخدمون المشمولون",
    history: "سجل إعادة ضبط Antigravity الكامل",
    alerts: "تنبيهات إعادة الضبط",
    pacific: "توقيت المحيط الهادئ",
    rules: "متى تتجدّد حصة Gemini؟",
    app: ["تتجدّد كل خمس ساعات حتى بلوغ الحدّ الأسبوعي للحسابات الشخصية.", "افتح «الإعدادات» ثم «حدود الاستخدام» في Gemini."],
    antigravity: ["تتجدّد حصة Pro المدفوعة وUltra كل خمس ساعات، مع حدود أسبوعية. تتجدّد حصة الخطط المجانية وAI Plus أسبوعيًا. قد تختلف الفترات التجريبية العادية لـ Pro.", "راجع استخدام النماذج في إعدادات Antigravity أو نفّذ ‎/usage‎ في سطر الأوامر."],
    api: ["يتجدّد حدّ الطلبات اليومية (RPD) عند منتصف الليل بتوقيت المحيط الهادئ. تبقى حدود الدقيقة مستقلة.", "تحقّق من الحدود الفعلية لمشروعك في Google AI Studio."],
  },
  en: {
    latest: "Last Gemini reset",
    details: "Reset details and history",
    unavailable: "Reset records are temporarily unavailable. Try again shortly.",
    empty: "No verified Gemini reset announcement is recorded yet.",
    scope: "These announcements cover Gemini quota in Antigravity. Check your account for your own remaining quota and refresh time.",
    allModels: "All models, including Gemini",
    everyone: "All users",
    paid: "Paid users",
    unspecified: "Audience not specified",
    history: "Full Antigravity reset history",
    alerts: "Get reset alerts",
    pacific: "Pacific Time",
    rules: "When does your Gemini quota reset?",
    app: ["Every 5 hours until the weekly cap for personal accounts.", "Open Settings → Usage Limits in Gemini."],
    antigravity: ["Paid Pro and Ultra have 5-hour refreshes and weekly caps. Free and AI Plus refresh weekly. Standard Pro trials can differ.", "Check model usage in Antigravity Settings or run /usage in the CLI."],
    api: ["Daily requests (RPD) reset at midnight Pacific Time. Per-minute limits are separate.", "Check the active limits for your project in Google AI Studio."],
  },
  "zh-CN": {
    latest: "上次 Gemini 重置",
    details: "重置详情与历史",
    unavailable: "暂时无法读取重置记录，请稍后重试。",
    empty: "目前还没有已核验的 Gemini 重置公告记录。",
    scope: "这里记录的是 Antigravity 的 Gemini 额度重置公告。你的剩余额度和刷新时间以账户内显示为准。",
    allModels: "全部模型（含 Gemini）",
    everyone: "所有用户",
    paid: "付费用户",
    unspecified: "公告未注明适用用户",
    history: "完整 Antigravity 重置历史",
    alerts: "订阅重置提醒",
    pacific: "太平洋时间",
    rules: "你的 Gemini 额度何时刷新？",
    app: ["个人账户每 5 小时刷新额度，直至达到每周上限。", "在 Gemini 打开「设置 → 使用限额」。"],
    antigravity: ["付费 Pro 和 Ultra 每 5 小时刷新，并设有每周上限。免费版和 AI Plus 按周刷新，普通 Pro 试用可能不同。", "在 Antigravity 设置中查看模型用量，或在 CLI 中运行 /usage。"],
    api: ["每日请求数（RPD）在太平洋时间午夜重置。每分钟限额独立计算。", "在 Google AI Studio 查看当前项目的有效限额。"],
  },
  "zh-TW": {
    latest: "上次 Gemini 重置",
    details: "重置詳情與紀錄",
    unavailable: "暫時無法讀取重置紀錄，請稍後再試。",
    empty: "目前還沒有已查證的 Gemini 重置公告紀錄。",
    scope: "這裡記錄 Antigravity 的 Gemini 額度重置公告。剩餘額度與更新時間以帳戶內顯示為準。",
    allModels: "所有模型（含 Gemini）",
    everyone: "所有使用者",
    paid: "付費使用者",
    unspecified: "公告未註明適用對象",
    history: "完整 Antigravity 重置紀錄",
    alerts: "訂閱重置通知",
    pacific: "太平洋時間",
    rules: "你的 Gemini 額度何時更新？",
    app: ["個人帳戶每 5 小時更新額度，直到達到每週上限。", "在 Gemini 開啟「設定 → 使用限制」。"],
    antigravity: ["付費 Pro 與 Ultra 每 5 小時更新，並設有每週上限。免費版與 AI Plus 每週更新，一般 Pro 試用可能不同。", "在 Antigravity 設定查看模型用量，或在 CLI 執行 /usage。"],
    api: ["每日請求數（RPD）在太平洋時間午夜重置。每分鐘限制另計。", "在 Google AI Studio 查看目前專案的有效限制。"],
  },
  es: {
    latest: "Último reinicio de Gemini",
    details: "Detalles e historial",
    unavailable: "El historial no está disponible por el momento. Vuelve a intentarlo en breve.",
    empty: "Aún no hay anuncios verificados de reinicio de Gemini.",
    scope: "Estos anuncios se refieren a la cuota de Gemini en Antigravity. Consulta tu cuenta para ver tu saldo y la hora de renovación.",
    allModels: "Todos los modelos, incluido Gemini",
    everyone: "Todos los usuarios",
    paid: "Usuarios de pago",
    unspecified: "Usuarios no especificados",
    history: "Historial completo de Antigravity",
    alerts: "Recibir alertas de reinicio",
    pacific: "hora del Pacífico",
    rules: "¿Cuándo se renueva tu cuota de Gemini?",
    app: ["Cada 5 horas hasta el límite semanal en cuentas personales.", "En Gemini, abre Configuración → Límites de uso."],
    antigravity: ["Pro de pago y Ultra se renuevan cada 5 horas y tienen un límite semanal. Gratis y AI Plus se renuevan cada semana. Las pruebas de Pro pueden variar.", "Consulta el uso de modelos en la configuración de Antigravity o ejecuta /usage en la CLI."],
    api: ["Las solicitudes diarias (RPD) se reinician a medianoche, hora del Pacífico. Los límites por minuto son independientes.", "Consulta los límites activos de tu proyecto en Google AI Studio."],
  },
  ja: {
    latest: "前回の Gemini リセット",
    details: "リセットの詳細と履歴",
    unavailable: "リセット履歴を読み込めません。しばらくしてからお試しください。",
    empty: "確認済みの Gemini リセット告知はまだありません。",
    scope: "この履歴は Antigravity の Gemini 利用枠の告知を記録しています。残りの利用枠と回復時刻はアカウントで確認してください。",
    allModels: "Gemini を含むすべてのモデル",
    everyone: "すべてのユーザー",
    paid: "有料ユーザー",
    unspecified: "対象ユーザーの記載なし",
    history: "Antigravity の全リセット履歴",
    alerts: "リセット通知を受け取る",
    pacific: "太平洋時間",
    rules: "Gemini の利用枠はいつ回復する？",
    app: ["個人アカウントは週間上限に達するまで 5 時間ごとに回復します。", "Gemini の「設定 → 使用量の上限」を確認してください。"],
    antigravity: ["有料 Pro と Ultra は 5 時間ごとに回復し、週間上限があります。無料版と AI Plus は週単位で回復します。通常の Pro 体験版は条件が異なる場合があります。", "Antigravity の設定でモデルの使用量を確認するか、CLI で /usage を実行してください。"],
    api: ["1 日あたりのリクエスト（RPD）は太平洋時間の午前 0 時にリセットされます。分単位の上限は別です。", "Google AI Studio でプロジェクトの有効な上限を確認してください。"],
  },
  ko: {
    latest: "최근 Gemini 초기화",
    details: "초기화 상세 및 기록",
    unavailable: "초기화 기록을 불러올 수 없습니다. 잠시 후 다시 시도하세요.",
    empty: "아직 확인된 Gemini 초기화 공지 기록이 없습니다.",
    scope: "Antigravity의 Gemini 사용량 초기화 공지를 기록합니다. 남은 사용량과 갱신 시각은 계정에서 확인하세요.",
    allModels: "Gemini를 포함한 모든 모델",
    everyone: "모든 사용자",
    paid: "유료 사용자",
    unspecified: "공지에 대상 사용자 미표기",
    history: "Antigravity 전체 초기화 기록",
    alerts: "초기화 알림 받기",
    pacific: "태평양 시간",
    rules: "Gemini 사용량은 언제 갱신되나요?",
    app: ["개인 계정은 주간 한도에 도달할 때까지 5시간마다 갱신됩니다.", "Gemini의 설정 → 사용량 한도를 확인하세요."],
    antigravity: ["유료 Pro와 Ultra는 5시간마다 갱신되며 주간 한도가 있습니다. 무료 및 AI Plus는 매주 갱신됩니다. 일반 Pro 체험판은 조건이 다를 수 있습니다.", "Antigravity 설정에서 모델 사용량을 확인하거나 CLI에서 /usage를 실행하세요."],
    api: ["일일 요청 수(RPD)는 태평양 시간 자정에 초기화됩니다. 분당 한도는 별도입니다.", "Google AI Studio에서 프로젝트의 현재 한도를 확인하세요."],
  },
};
