export type Locale = "en" | "zh-Hant";
export function normalizeLocale(value: unknown): Locale { return value === "zh-Hant" ? "zh-Hant" : "en"; }
export const en = {
  dashboard: "Dashboard", practice: "Mock Interview", feedback: "Feedback History", settings: "Settings",
  app: "App", subtitle: "Residency interview studio", sidebarNote: "Make every answer more specific, confident, and true to you.", profileEyebrow: "YOUR PROFILE", profileIntro: "Keep your interview preferences and applicant details in one place.", upgrade: "Upgrade to Pro",
  upgradeBody: "Unlock more questions, curveball scenarios, and personalized guidance from your CV and story bank.",
  upgradeButton: "Upgrade Plan", paidUnavailable: "Paid plans are not available yet.",
  accountSettings: "Account settings", displayName: "Display name", language: "Interface and feedback language",
  languageRule: "Coaching follows your chosen language. Interview questions, suggested sentences, and story text stay in English.",
  specialty: "Target specialty (English, optional)", specialtyHelp: "Used for specialty-specific questions in new sessions. Existing sessions do not change.",
  saved: "Settings saved.", saving: "Saving…", saveSettings: "Save settings",
  storyTitle: "Story title", experience: "Your experience",
  storyHelp: "Write in English. Describe the situation, your actions, what happened, and what you learned.",
  storySaved: "Story saved.", saveStory: "Save story",
} as const;
export type MessageKey = keyof typeof en;
export const zhHant: Record<MessageKey, string> = {
  dashboard: "總覽", practice: "模擬面試", feedback: "回饋紀錄", settings: "設定",
  app: "應用程式", subtitle: "住院醫師面試工作室", sidebarNote: "讓每個回答更具體、更有自信，也更貼近真實的您。", profileEyebrow: "個人資料", profileIntro: "在此管理面試偏好與申請者資料。", upgrade: "升級至 Pro",
  upgradeBody: "解鎖更多題目、臨場情境，以及根據履歷與故事庫提供的個人化指導。",
  upgradeButton: "升級方案", paidUnavailable: "付費方案尚未開放。",
  accountSettings: "帳號設定", displayName: "顯示名稱", language: "介面與回饋語言",
  languageRule: "教練指導使用您選擇的語言。面試題目、建議句子及故事內容一律使用英文。",
  specialty: "申請專科（英文，選填）", specialtyHelp: "用於新面試的專科題目，不會變更既有面試。",
  saved: "設定已儲存。", saving: "儲存中…", saveSettings: "儲存設定",
  storyTitle: "故事標題", experience: "您的經歷",
  storyHelp: "請使用英文，描述情境、您的行動、結果以及學到的事。",
  storySaved: "故事已儲存。", saveStory: "儲存故事",
};
export function messages(locale: unknown): Record<MessageKey, string> { return normalizeLocale(locale) === "zh-Hant" ? zhHant : en; }
