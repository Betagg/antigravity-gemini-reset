import type { Language } from "./i18n";

const en = {
  title: "Gemini subscription prices",
  intro: "The same plan, compared across App Store regions. Choose a currency to find the lowest listed price.",
  currency: "Display currency", cheapest: "Lowest listed price", monthly: "/ month", month: "Monthly", rank: "Rank", region: "Country / region", original: "Local price", converted: "Converted price", difference: "vs. US price", baseline: "US reference", less: "less", more: "more", lowest: "Lowest", regions: "regions", order: "Lowest to highest", priceDate: "Prices checked", rateDate: "Exchange rates dated", snapshot: "Price snapshot", note: "Converted estimates use one dated exchange-rate snapshot. Personal payment fees and additional checkout taxes are not included. Final prices are confirmed at checkout.",
  sources: "Sources", priceSource: "Prices: App Store Price", ratesSource: "Rates By Exchange Rate API", details: "Before choosing a region", eligibility: "A listed price does not confirm that you can buy in that region. Apple Account region, an accepted payment method and Google account eligibility still apply. Existing subscriptions or account balance may affect a region change.", apple: "Apple region requirements", google: "Google AI Pro membership", scope: "Google Gemini · iOS / iPadOS in-app subscription", alt: "Gemini subscription price comparison by country and currency, from Antigravity Reset.",
};
type Copy = { [K in keyof typeof en]: string };
export const pricingCopy: Record<Language, Copy> = {
  en,
  ar: {
    title: "مقارنة أسعار اشتراك Gemini",
    intro: "قارن سعر الخطة نفسها بين مناطق App Store واختر العملة لمعرفة أقل سعر مدرج.",
    currency: "عملة العرض", cheapest: "أقل سعر مدرج", monthly: "شهريًا", month: "شهري", rank: "الترتيب",
    region: "البلد أو المنطقة", original: "السعر المحلي", converted: "السعر بعد التحويل",
    difference: "مقارنةً بالسعر الأمريكي", baseline: "السعر المرجعي في الولايات المتحدة",
    less: "أقل", more: "أعلى", lowest: "الأقل", regions: "منطقة", order: "من الأقل إلى الأعلى",
    priceDate: "تاريخ التحقّق من الأسعار", rateDate: "تاريخ أسعار الصرف", snapshot: "الأسعار المسجّلة",
    note: "تستند التحويلات التقريبية إلى أسعار الصرف في التاريخ المذكور. لا تشمل رسوم الدفع أو ضرائب الشراء الإضافية. يُعرض السعر النهائي عند الدفع.",
    sources: "المصادر", priceSource: "الأسعار: App Store Price", ratesSource: "أسعار الصرف: Exchange Rate API",
    details: "قبل اختيار منطقة",
    eligibility: "ظهور السعر في القائمة لا يضمن إمكانية الشراء. يجب استيفاء شروط منطقة حساب Apple وطريقة الدفع وأهلية حساب Google. قد تؤثر الاشتراكات الحالية أو رصيد الحساب في إمكانية تغيير المنطقة.",
    apple: "متطلبات تغيير منطقة حساب Apple", google: "اشتراك Google AI Pro",
    scope: "Google Gemini · اشتراك داخل التطبيق على iOS وiPadOS",
    alt: "مقارنة أسعار اشتراك Gemini بحسب البلد والعملة من Antigravity Reset.",
  },
  "zh-CN": {
    title: "Gemini 订阅比价", intro: "对比 Gemini 同一订阅套餐在不同 App Store 地区的价格，选择货币查看换算结果。购买前请核对账号地区、支付资格和结账时的最终价格。", currency: "显示货币", cheapest: "所列地区最低价", monthly: "/ 月", month: "月付", rank: "排名", region: "国家 / 地区", original: "当地标价", converted: "折合价格", difference: "相比美国", baseline: "美国基准", less: "便宜", more: "贵", lowest: "最低", regions: "个地区", order: "价格从低到高", priceDate: "价格核对", rateDate: "汇率日期", snapshot: "价格快照", note: "换算采用同一日期的参考汇率，未计入个人支付手续费及结账时可能增加的税费，最终以结账页为准。", sources: "数据来源", priceSource: "价格：App Store Price", ratesSource: "汇率：Exchange Rate API", details: "选择地区前，先确认这些", eligibility: "列出价格不代表你的账号一定能在当地购买。请确认 Apple 账号地区、可用支付方式及 Google 账号资格；已有订阅和账户余额也可能影响换区。", apple: "Apple 地区要求", google: "Google AI Pro 订阅说明", scope: "Google Gemini · iOS / iPadOS 应用内订阅", alt: "Gemini 订阅比价：按国家地区和货币对比价格，来自 Antigravity Reset。",
  },
  "zh-TW": {
    title: "Gemini 訂閱比價", intro: "同一方案，比較不同 App Store 地區的價格。選擇貨幣，看看哪裡訂閱更便宜。", currency: "顯示貨幣", cheapest: "所列地區最低價", monthly: "/ 月", month: "月繳", rank: "排名", region: "國家 / 地區", original: "當地標價", converted: "換算價格", difference: "相比美國", baseline: "美國基準", less: "便宜", more: "貴", lowest: "最低", regions: "個地區", order: "價格由低到高", priceDate: "價格核對", rateDate: "匯率日期", snapshot: "價格快照", note: "換算採用同一日期的參考匯率，未計入個人付款手續費及結帳時可能增加的稅費，最終以結帳頁面為準。", sources: "資料來源", priceSource: "價格：App Store Price", ratesSource: "匯率：Exchange Rate API", details: "選擇地區前，先確認這些", eligibility: "列出價格不代表你的帳號一定能在當地購買。請確認 Apple 帳號地區、可用付款方式及 Google 帳號資格；既有訂閱和帳戶餘額也可能影響更改地區。", apple: "Apple 地區要求", google: "Google AI Pro 訂閱說明", scope: "Google Gemini · iOS / iPadOS App 內訂閱", alt: "Gemini 訂閱比價：依國家地區和貨幣比較價格，來自 Antigravity Reset。",
  },
  es: {
    title: "Precios de suscripción a Gemini", intro: "El mismo plan en distintas regiones del App Store. Elige una moneda y compara los precios publicados.", currency: "Moneda", cheapest: "Menor precio publicado", monthly: "/ mes", month: "Mensual", rank: "Puesto", region: "País / región", original: "Precio local", converted: "Precio convertido", difference: "Frente a EE. UU.", baseline: "Referencia: EE. UU.", less: "menos", more: "más", lowest: "Menor precio", regions: "regiones", order: "De menor a mayor", priceDate: "Precios revisados", rateDate: "Fecha de cambio", snapshot: "Precios registrados", note: "Las estimaciones usan tipos de cambio de la misma fecha. No incluyen comisiones personales ni impuestos adicionales al pagar. El precio final se confirma en el pago.", sources: "Fuentes", priceSource: "Precios: App Store Price", ratesSource: "Cambio: Exchange Rate API", details: "Antes de elegir una región", eligibility: "Un precio publicado no confirma que puedas comprar en esa región. Comprueba la región de tu cuenta Apple, el método de pago y los requisitos de Google. Las suscripciones y el saldo pueden afectar un cambio de región.", apple: "Requisitos de región de Apple", google: "Suscripción Google AI Pro", scope: "Google Gemini · Suscripción en iOS / iPadOS", alt: "Comparación de precios de Gemini por país y moneda de Antigravity Reset.",
  },
  ja: {
    title: "Gemini サブスクリプション比較", intro: "同じプランの App Store 地域別価格を比較。通貨を選んで、掲載価格を確認できます。", currency: "表示通貨", cheapest: "掲載地域の最安値", monthly: "/ 月", month: "月払い", rank: "順位", region: "国・地域", original: "現地価格", converted: "換算価格", difference: "米国との比較", baseline: "米国基準", less: "安い", more: "高い", lowest: "最安値", regions: "地域", order: "価格の安い順", priceDate: "価格確認日", rateDate: "為替基準日", snapshot: "価格スナップショット", note: "換算には同じ日付の参考為替レートを使用します。個別の決済手数料や決済時に追加される税金は含みません。最終価格は決済画面でご確認ください。", sources: "データソース", priceSource: "価格：App Store Price", ratesSource: "為替：Exchange Rate API", details: "地域を選ぶ前に", eligibility: "掲載価格は、その地域で購入できることを保証しません。Apple アカウントの地域、決済方法、Google の利用条件をご確認ください。既存の契約や残高も地域変更に影響します。", apple: "Apple の地域変更条件", google: "Google AI Pro の登録条件", scope: "Google Gemini · iOS / iPadOS アプリ内定期購入", alt: "Antigravity Reset による Gemini の国・地域別、通貨別サブスクリプション価格比較。",
  },
  ko: {
    title: "Gemini 구독 가격 비교", intro: "같은 요금제의 App Store 지역별 가격을 비교하세요. 표시 통화를 선택하면 가장 저렴한 지역을 확인할 수 있어요.", currency: "표시 통화", cheapest: "등록 지역 최저가", monthly: "/ 월", month: "월간", rank: "순위", region: "국가 / 지역", original: "현지 가격", converted: "환산 가격", difference: "미국 대비", baseline: "미국 기준", less: "저렴", more: "비쌈", lowest: "최저가", regions: "개 지역", order: "낮은 가격순", priceDate: "가격 확인일", rateDate: "환율 기준일", snapshot: "가격 스냅샷", note: "같은 날짜의 참고 환율을 사용하며 개인 결제 수수료와 결제 시 추가되는 세금은 포함하지 않습니다. 최종 가격은 결제 화면에서 확인하세요.", sources: "데이터 출처", priceSource: "가격: App Store Price", ratesSource: "환율: Exchange Rate API", details: "지역 선택 전 확인 사항", eligibility: "표시된 가격이 해당 지역의 구매 자격을 보장하지는 않습니다. Apple 계정 지역, 결제 수단, Google 계정 자격을 확인하세요. 기존 구독과 잔액도 지역 변경에 영향을 줄 수 있습니다.", apple: "Apple 지역 변경 요건", google: "Google AI Pro 가입 안내", scope: "Google Gemini · iOS / iPadOS 앱 내 구독", alt: "Antigravity Reset의 국가 및 통화별 Gemini 구독 가격 비교.",
  },
};
