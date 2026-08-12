// ========================
// Types & Constants
// ========================

export type QuestionType =
  | 'text' | 'number' | 'area'
  | 'dropdown' | 'radio' | 'checkbox'
  | 'rating' | 'date' | 'file'
  | 'email' | 'phone' | 'postal_code' | 'address' | 'japanese_date'
  | 'multi_text'

export interface QuestionOption {
  id: string
  label: string
  value?: string
}

export type QuestionOperator = 
  | '==' | '!=' | '>' | '<' | '>=' | '<=' 
  | 'contains' | 'not_contains' | 'is_not_empty'

export interface QuestionCondition {
  dependsOnId: string
  operator: QuestionOperator
  expectedValue: string
}

export interface Question {
  id: string
  title: string
  hint: string          // gợi ý / hướng dẫn cho câu hỏi
  isNew: boolean        // đánh dấu câu hỏi mới
  description: string
  type: QuestionType
  required: boolean
  options: QuestionOption[]
  placeholder: string
  minValue: number
  maxValue: number
  condition: QuestionCondition[] | null
  conditionOperator?: "AND" | "OR"
  allowAttachment?: boolean
  labelSuffix?: string
  groupTitle?: string   // nhóm câu hỏi (từ question_group trong master schema)
}

export interface SurveyTab {
  id: string
  label: string        // section name e.g. "Thông tin cá nhân"
  description: string
  questions: Question[]
}

export interface SurveyMeta {
  title: string
  description: string
}

// ---- Constants ----
export const Q_TYPES: {
  type: QuestionType
  label: string
  icon: string
  hasOptions: boolean
}[] = [
  { type: 'text',      label: 'Text',  icon: '✏️',  hasOptions: false },
  { type: 'number',    label: 'Number',       icon: '🔢',  hasOptions: false },
  { type: 'area',      label: 'Text area', icon: '📝',  hasOptions: false },
  { type: 'dropdown',  label: 'Dropdown', icon: '▼',   hasOptions: true  },
  { type: 'radio',     label: 'Radio',    icon: '🔘',  hasOptions: true  },
  { type: 'checkbox',  label: 'Checkbox', icon: '☑️',  hasOptions: true  },
  { type: 'rating',    label: 'Rating', icon: '⭐',  hasOptions: false },
  { type: 'date',       label: 'Date',          icon: '📅',  hasOptions: false },
  { type: 'file',       label: 'File upload',   icon: '📁',  hasOptions: false },
  { type: 'multi_text', label: 'Multi-field text', icon: '🔠', hasOptions: true },
  { type: 'email',      label: 'Email',         icon: '📧',  hasOptions: false },
  { type: 'phone',      label: 'Phone number', icon: '📱',  hasOptions: false },
  { type: 'postal_code',label: 'Postal code',   icon: '📮',  hasOptions: false },
  { type: 'address',    label: 'Address',       icon: '🏠',  hasOptions: false },
  { type: 'japanese_date', label: 'Date (with Japanese era)', icon: '🗓️', hasOptions: false },
]

export function hasOptions(t: QuestionType) {
  return ['dropdown', 'radio', 'checkbox', 'multi_text'].includes(t)
}

export function genId() {
  return Math.random().toString(36).slice(2, 9)
}

export function makeQuestion(n: number): Question {
  return {
    id: genId(),
    title: '',
    hint: '',
    isNew: false,
    description: '',
    type: 'text',
    required: false,
    options: [],
    placeholder: '',
    minValue: 1,
    maxValue: 5,
    condition: null,
  }
}

export function makeOption(): QuestionOption {
  return { id: genId(), label: '' }
}

export function makeTab(n: number): SurveyTab {
  return {
    id: genId(),
    label: `セクション ${n}`,
    description: '',
    questions: [],
  }
}

// Default 7 tabs
export function defaultTabs(): SurveyTab[] {
  const labels = [
    '基本情報',
    '製品・サービス',
    '利用体験',
    'カスタマーサポート',
    '価格と価値',
    '他社比較',
    'ご意見・ご要望',
  ]
  return labels.map((label, i) => ({
    id: genId(),
    label,
    description: '',
    questions: [],
  }))
}
