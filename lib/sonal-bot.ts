export type SonalRole = "super_admin" | "admin" | "teacher" | "student";

export type SonalQuickAction = {
  label: string;
  targetSection: string;
};

export type SonalReply = {
  text: string;
  action?: SonalQuickAction;
  blocked?: boolean;
};

type SonalIntent = {
  id: string;
  phrases: string[];
  keywords: string[];
  answer: string;
  action?: SonalQuickAction;
};

function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const GREETING_PATTERNS = [
  /^(hi|hello|hey|hii|helo|hola|namaste|good morning|good afternoon|good evening)\b/,
  /^(who are you|what is your name|about you|what can you do|help|help me|menu)\b/,
];

const THANKS_PATTERNS = [
  /^(thanks|thank you|thx|ty|ok thanks|okay thanks|great|awesome|cool|got it|bye|goodbye)\b/,
];

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|temperature|forecast|rain|cricket|ipl|football|movie|song|lyrics|joke|meme|recipe|cook|stock|crypto|bitcoin|share market|politics|election|minister|news)\b/,
  /\b(python|javascript|react|nextjs|html|css|sql|code|coding|program|algorithm|hack|exploit|chatgpt|gemini)\b/,
  /\b(dosage|prescribe|prescription|symptom|symptoms|diagnosis|treatment|medicine|drug interaction|side effect|cure|fever|headache|diabetes|hypertension|write care plan|nursing diagnosis|exam answer|mcq answer|solve this)\b/,
  /\b(who is the prime minister|capital of|translate|write an essay|write a poem|story|girlfriend|boyfriend|love)\b/,
];

// Queries that Students are strictly blocked from asking about
const STUDENT_RESTRICTED_PATTERNS = [
  /\b(super admin|admin portal|admin dashboard|admin console|admin panel|how does admin|how admin works|what can admin|admin features)\b/,
  /\b(teacher portal|faculty portal|teacher dashboard|faculty dashboard|how does teacher|how teacher works|how faculty works|what can teacher|teacher features)\b/,
  /\b(rbac|role permission|permissions matrix|audit log|audit logs|activity log|white label|whitelabel|college branding)\b/,
  /\b(bulk import|excel import|excel upload|import students|export roster|promote batch|batch promotion|auto promote)\b/,
  /\b(create student|add student|new student id|new id creation|delete student|remove student|edit student)\b/,
  /\b(add teacher|create teacher|add faculty|create faculty|delete teacher|remove faculty|staff management)\b/,
  /\b(send notice|publish notice|create notice|delete notice|post notice|add notice)\b/,
  /\b(upload material|add material|create subject|add subject|hide subject|publish subject)\b/,
  /\b(admission request|approve request|approve ticket|approve correction|terminate session|kill session|confirm lecture|decline lecture|all students directory)\b/,
];

// Queries that Teachers are strictly blocked from asking about
const TEACHER_RESTRICTED_PATTERNS = [
  /\b(super admin|admin portal|admin dashboard|admin console|admin panel|how does admin|how admin works|what can admin|admin features|manage admin|create admin|add admin)\b/,
  /\b(rbac|role permission|permissions matrix|audit log|audit logs|white label|whitelabel|college branding|change logo|email domain)\b/,
  /\b(bulk import|excel import|excel upload|import students|export roster|promote batch|batch promotion|auto promote)\b/,
  /\b(add teacher|create teacher|add faculty|create faculty|delete teacher|remove faculty|edit faculty)\b/,
  /\b(delete student|remove student|edit student|create student account|new id creation)\b/,
  /\b(approve admission|reject admission|approve correction|approve ticket|resolve ticket|terminate session|kill session|all sessions)\b/,
];

const ADMIN_INTENTS: SonalIntent[] = [
  {
    id: "admin_self_name",
    phrases: [
      "change my name",
      "edit my name",
      "update my name",
      "edit admin name",
      "change admin name",
      "my profile",
      "change photo",
      "profile photo",
    ],
    keywords: [
      "my name",
      "profile",
      "photo",
      "avatar",
      "contact number",
      "phone",
    ],
    answer:
      "You can change your own name anytime no approval is needed.\n\n1. Click **My Profile** on the left menu.\n2. Click **Edit Name** inside the Personal Information box.\n3. Type your new name or phone number and click **Save Changes**.\n\nTo change your picture, click **Change Photo** under your photo.",
    action: { label: "Go to My Profile", targetSection: "profile" },
  },
  {
    id: "admin_create_student",
    phrases: [
      "create student",
      "new student",
      "add student",
      "new id",
      "student account",
      "assign email",
      "custom batch",
    ],
    keywords: ["student id", "create", "onboard", "password", "batch"],
    answer:
      "Adding a new student is super easy:\n\n1. Click **New ID Creation** on the left menu (or **+ New Student ID** at the top right).\n2. Fill in the student's name, phone number, email, course, year, and batch.\n3. Their college login email is filled in for you automatically.\n4. Click **+ Create Student Account** and share the email and password with the student.",
    action: { label: "Go to New ID Creation", targetSection: "new_id" },
  },
  {
    id: "admin_bulk_import",
    phrases: [
      "bulk import",
      "excel import",
      "excel upload",
      "upload students",
      "export roster",
      "download template",
      "xlsx",
    ],
    keywords: [
      "bulk",
      "excel",
      "spreadsheet",
      "csv",
      "import",
      "export",
      "roster",
      "template",
    ],
    answer:
      "Want to add a whole class at once without typing one by one?\n\n1. Open **Bulk Import / Export** on the left menu.\n2. Click **Download Excel Template** to get a ready-made sheet.\n3. Paste your student list into that sheet and upload it back.\n4. Check the preview table and click **Import**. Duplicate students are skipped automatically.\n\nYou can also download your full student list as an Excel file here.",
    action: {
      label: "Go to Bulk Import / Export",
      targetSection: "bulk_import",
    },
  },
  {
    id: "admin_students_promote",
    phrases: [
      "promote batch",
      "auto promote",
      "all students",
      "edit student",
      "delete student",
      "remove student",
      "repeated student",
      "passed student",
    ],
    keywords: [
      "promote",
      "promotion",
      "repeated",
      "passed",
      "student directory",
      "filter",
    ],
    answer:
      "Open **All Students** to see every student in the college.\n\n• Click any student's name to see their full profile, points, and progress.\n• Click **Edit** to fix their name, year, batch, or mark them as Repeated/Passed.\n• At the top, use **Promote Active Batch** to move an entire batch to the next year in one click (Repeated students stay in the same year).",
    action: { label: "Go to All Students", targetSection: "all_students" },
  },
  {
    id: "admin_faculty",
    phrases: [
      "add faculty",
      "add teacher",
      "create teacher",
      "create faculty",
      "edit faculty name",
      "edit teacher name",
      "assign subjects to teacher",
      "faculty id",
    ],
    keywords: [
      "faculty",
      "teacher",
      "staff",
      "designation",
      "assigned classes",
    ],
    answer:
      "To add or manage teachers:\n\n1. Click **Faculty / Staff** on the left menu.\n2. Fill in the teacher's name, phone, email, and pick the nursing courses, years, and subjects they teach.\n3. Click **+ Create Faculty Account**.\n\nIn the list below, you can click **Edit Name** to fix a teacher's name anytime, or **Profile** to view their details.",
    action: { label: "Go to Faculty / Staff", targetSection: "faculty" },
  },
  {
    id: "admin_corrections",
    phrases: [
      "name correction",
      "correction ticket",
      "admission request",
      "approve student",
      "teacher request",
      "pending request",
      "approve name",
    ],
    keywords: [
      "correction",
      "ticket",
      "request",
      "approve",
      "reject",
      "pending",
    ],
    answer:
      "Teachers and students cannot change their own names they send a request to you instead.\n\n1. Click **Corrections & Requests** on the left menu.\n2. On the left side, approve or reject **New Student Requests** sent by teachers.\n3. On the right side, click **Apply Name & Complete** on any student or teacher name request, and their name updates everywhere automatically.",
    action: {
      label: "Go to Corrections & Requests",
      targetSection: "corrections",
    },
  },
  {
    id: "admin_notices",
    phrases: [
      "notice board",
      "send notice",
      "publish notice",
      "marquee",
      "announcement",
      "circular",
      "urgent alert",
    ],
    keywords: [
      "notice",
      "notices",
      "circular",
      "announcement",
      "marquee",
      "pinned",
      "urgent",
    ],
    answer:
      "Want to send an announcement to students or teachers?\n\n1. Click **Notice Board** on the left menu.\n2. Type a short title and your message.\n3. Choose who should see it (**Students & Faculty**, **Students Only**, or **Faculty Only**).\n4. Click **Send Notice** it will immediately scroll in the bright red bar at the top of their Dashboard.",
    action: { label: "Go to Notice Board", targetSection: "notices" },
  },
  {
    id: "admin_timetable",
    phrases: [
      "timetable",
      "schedule lecture",
      "add lecture",
      "class schedule",
      "cancelled lecture",
    ],
    keywords: ["timetable", "schedule", "lecture", "lectures", "class timing"],
    answer:
      "Click **Timetable** on the left menu to add class dates, timings, subjects, and assign teachers. You can also see right away if a teacher has confirmed or declined a lecture.",
    action: { label: "Go to Timetable", targetSection: "timetable" },
  },
  {
    id: "admin_subjects_materials",
    phrases: [
      "add subject",
      "create subject",
      "hide subject",
      "study material",
      "upload video",
      "upload pdf",
      "clinical case",
    ],
    keywords: [
      "subject",
      "subjects",
      "course",
      "material",
      "materials",
      "video",
      "pdf",
      "notes",
      "case",
    ],
    answer:
      "It takes 2 simple steps to share study content:\n\n1. Click **Subjects** to add a nursing subject (you can also Hide or Show it to students).\n2. Click **Study Material**, pick that subject, choose Video, PDF, Clinical Case, or Notes, paste your link or text, and click **Add**.",
    action: { label: "Go to Subjects", targetSection: "subjects" },
  },
  {
    id: "admin_sessions",
    phrases: [
      "active sessions",
      "device tracking",
      "terminate session",
      "force logout",
      "logged in devices",
      "ip address",
    ],
    keywords: [
      "session",
      "sessions",
      "device",
      "devices",
      "terminate",
      "ip",
      "online",
    ],
    answer:
      "Click **Sessions & Devices** to see which phones and computers are currently signed into the portal. If someone forgot to sign out or a login looks strange, you can sign them out from that screen in one click.",
    action: { label: "Go to Sessions & Devices", targetSection: "sessions" },
  },
  {
    id: "admin_rbac",
    phrases: [
      "rbac",
      "role permissions",
      "add sub admin",
      "create admin",
      "manage roles",
      "super admin",
      "access control",
    ],
    keywords: [
      "rbac",
      "permission",
      "permissions",
      "role",
      "roles",
      "sub-admin",
      "access",
    ],
    answer:
      "Click **Roles & RBAC** to add other Admin staff and tick simple checkboxes to decide what each role is allowed to see, add, edit, or delete.",
    action: { label: "Go to Roles & RBAC", targetSection: "rbac" },
  },
  {
    id: "admin_audit",
    phrases: [
      "audit log",
      "audit logs",
      "activity log",
      "security log",
      "failed login",
    ],
    keywords: ["audit", "logs", "history", "monitoring", "trail"],
    answer:
      "Click **Audit Logs** to see a simple diary of everything important that happened in the portal like logins, failed passwords, and account updates.",
    action: { label: "Go to Audit Logs", targetSection: "audit_logs" },
  },
  {
    id: "admin_settings_logout",
    phrases: [
      "change password",
      "reset password",
      "logout",
      "sign out",
      "account settings",
      "global search",
    ],
    keywords: [
      "password",
      "settings",
      "security",
      "logout",
      "signout",
      "search",
    ],
    answer:
      "Click **Settings** on the left menu to change your password or update your name and phone number. To sign out safely, click **Logout** at the bottom of the left menu.",
    action: { label: "Go to Settings", targetSection: "settings" },
  },
];

const TEACHER_INTENTS: SonalIntent[] = [
  {
    id: "teacher_exam_master",
    phrases: [
      "create exam",
      "exam master",
      "online exam",
      "question paper",
      "4 digit code",
      "publish exam",
      "quiz",
    ],
    keywords: [
      "exam",
      "exams",
      "test",
      "quiz",
      "pin",
      "code",
      "excel",
      "template",
    ],
    answer:
      "You can make a full online exam in 5 minutes using **Exam Master**:\n\n1. Click **Exam Master** on the left menu and tap **Create Exam**.\n2. Log in with your Full Name and the **Auth Code** from Zen-Tech.\n3. Download the sample Excel sheet (you can even ask ChatGPT or Gemini to fill your questions in the same format).\n4. Set the test name, timer, and Auto-Start or Manual Start, check **Preview**, and click **Publish Exam** to get your 4-digit student code.",
    action: { label: "Go to Exam Master", targetSection: "exam_master" },
  },
  {
    id: "teacher_profile",
    phrases: [
      "my profile",
      "faculty id",
      "change photo",
      "upload photo",
      "academic workload",
      "assigned classes",
      "my devices",
    ],
    keywords: [
      "profile",
      "photo",
      "avatar",
      "faculty id",
      "workload",
      "devices",
    ],
    answer:
      "Click **My Profile** to check your Faculty ID, phone number, assigned classes, and recent logins. Click **Change Photo** inside the Personal Information box to upload a new picture.",
    action: { label: "Go to My Profile", targetSection: "profile" },
  },
  {
    id: "teacher_notices",
    phrases: [
      "send notice",
      "post notice",
      "notice to students",
      "marquee",
      "announcement",
      "circular",
    ],
    keywords: [
      "notice",
      "notices",
      "announcement",
      "circular",
      "marquee",
      "urgent",
      "pinned",
    ],
    answer:
      "To send a message to your students:\n\n1. Click **Send Notices** on the left menu (or **+ Send Notice** at the top).\n2. Type a short title and your message.\n3. Pick the course and year (or leave it on All) and click **Send Notice**.\n\nYour message will immediately scroll in the red bar at the top of the Students' Dashboard.",
    action: { label: "Go to Send Notices", targetSection: "notices" },
  },
  {
    id: "teacher_timetable",
    phrases: [
      "timetable",
      "my lectures",
      "confirm lecture",
      "decline lecture",
      "cancel lecture",
      "schedule",
    ],
    keywords: [
      "timetable",
      "lecture",
      "lectures",
      "confirm",
      "decline",
      "schedule",
    ],
    answer:
      "Click **Timetable** (or **My Lectures** at the top) to see your upcoming classes. Click **Confirm** if you are taking the class, or **Decline** if you cannot make it students will see the update right away.",
    action: { label: "Go to Timetable", targetSection: "timetable" },
  },
  {
    id: "teacher_students",
    phrases: [
      "all students",
      "view students",
      "student xp",
      "exam marks",
      "student profile",
      "filter students",
    ],
    keywords: [
      "students",
      "student",
      "xp",
      "league",
      "marks",
      "exam",
      "batch",
      "filter",
    ],
    answer:
      "Click **All Students** on the left menu to find students by course, year, or batch. Click any student's name to check their progress, points, and add their exam marks.",
    action: { label: "Go to All Students", targetSection: "all_students" },
  },
  {
    id: "teacher_request_student",
    phrases: [
      "add new student",
      "request student",
      "new admission",
      "enroll student",
      "student request",
    ],
    keywords: ["request", "admission", "enroll", "add student", "new student"],
    answer:
      "If a new student joined your class:\n\n1. Click **Add New Student** on the left menu.\n2. Fill in their name, phone, email, course, year, and batch.\n3. Click **Send Request to Admin**.\n\nAdmin will check it and create the student's login ID.",
    action: {
      label: "Go to Add New Student",
      targetSection: "request_student",
    },
  },
  {
    id: "teacher_subjects_materials",
    phrases: [
      "add subject",
      "create subject",
      "study material",
      "upload video",
      "upload pdf",
      "clinical case",
      "written notes",
    ],
    keywords: [
      "subject",
      "subjects",
      "material",
      "materials",
      "video",
      "pdf",
      "case",
      "notes",
      "upload",
    ],
    answer:
      "To share study content with students:\n\n1. Click **Subjects** if you need to add a new subject.\n2. Click **Study Material**, pick the subject at the top right, choose Video, PDF, Clinical Case, or Notes, paste your link or notes, and click **Add**.",
    action: { label: "Go to Study Material", targetSection: "materials" },
  },
  {
    id: "teacher_settings_logout",
    phrases: [
      "change password",
      "reset password",
      "settings",
      "logout",
      "sign out",
      "search",
    ],
    keywords: [
      "password",
      "settings",
      "security",
      "logout",
      "signout",
      "search",
    ],
    answer:
      "Click **Settings** on the left menu to change your password or check your name change requests. To sign out safely, click **Logout** at the bottom of the left menu.",
    action: { label: "Go to Settings", targetSection: "settings" },
  },
];

const STUDENT_INTENTS: SonalIntent[] = [
  {
    id: "student_exam_master",
    phrases: [
      "take exam",
      "exam master",
      "join exam",
      "4 digit pin",
      "auth pin",
      "rules page",
      "tic tac toe",
      "tab switch",
    ],
    keywords: [
      "exam",
      "exams",
      "test",
      "quiz",
      "pin",
      "enrollment",
      "rules",
      "cheating",
    ],
    answer:
      "To join your online test:\n\n1. Click **Exam Master** on the left menu and tap **Take Exam**.\n2. Type your **Full Name**, your **Roll / Enrollment No.**, and the **4-digit Auth PIN** from your teacher.\n3. Check that you see the **Rules Page** (if not, re-check your PIN).\n4. Do not switch tabs or use another device tab switching is logged and sent to your faculty. Good luck!",
    action: { label: "Go to Exam Master", targetSection: "exam_master" },
  },
  {
    id: "student_profile",
    phrases: [
      "my profile",
      "roll no",
      "roll number",
      "change photo",
      "upload photo",
      "my batch",
      "my class",
    ],
    keywords: [
      "profile",
      "roll",
      "photo",
      "avatar",
      "batch",
      "class",
      "joined",
    ],
    answer:
      "Click **My Profile** (or your name at the top right) to see your Roll Number, Batch, Class, points, and badges. To update your picture, click **Change Photo** under your photo and pick an image from your phone or computer.",
    action: { label: "Go to My Profile", targetSection: "profile" },
  },
  {
    id: "student_xp_league",
    phrases: [
      "earn xp",
      "how to get xp",
      "academic league",
      "badges",
      "bronze",
      "silver",
      "gold",
      "platinum",
      "points",
    ],
    keywords: [
      "xp",
      "league",
      "badge",
      "badges",
      "rank",
      "level",
      "points",
      "achievement",
    ],
    answer:
      "Every time you finish a lesson and click **Mark as Completed**, you earn points (XP):\n\n• **+25 XP** for Videos, PDFs, or Notes.\n• **+50 XP** for Clinical Case Studies.\n\nAs your points grow (100, 500, 1000, 2000 XP), you automatically unlock new badges and move up from Bronze to Silver, Gold, and Platinum!",
    action: { label: "Start Learning", targetSection: "modules" },
  },
  {
    id: "student_modules_materials",
    phrases: [
      "all modules",
      "watch video",
      "video lectures",
      "pdf slides",
      "clinical cases",
      "study notes",
      "mark as completed",
      "open resource",
    ],
    keywords: [
      "module",
      "modules",
      "lesson",
      "lessons",
      "video",
      "pdf",
      "slides",
      "case",
      "notes",
      "complete",
      "study",
    ],
    answer:
      "Click **All Modules** on the left menu to see all your subjects, or click **Video Lectures**, **PDF & Slides**, **Clinical Cases**, or **Study Notes** directly.\n\nWhen you finish reading or watching a lesson, click the dark **Mark as Completed** button at the top right to save your progress and earn points.",
    action: { label: "Go to All Modules", targetSection: "modules" },
  },
  {
    id: "student_timetable",
    phrases: [
      "timetable",
      "class schedule",
      "today lectures",
      "cancelled class",
      "lecture timing",
    ],
    keywords: [
      "timetable",
      "schedule",
      "lecture",
      "lectures",
      "timing",
      "cancelled",
    ],
    answer:
      "Click **Timetable** on the left menu to check your class timings and see if any lecture has been cancelled by a teacher.",
    action: { label: "Go to Timetable", targetSection: "timetable" },
  },
  {
    id: "student_notices",
    phrases: [
      "where are notices",
      "notice board",
      "college notices",
      "announcements",
      "red bar",
      "marquee",
    ],
    keywords: [
      "notice",
      "notices",
      "announcement",
      "circular",
      "marquee",
      "alert",
    ],
    answer:
      "All important notices from your College and Teachers move across the **bright red bar at the top of your Dashboard**. If it moves too fast, just place your mouse over the red bar to pause it!",
    action: { label: "Go to Dashboard", targetSection: "dashboard" },
  },
  {
    id: "student_settings_logout",
    phrases: [
      "change password",
      "reset password",
      "settings",
      "logout",
      "sign out",
      "active devices",
    ],
    keywords: [
      "password",
      "settings",
      "security",
      "logout",
      "signout",
      "device",
      "devices",
    ],
    answer:
      "Click **Settings** on the left menu to change your password or check your name change requests. To sign out safely, click **Logout** at the bottom of the left menu.",
    action: { label: "Go to Settings", targetSection: "settings" },
  },
];

export function getSonalRoleMeta(role: SonalRole) {
  if (role === "super_admin") {
    return {
      title: "Sonal",
      subtitle: "Super Admin Helper",
      scopeLabel: "Super Admin Portal",
    };
  }
  if (role === "admin") {
    return {
      title: "Sonal",
      subtitle: "Admin Helper",
      scopeLabel: "Admin Portal",
    };
  }
  if (role === "teacher") {
    return {
      title: "Sonal",
      subtitle: "Faculty Helper",
      scopeLabel: "Faculty Portal",
    };
  }
  return {
    title: "Sonal",
    subtitle: "Student Helper",
    scopeLabel: "Student Portal",
  };
}

export function getSonalWelcome(role: SonalRole, userName: string): string {
  const firstName = userName.trim().split(/\s+/)[0] || "there";
  if (role === "super_admin" || role === "admin") {
    return `Hi ${firstName}! I'm **Sonal**, your simple step-by-step portal helper. Ask me in plain words how to add students, upload an Excel sheet, send a notice, update names, or use any button here.`;
  }
  if (role === "teacher") {
    return `Hi ${firstName}! I'm **Sonal**, your simple step-by-step Faculty helper. Ask me how to send a notice to students, confirm lectures, upload study material, add a new student request, or fix your name.`;
  }
  return `Hi ${firstName}! I'm **Sonal**, your simple step-by-step Student helper. Ask me how to watch lessons, earn points & badges, check your timetable, read college notices, or request a name fix.`;
}

export function getSonalQuickPrompts(role: SonalRole): string[] {
  if (role === "super_admin" || role === "admin") {
    return [
      "How do I change my own name?",
      "How to add students using Excel?",
      "How to approve name change requests?",
      "How to send a red bar notice?",
    ];
  }
  if (role === "teacher") {
    return [
      "How do I send a notice to students?",
      "How do I request a name change?",
      "How to confirm or decline a lecture?",
      "How to upload study materials?",
    ];
  }
  return [
    "How do I earn points and badges?",
    "How do I fix a mistake in my name?",
    "Where can I read college notices?",
    "How do I complete a lesson?",
  ];
}

export function getSonalReply(role: SonalRole, rawQuery: string): SonalReply {
  const q = normalize(rawQuery);

  if (!q || q.length < 2) {
    return {
      text: "Just type your question about using this portal, or tap one of the quick buttons above.",
    };
  }

  // 1. Friendly greetings
  if (GREETING_PATTERNS.some((rx) => rx.test(q))) {
    const meta = getSonalRoleMeta(role);
    return {
      text: `Hello! I'm **Sonal**, your **${meta.subtitle}**. Tell me what you want to do in your ${meta.scopeLabel}, and I will explain it in simple steps!`,
    };
  }

  if (THANKS_PATTERNS.some((rx) => rx.test(q))) {
    return {
      text: "You're very welcome! I'm always sitting in the bottom-right corner whenever you need help.",
    };
  }

  // 2. STRICT ROLE ISOLATION GUARD (runs BEFORE intent matching)
  const isSelfNameTicketQuery =
    /\b(my name|name change|name correction|name fix|spelling mistake|wrong name)\b/.test(
      q,
    );
  const isTeacherStudentReqQuery =
    role === "teacher" &&
    /\b(request student|request admin to add|add new student|new student request|student request)\b/.test(
      q,
    );

  if (role === "student" && !isSelfNameTicketQuery) {
    if (STUDENT_RESTRICTED_PATTERNS.some((rx) => rx.test(q))) {
      return {
        blocked: true,
        text: "Sorry, I can only help with **Student Portal** features. Teacher and Admin tools are kept private for college staff only.",
      };
    }
  }

  if (
    role === "teacher" &&
    !isSelfNameTicketQuery &&
    !isTeacherStudentReqQuery
  ) {
    if (TEACHER_RESTRICTED_PATTERNS.some((rx) => rx.test(q))) {
      return {
        blocked: true,
        text: "Sorry, I can only help with **Faculty Portal** features. Admin and Super Admin settings are kept private for Administrators only.",
      };
    }
  }

  // 3. STRICT OUT-OF-SCOPE GUARD
  if (OUT_OF_SCOPE_PATTERNS.some((rx) => rx.test(q))) {
    const meta = getSonalRoleMeta(role);
    return {
      blocked: true,
      text: `I'm **Sonal**, and I can only help you use the **${meta.scopeLabel}**. I cannot answer outside questions, coding, or medical/exam questions. Ask me how to use any page or button here!`,
    };
  }

  // 4. ROLE-SCOPED INTENT MATCHING
  const intents =
    role === "super_admin" || role === "admin"
      ? ADMIN_INTENTS
      : role === "teacher"
        ? TEACHER_INTENTS
        : STUDENT_INTENTS;

  let bestIntent: SonalIntent | null = null;
  let bestScore = 0;

  for (const intent of intents) {
    let score = 0;

    for (const phrase of intent.phrases) {
      if (q.includes(phrase)) {
        score += 5;
      }
    }

    for (const kw of intent.keywords) {
      const rx = new RegExp(
        `\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      );
      if (rx.test(q)) {
        score += 2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  if (bestIntent && bestScore >= 2) {
    return {
      text: bestIntent.answer,
      action: bestIntent.action,
    };
  }

  // 5. STRICT FALLBACK (never guess out-of-scope queries)
  const meta = getSonalRoleMeta(role);
  const hint =
    role === "super_admin" || role === "admin"
      ? "adding students, Excel upload, teachers, notices, timetable, name requests, permissions, devices, or changing your name/password"
      : role === "teacher"
        ? "sending notices, confirming lectures, viewing students, adding a new student request, uploading study material, or fixing your name"
        : "watching lessons, earning points & badges, checking timetable, reading red-bar notices, changing your photo, or fixing your name";

  return {
    blocked: true,
    text: `I can only answer questions about using your **${meta.scopeLabel}**. Try asking me about ${hint}.`,
  };
}
