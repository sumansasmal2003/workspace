export type AppModule =
  | "hub"
  | "docs"
  | "sheets"
  | "slides"
  | "forms"
  | "calendar"
  | "tasks"
  | "contacts"
  | "classroom"
  | "news"
  | "whiteboard"
  | "meet"
  | "mail"
  | "chat"
  | "keep";

export interface FolderRecord {
  _id: string;
  ownerId?: string;
  name: string;
  parentId: string | null;
  color: string;
  starred: boolean;
  trashedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocComment {
  id: string;
  author: string;
  quote: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface DocRevision {
  id: string;
  label: string;
  content: string;
  contentJson?: Record<string, unknown>;
  wordCount: number;
  savedAt: string;
}

export interface PageSetup {
  size: "A4" | "Letter";
  margins: "normal" | "narrow" | "wide";
}

export interface DocRecord {
  _id: string;
  title: string;
  content: string;
  contentJson?: Record<string, unknown>;
  wordCount: number;
  starred: boolean;
  pageSetup?: PageSetup;
  comments?: DocComment[];
  revisions?: DocRevision[];
  updatedAt: string;
  createdAt: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  accessRole?: "owner" | ShareRole;
  folderId?: string | null;
  trashedAt?: string | null;
}

export type NumberFormat =
  | "auto"
  | "plain"
  | "number"
  | "currency_inr"
  | "currency_usd"
  | "accounting"
  | "percent"
  | "scientific"
  | "date";

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  bgColor?: string;
  align?: "left" | "center" | "right";
  vAlign?: "top" | "middle" | "bottom";
  fontSize?: number;
  fontFamily?: string;
  wrap?: boolean;
  wrapMode?: "overflow" | "wrap" | "clip";
  rotation?: number; // 0, 45, -45, 90, -90
  format?: NumberFormat;
  decimals?: number;
  link?: string;
  borderTop?: string;
  borderBottom?: string;
  borderLeft?: string;
  borderRight?: string;
}

export interface MergedRegion {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
}

export interface SheetChart {
  id: string;
  title: string;
  type: "bar" | "line" | "pie";
  range: string; // e.g. "A1:B6"
}

export interface SheetComment {
  id: string;
  cellId: string;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface SheetTab {
  id: string;
  name: string;
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
  colWidths: Record<string, number>;
  merges?: MergedRegion[];
  charts?: SheetChart[];
  filterEnabled?: boolean;
  columnFilters?: Record<number, string>;
  rowCount: number;
  colCount: number;
  freezeHeader: boolean;
  themeId?: string;
  bandedRows?: boolean;
  showGridlines?: boolean;
  highlightTotalRow?: boolean;
}

export interface SheetRecord {
  _id: string;
  title: string;
  cells: Record<string, string>;
  tabs?: SheetTab[];
  comments?: SheetComment[];
  sharing?: DocSharing;
  starred: boolean;
  updatedAt: string;
  createdAt: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  accessRole?: "owner" | ShareRole;
  folderId?: string | null;
  trashedAt?: string | null;
}

export type CalendarCategory = "Work" | "Meeting" | "Personal" | "Holiday";
export type EventRecurrence = "none" | "daily" | "weekly" | "monthly";

export interface EventRecord {
  _id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // Optional multi-day end
  time: string; // Display label e.g. "10:00 AM"
  startTime?: string; // 24h "HH:MM" e.g. "10:00"
  endTime?: string; // 24h "HH:MM" e.g. "11:00"
  allDay?: boolean;
  tag: CalendarCategory;
  recurrence?: EventRecurrence;
  location?: string;
  meetCode?: string;
  guests?: string[];
  reminderMinutes?: number;
  notes?: string;
  isBookingSlot?: boolean;
  ownerId?: string;
}

export interface TaskSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskAttachment {
  id: string;
  type: "doc" | "sheet" | "link";
  label: string;
  targetId?: string;
  url?: string;
}

export interface TaskListRecord {
  _id: string;
  name: string;
  isDefault?: boolean;
  order: number;
  createdAt?: string;
  ownerId?: string;
}

export interface TaskRecord {
  _id: string;
  listId?: string;
  title: string;
  details?: string;
  priority: "Low" | "Medium" | "High";
  completed: boolean;
  completedAt?: string;
  starred?: boolean;
  dueDate: string; // YYYY-MM-DD or ""
  dueTime?: string; // HH:MM
  deadline?: string; // YYYY-MM-DD
  recurrence?: "none" | "daily" | "weekly" | "monthly";
  subtasks?: TaskSubtask[];
  attachments?: TaskAttachment[];
  order?: number;
  createdAt?: string;
  ownerId?: string;
}

export type ShareRole = "viewer" | "commenter" | "editor";

export interface DocCollaborator {
  email: string;
  role: ShareRole;
  invitedAt: string;
}

export interface DocSharing {
  access: "restricted" | "anyone";
  defaultRole: ShareRole;
  shareToken: string;
  collaborators: DocCollaborator[];
}

export interface MeetingMessage {
  id: string;
  sender: string;
  text: string;
  sentAt: string;
}

export interface MeetingRecord {
  _id: string;
  ownerId?: string;
  code: string;
  title: string;
  docId?: string;
  attachedDocTitle?: string;
  hostName: string;
  status: "live" | "scheduled" | "ended";
  scheduledDate?: string;
  scheduledTime?: string;
  messages: MeetingMessage[];
  createdAt: string;
  updatedAt?: string;
}

export type SlideLayoutKind =
  | "title"
  | "section"
  | "title_body"
  | "two_column"
  | "title_only"
  | "one_column_text"
  | "main_point"
  | "section_desc"
  | "caption"
  | "big_number"
  | "blank";

export type SlideTransitionKind =
  | "none"
  | "dissolve"
  | "fade"
  | "slide"
  | "slide_right"
  | "slide_left"
  | "flip"
  | "cube"
  | "gallery"
  | "zoom";

export type AnimationTrigger = "on_click" | "after_previous" | "with_previous";

export type ObjectAnimationKind =
  | "appear"
  | "disappear"
  | "fade_in"
  | "fade_out"
  | "fly_in_left"
  | "fly_in_right"
  | "fly_in_bottom"
  | "fly_in_top"
  | "fly_out_left"
  | "fly_out_right"
  | "fly_out_bottom"
  | "fly_out_top"
  | "zoom_in"
  | "zoom_out"
  | "spin";

export interface SlideElementStyle {
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  bgColor?: string;
  borderColor?: string;
  borderRadius?: number;
  align?: "left" | "center" | "right";
  opacity?: number;
  zIndex?: number;
}

export interface SlideElement {
  id: string;
  type: "text" | "shape" | "image";
  shapeType?: "rect" | "rounded" | "circle" | "line" | "arrow";
  x: number; // logical 960x540 coordinates
  y: number;
  width: number;
  height: number;
  content: string; // text value or image URL / data URI
  shapeKind?: "rect" | "rounded" | "circle" | "line" | "arrow";
  style: SlideElementStyle;
}

export interface SlidePage {
  id: string;
  layout: SlideLayoutKind;
  background?: string;
  transition: SlideTransitionKind;
  notes: string;
  elements: SlideElement[];
  transitionDuration?: number;
  animations?: SlideObjectAnimation[];
}

export interface SlideComment {
  id: string;
  slideId: string;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface SlideDeckRecord {
  _id: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  accessRole?: "owner" | ShareRole;
  title: string;
  themeId: string;
  slides: SlidePage[];
  comments?: SlideComment[];
  sharing?: DocSharing;
  folderId?: string | null;
  trashedAt?: string | null;
  starred: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SlideObjectAnimation {
  id: string;
  elementId: string;
  effect: ObjectAnimationKind;
  trigger: AnimationTrigger;
  duration: number;
  byParagraph?: boolean;
}

export type FormQuestionType =
  | "short_text"
  | "paragraph"
  | "multiple_choice"
  | "checkboxes"
  | "dropdown"
  | "linear_scale"
  | "date"
  | "time"
  | "title_desc"
  | "image_block"
  | "video_block"
  | "section_break";

  export interface FormThemeConfig {
  headerFont: string;
  headerSize: number;
  questionFont: string;
  questionSize: number;
  textFont: string;
  textSize: number;
  headerImage: string;
  color: string;
  backgroundColor: string;
}

export interface FormQuestion {
  id: string;
  title: string;
  description?: string;
  showDescription?: boolean;
  type: FormQuestionType;
  required: boolean;
  options: string[];
  allowOther?: boolean;
  mediaUrl?: string;
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
}

export interface FormSettings {
  acceptingResponses: boolean;
  collectEmail: boolean;
  requireLogin: boolean;
  limitOneResponse: boolean;
  confirmationMessage: string;
}

export interface FormRecord {
  _id: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  title: string;
  description: string;
  themeColor: string;
  theme?: FormThemeConfig;
  published?: boolean;
  publicToken: string;
  questions: FormQuestion[];
  settings: FormSettings;
  responseCount?: number;
  folderId?: string | null;
  trashedAt?: string | null;
  starred: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FormResponseRecord {
  _id: string;
  formId: string;
  respondentEmail?: string;
  respondentName?: string;
  answers: Record<string, string | string[]>;
  submittedAt: string;
}

export interface ClassroomAttachment {
  id: string;
  kind: "doc" | "sheet" | "slide" | "form" | "link";
  title: string;
  resourceId?: string;
  url?: string;
}

export interface ClassroomComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface ClassroomAnnouncement {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  attachments: ClassroomAttachment[];
  comments: ClassroomComment[];
  createdAt: string;
}

export interface ClassroomMember {
  userId?: string;
  name: string;
  email: string;
  role: "teacher" | "student";
  joinedAt: string;
}

export interface ClassroomRecord {
  _id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  name: string;
  section: string;
  subject: string;
  room: string;
  joinCode: string;
  themeColor: string;
  meetCode?: string;
  studentsCanPost: boolean;
  members: ClassroomMember[];
  announcements: ClassroomAnnouncement[];
  myRole?: "teacher" | "student";
  studentCount?: number;
  assignmentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type ClassworkKind = "assignment" | "quiz" | "material";

export interface ClassworkItemRecord {
  _id: string;
  classId: string;
  kind: ClassworkKind;
  title: string;
  instructions: string;
  topic: string;
  points: number; // 0 for ungraded / material
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  attachments: ClassroomAttachment[];
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type SubmissionStatus = "assigned" | "turned_in" | "graded" | "returned";

export interface ClassroomSubmissionRecord {
  _id: string;
  classId: string;
  itemId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: SubmissionStatus;
  answerText: string;
  attachments: ClassroomAttachment[];
  grade: number | null;
  feedback: string;
  privateComments: ClassroomComment[];
  turnedInAt?: string | null;
  gradedAt?: string | null;
  updatedAt: string;
}

export type NewsEditionId = "IN:en" | "IN:hi" | "IN:bn" | "US:en" | "GB:en";
export type NewsVideoType = "youtube" | "mp4" | "iframe";

export type NewsCategoryId =
  | "TOP"
  | "FOLLOWING"
  | "LOCAL"
  | "SAVED"
  | "WORLD"
  | "NATION"
  | "BUSINESS"
  | "TECHNOLOGY"
  | "ENTERTAINMENT"
  | "SPORTS"
  | "SCIENCE"
  | "HEALTH";

export interface NewsRelatedItem {
  title: string;
  link: string;
  source: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  link: string;
  resolvedUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoType?: NewsVideoType;
  source: string;
  sourceUrl: string;
  pubDate: string;
  category?: string;
  related: NewsRelatedItem[];
}

export interface SavedNewsArticle {
  id: string;
  title: string;
  link: string;
  resolvedUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoType?: NewsVideoType;
  source: string;
  sourceUrl: string;
  pubDate: string;
  savedAt: string;
}

export interface NewsPreferencesRecord {
  edition: NewsEditionId;
  localPlace: string;
  followedTopics: string[];
  savedArticles: SavedNewsArticle[];
}

export interface KeepChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface KeepNoteRecord {
  _id: string;
  ownerId: string;
  title: string;
  content: string;
  isChecklist: boolean;
  checklist: KeepChecklistItem[];
  color: string;
  pinned: boolean;
  archived: boolean;
  labels: string[];
  reminderAt?: string | null;
  imageUrl?: string;
  trashedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactRecord {
  _id: string;
  ownerId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  location: string;
  website: string;
  birthday: string; // YYYY-MM-DD
  notes: string;
  avatarColor: string;
  labels: string[];
  starred: boolean;
  trashedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ChatAttachment {
  id: string;
  kind: "doc" | "sheet" | "slide" | "form" | "link";
  title: string;
  resourceId?: string;
  url?: string;
}

export interface ChatReaction {
  emoji: string;
  userIds: string[];
}

export interface ChatMeetCard {
  code: string;
  title: string;
  access: "public" | "protected";
}

export interface ChatMessageRecord {
  _id: string;
  roomId: string;
  parentId?: string | null;
  senderId: string;
  senderName: string;
  senderEmail: string;
  text: string;
  attachments: ChatAttachment[];
  meetCard?: ChatMeetCard | null;
  reactions: ChatReaction[];
  replyCount: number;
  pinned: boolean;
  editedAt?: string | null;
  createdAt: string;
}

export interface ChatMember {
  userId?: string;
  name: string;
  email: string;
  role: "admin" | "member";
  joinedAt: string;
}

export interface ChatRoomRecord {
  _id: string;
  type: "dm" | "space";
  name: string;
  description: string;
  avatarColor: string;
  createdBy: string;
  members: ChatMember[];
  starredBy: string[];
  lastMessageText: string;
  lastMessageSender: string;
  lastMessageAt: string;
  unreadCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type WhiteboardTool =
  | "select"
  | "hand"
  | "pen"
  | "highlighter"
  | "sticky"
  | "text"
  | "rect"
  | "rounded"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "eraser";

export type WhiteboardElementType =
  | "path"
  | "sticky"
  | "text"
  | "rect"
  | "rounded"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line";

export interface WhiteboardPoint {
  x: number;
  y: number;
}

export interface WhiteboardElement {
  id: string;
  type: WhiteboardElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: WhiteboardPoint[];
  text?: string;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  fontSize?: number;
  dashed?: boolean;
  zIndex: number;
}

export interface WhiteboardRecord {
  _id: string;
  ownerId: string;
  title: string;
  background: "dots" | "grid" | "blank";
  elements: WhiteboardElement[];
  starred: boolean;
  folderId?: string | null;
  trashedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MailFolder = "inbox" | "sent" | "drafts" | "archive" | "snoozed" | "trash";

export interface MailAttachment {
  id: string;
  kind: "doc" | "sheet" | "slide" | "form" | "link";
  title: string;
  resourceId?: string;
  url?: string;
}

export interface MailRecord {
  _id: string;
  ownerEmail: string;
  threadId: string;
  folder: MailFolder;
  fromName: string;
  fromEmail: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  snippet: string;
  attachments: MailAttachment[];
  labels: string[];
  isRead: boolean;
  starred: boolean;
  snoozedUntil?: string | null;
  trashedAt?: string | null;
  deliveryStatus?: "internal" | "sent_smtp" | "draft";
  sentAt: string;
  createdAt: string;
  updatedAt: string;
}
