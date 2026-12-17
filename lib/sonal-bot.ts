export type SonalRole = "student" | "teacher" | "admin" | "super_admin";

export interface SonalQuickAction {
  label: string;
  target: string;
}

export interface SonalRoleMeta {
  label: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
}

export interface SonalReply {
  text: string;
  action?: SonalQuickAction;
}

const SUPPORT_PHONE = "7738342274";
const SUPPORT_EMAIL = "zentechindiaofficial@gmail.com";

const GREETING_PATTERNS = [
  /^(hi|hii|hiii|hello|hey|heyy|namaste|good morning|good afternoon|good evening|hola|yo)\b/,
];

const THANKS_PATTERNS = [
  /\b(thank you|thanks|thx|ty|dhanyawad|shukriya|awesome|great help|got it|ok thanks|okay thanks|bye|goodbye|see you)\b/,
];

const SUPPORT_PATTERNS = [
  /\b(support|helpline|contact|call|whatsapp|customer care|tech support|bug|error|not working|zen tech|zentech|phone number|support email|helpdesk|broken|issue|crash)\b/,
];

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|temperature|forecast|rain|cricket|ipl|football|movie|song|lyrics|joke|meme|recipe|cook|stock|crypto|bitcoin|share market|election|president|prime minister|news|astrology|horoscope|dating|love advice|gta|pubg|bgmi|free fire|netflix|instagram|tiktok)\b/,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

export function getSonalRoleMeta(role: SonalRole): SonalRoleMeta {
  switch (role) {
    case "super_admin":
      return {
        label: "Super Admin",
        title: "Sonal • Super Admin Helper",
        subtitle: "ERP, RBAC, Sessions & Support",
        badge: "Super Admin",
        badgeClass: "bg-purple-100 text-[#6D28D9]",
      };
    case "admin":
      return {
        label: "Admin",
        title: "Sonal • Admin Helper",
        subtitle: "Admissions, Batches & ERP Guide",
        badge: "Admin",
        badgeClass: "bg-blue-100 text-blue-700",
      };
    case "teacher":
      return {
        label: "Faculty",
        title: "Sonal • Faculty Helper",
        subtitle: "Subjects, Materials & Exam Master",
        badge: "Faculty",
        badgeClass: "bg-indigo-100 text-indigo-700",
      };
    case "student":
    default:
      return {
        label: "Student",
        title: "Sonal • Student Helper",
        subtitle: "Classes, Notes, Exams & XP Guide",
        badge: "Student",
        badgeClass: "bg-emerald-100 text-emerald-700",
      };
  }
}

export function getSonalQuickPrompts(role: SonalRole): string[] {
  if (role === "student") {
    return [
      "How do I take an exam?",
      "Where is my timetable?",
      "How do I earn XP?",
      "How do I fix my name?",
      "Contact Support",
    ];
  }
  if (role === "teacher") {
    return [
      "How do I upload study material?",
      "How do I edit or delete a subject?",
      "How do I create an exam?",
      "How do I confirm a lecture?",
      "Contact Support",
    ];
  }
  return [
    "How do I bulk import students?",
    "How do I promote a batch?",
    "How do I approve requests?",
    "How do I manage RBAC permissions?",
    "Contact Support",
  ];
}

export function getSonalWelcome(
  role: SonalRole,
  userName?: string,
): SonalReply {
  const displayName = userName?.trim() ? `, ${userName.trim()}` : "";
  const meta = getSonalRoleMeta(role);

  return {
    text: `Hi${displayName}! I am **Sonal**, your **${meta.label} Portal Helper**.\n\nAsk me in simple words where to find a button or how to finish a task in this portal.`,
  };
}

export function getSonalReply(
  input: string,
  role: SonalRole,
  userName?: string,
): SonalReply {
  const q = (input || "").trim().toLowerCase();
  const displayName = userName?.trim() ? ` ${userName.trim()}` : "";
  const meta = getSonalRoleMeta(role);

  if (!q) {
    return {
      text: "Type a short question about this portal—for example, where to find your timetable, study material, or support contact.",
    };
  }

  // Greetings
  if (matchesAny(q, GREETING_PATTERNS)) {
    return {
      text: `Hello${displayName}! How can I help you in the **${meta.label} Portal** today?`,
    };
  }

  // Thanks / Goodbye
  if (matchesAny(q, THANKS_PATTERNS)) {
    return {
      text: "You're welcome! Message me anytime if you need help navigating the portal.",
    };
  }

  // Direct Zen-Tech Support Contact (available to all roles)
  if (matchesAny(q, SUPPORT_PATTERNS)) {
    return {
      text: `Need direct technical help from the **Zen-Tech Support Team**?\n\n• **Phone / WhatsApp:** ${SUPPORT_PHONE}\n• **Email:** ${SUPPORT_EMAIL}\n\nYou can also click the **Support** button at the top right of your screen to Call, WhatsApp, or Email in one tap.`,
    };
  }

  // Out-of-Scope Blocking
  if (matchesAny(q, OUT_OF_SCOPE_PATTERNS)) {
    return {
      text: "I can only help with tasks inside this **Nursing LMS & ERP Portal** (like classes, notes, exams, notices, profiles, and account settings). Please ask me a portal-related question.",
    };
  }

  // =========================================================================
  // ROLE: STUDENT
  // =========================================================================
  if (role === "student") {
    if (
      /\b(rbac|permission|audit log|bulk import|excel import|promote batch|create student|delete student|add faculty|terminate session|upload material|delete subject|create subject|approve ticket|send notice|publish notice)\b/.test(
        q,
      )
    ) {
      return {
        text: "That action is only available to **Teachers or Administrators**. As a student, you can view modules, complete lessons for XP, check your timetable, take exams, and request name changes.",
      };
    }

    if (/\b(exam|quiz|test|pin|mcq|exam master)\b/.test(q)) {
      return {
        text: "To take an online exam:\n1. Open **Exam Master** from the left menu.\n2. Read the exam instructions carefully.\n3. Enter your details and the **4-digit PIN** shared by your teacher.\n\n*Tip:* Stay inside the exam tab—switching tabs is logged for your teacher.",
        action: { label: "Open Exam Master", target: "exam_master" },
      };
    }

    if (/\b(timetable|schedule|lecture|class|cancel|timing|time)\b/.test(q)) {
      return {
        text: "Open **Timetable** in the left menu to see all scheduled classes and any lecture cancellation updates for your year and course.",
        action: { label: "Open Timetable", target: "timetable" },
      };
    }

    if (/\b(video|youtube|lecture video|recording)\b/.test(q)) {
      return {
        text: "Open **Video Lectures** in the left menu to watch recorded classes. Tap **Mark as Completed** after watching to earn **+25 XP**.",
        action: { label: "Open Video Lectures", target: "video" },
      };
    }

    if (/\b(pdf|slide|ppt|handout)\b/.test(q)) {
      return {
        text: "Open **PDF & Slides** in the left menu to read or download shared presentations and reference charts.",
        action: { label: "Open PDF & Slides", target: "pdf" },
      };
    }

    if (/\b(case|clinical|ward|care plan)\b/.test(q)) {
      return {
        text: "Open **Clinical Cases** in the left menu to review patient scenarios. Completing a clinical case gives you **+50 XP**.",
        action: { label: "Open Clinical Cases", target: "case_study" },
      };
    }

    if (/\b(note|notes|written)\b/.test(q)) {
      return {
        text: "Open **Study Notes** in the left menu to read written exam revision notes and checklists.",
        action: { label: "Open Study Notes", target: "notes" },
      };
    }

    if (/\b(module|subject|course|learn|study|complete|lesson)\b/.test(q)) {
      return {
        text: "Open **All Modules** in the left menu, pick a subject button at the top, choose a lesson on the right, and click **Mark as Completed** when finished to save your progress and earn XP.",
        action: { label: "Open All Modules", target: "modules" },
      };
    }

    if (
      /\b(xp|point|badge|league|bronze|silver|gold|platinum|rank|achievement)\b/.test(
        q,
      )
    ) {
      return {
        text: "You earn XP by finishing study items in your account:\n• **Lessons / Videos / PDFs / Notes:** +25 XP\n• **Clinical Cases:** +50 XP\n\nLeagues unlock at **100 XP (Bronze)**, **500 XP (Silver)**, **1,000 XP (Gold)**, and **2,000 XP (Platinum)**.\nCheck **My Profile** to view your badges and progress ring.",
        action: { label: "Open My Profile", target: "profile" },
      };
    }

    if (
      /\b(name|spelling|rename|change name|wrong name|correction|ticket)\b/.test(
        q,
      )
    ) {
      return {
        text: "Student names can only be changed by an **Admin**:\n1. Open **My Profile** (or **Settings**).\n2. Click **Request Name Change**.\n3. Type the correct spelling and tap **Submit Ticket to Admin**.\n\nYou can track whether the ticket is **Pending** or **Completed** right underneath.",
        action: { label: "Open My Profile", target: "profile" },
      };
    }

    if (/\b(notice|circular|announcement|marquee|alert|news)\b/.test(q)) {
      return {
        text: "Important circulars and urgent notices scroll across the **red-and-white Notice bar** right below the top header on your **Dashboard**.",
        action: { label: "Go to Dashboard", target: "dashboard" },
      };
    }

    if (
      /\b(photo|avatar|picture|password|device|session|setting|logout|sign out)\b/.test(
        q,
      )
    ) {
      return {
        text: "Open **Settings** in the left menu to update your profile photograph, change your password, or review your logged-in devices. To sign out, click **Logout** at the bottom of the left sidebar.",
        action: { label: "Open Settings", target: "settings" },
      };
    }

    if (/\b(profile|roll no|batch|email|phone|id)\b/.test(q)) {
      return {
        text: "Open **My Profile** (or click your name at the top right) to view your Roll Number, Batch, Email, Contact Number, League rank, Badges, and recent logins.",
        action: { label: "Open My Profile", target: "profile" },
      };
    }

    return {
      text: `I can help you with **Modules, Video Lectures, PDFs, Clinical Cases, Study Notes, Exam Master, Timetable, XP/Badges, and Name Change Tickets**.\n\nIf something looks wrong on your account, contact Zen-Tech Support at **${SUPPORT_PHONE}** or **${SUPPORT_EMAIL}**.`,
    };
  }

  // =========================================================================
  // ROLE: TEACHER / FACULTY
  // =========================================================================
  if (role === "teacher") {
    if (
      /\b(rbac|permission|audit log|bulk import|excel import|promote batch|delete student|add faculty|delete faculty|terminate session|approve name|super admin|create admin|sub admin)\b/.test(
        q,
      )
    ) {
      return {
        text: "That feature is restricted to **Administrators**. As Faculty, you can manage subjects and study materials, publish notices, confirm lectures, run Exam Master, view student profiles, and send new student or name-change requests to Admin.",
      };
    }

    if (
      /\b(upload|material|video|pdf|slide|case|note|notes|add note|add video|add pdf|edit note|delete note|edit material|delete material)\b/.test(
        q,
      )
    ) {
      return {
        text: "To upload study materials:\n1. Open **Study Material** in the left menu.\n2. Pick a **Subject** from the top dropdown.\n3. Tap one of the **4 big cards**: **Video Lecture**, **PDF / Slides**, **Clinical Case**, or **Written Notes**.\n4. Fill in the Title, Link, and Notes, then click **Add**.\n\nScroll below to **Edit** or **Delete** any uploaded item anytime.",
        action: { label: "Open Study Material", target: "materials" },
      };
    }

    if (
      /\b(subject|course|module|hide|show|live|edit subject|delete subject|create subject)\b/.test(
        q,
      )
    ) {
      return {
        text: "Open **Subjects** in the left menu to add a new subject. On every subject card you can click **+ Materials**, **Edit** (rename/change year), **Hide / Show** (control student visibility), or **Delete** accidental subjects.",
        action: { label: "Open Subjects", target: "subjects" },
      };
    }

    if (/\b(exam|quiz|test|pin|mcq|exam master|excel question)\b/.test(q)) {
      return {
        text: "Open **Exam Master** in the left menu to create online MCQ exams using Excel, preview questions, choose Auto/Manual start, and generate the 4-digit PIN for students.",
        action: { label: "Open Exam Master", target: "exam_master" },
      };
    }

    if (
      /\b(timetable|lecture|confirm|decline|cancel|schedule|class)\b/.test(q)
    ) {
      return {
        text: "Open **Timetable** in the left menu to see your assigned lectures and click **Confirm** or **Decline**. Declined lectures notify students automatically.",
        action: { label: "Open Timetable", target: "timetable" },
      };
    }

    if (
      /\b(notice|circular|announce|marquee|send notice|post notice)\b/.test(q)
    ) {
      return {
        text: "Open **Send Notices** in the left menu to publish circulars for Students or Faculty. Active notices sync immediately to the red-and-white marquee on dashboards.",
        action: { label: "Open Send Notices", target: "notices" },
      };
    }

    if (
      /\b(new student|add student|request student|admission|enroll)\b/.test(q)
    ) {
      return {
        text: "Open **Add New Student** in the left menu, fill in the student's name, phone, email, course, year, and batch, then click **Send Request to Admin**. Admin verifies the details and generates their login ID.",
        action: { label: "Open Add New Student", target: "request_student" },
      };
    }

    if (
      /\b(all student|student list|filter student|mark|marks|xp|league|directory)\b/.test(
        q,
      )
    ) {
      return {
        text: "Open **All Students** in the left menu. Filter by **Class, Year, or Batch**, search by name/phone, and click any student to inspect their XP league and record exam marks.",
        action: { label: "Open All Students", target: "all_students" },
      };
    }

    if (
      /\b(name|spelling|rename|change name|wrong name|correction|ticket)\b/.test(
        q,
      )
    ) {
      return {
        text: "Faculty display names can only be updated by an **Admin**:\n1. Open **My Profile** (or **Settings**).\n2. Click **Request Name Change**.\n3. Enter the correct name and submit the ticket to Admin.",
        action: { label: "Open My Profile", target: "profile" },
      };
    }

    if (
      /\b(profile|workload|photo|avatar|password|device|session|setting|logout)\b/.test(
        q,
      )
    ) {
      return {
        text: "Use **My Profile** to check your Faculty ID, assigned classes, and recent logins, or **Settings** to change your profile photo and password.",
        action: { label: "Open My Profile", target: "profile" },
      };
    }

    return {
      text: `I can help you with **Subjects (Edit/Delete), Study Materials (4-card upload), Exam Master, Timetable, Send Notices, All Students, Add New Student Requests, and Name Tickets**.\n\nFor technical issues, call/WhatsApp **${SUPPORT_PHONE}** or email **${SUPPORT_EMAIL}**.`,
    };
  }

  // =========================================================================
  // ROLE: ADMIN & SUPER ADMIN
  // =========================================================================
  if (/\b(bulk|excel|import|export|roster|csv|spreadsheet)\b/.test(q)) {
    return {
      text: "Open **Bulk Import / Export** in the left menu to download the 7-column Excel template, preview and upload full batches (duplicates are skipped automatically), or export your complete student roster.",
      action: { label: "Open Bulk Import / Export", target: "bulk_import" },
    };
  }

  if (
    /\b(new id|create student|add student|new student|custom batch|student id)\b/.test(
      q,
    )
  ) {
    return {
      text: "Open **New ID Creation** in the left menu to assign a student login email, initial password, course, year, and batch. Choose **+ Add Custom Batch Manually...** to save a new batch permanently.",
      action: { label: "Open New ID Creation", target: "new_id" },
    };
  }

  if (/\b(promote|promotion|next year|passed|repeated|batch)\b/.test(q)) {
    return {
      text: "Open **All Students** in the left menu and use the **Auto-Promote Batch** bar at the top. Select the batch and final year (**3rd Year** or **4th Year**), then click **Promote Active Batch**. Final-year students become **Passed** and **Repeated** students stay untouched.",
      action: { label: "Open All Students", target: "all_students" },
    };
  }

  if (
    /\b(all student|edit student|remove student|delete student|student list|filter student)\b/.test(
      q,
    )
  ) {
    return {
      text: "Open **All Students** to search, filter by Batch or Academic Status, inspect XP/exam profiles, **Edit** records, or **Remove** accounts.",
      action: { label: "Open All Students", target: "all_students" },
    };
  }

  if (
    /\b(faculty|teacher|staff|add faculty|edit teacher|remove teacher|assign class)\b/.test(
      q,
    )
  ) {
    return {
      text: "Open **Faculty / Staff** in the left menu to create staff accounts mapped across multiple courses, years, and subjects. Use **Edit Name** or **Remove** on any row in the staff table.",
      action: { label: "Open Faculty / Staff", target: "faculty" },
    };
  }

  if (
    /\b(correction|ticket|approve|reject|pending|admission request|name request|name change)\b/.test(
      q,
    )
  ) {
    return {
      text: "Open **Corrections & Requests** in the left menu to:\n• Verify teacher-submitted **New Student Requests** and auto-generate their login ID.\n• Click **Apply Name & Complete** on Student or Faculty name correction tickets.",
      action: { label: "Open Corrections & Requests", target: "corrections" },
    };
  }

  if (/\b(notice|circular|announcement|pinned|marquee)\b/.test(q)) {
    return {
      text: "Open **Notice Board** in the left menu to publish targeted circulars for Students, Faculty, or specific years/courses. Active notices show live in the scrolling dashboard marquee.",
      action: { label: "Open Notice Board", target: "notices" },
    };
  }

  if (/\b(timetable|lecture|schedule|class)\b/.test(q)) {
    return {
      text: "Open **Timetable** in the left menu to schedule classes and monitor whether assigned faculty have confirmed or declined their lectures.",
      action: { label: "Open Timetable", target: "timetable" },
    };
  }

  if (/\b(subject|course|module|hide|show|publish)\b/.test(q)) {
    return {
      text: "Open **Subjects** to add new subjects, toggle **Live / Hidden** visibility for students, or delete subjects.",
      action: { label: "Open Subjects", target: "subjects" },
    };
  }

  if (/\b(material|upload|video|pdf|case|note|notes)\b/.test(q)) {
    return {
      text: "Open **Study Material** in the left menu, pick a subject, select Video Lecture / PDF / Clinical Case / Written Notes, enter the details, and click Add.",
      action: { label: "Open Study Material", target: "materials" },
    };
  }

  if (/\b(session|device|ip|force logout|terminate|online|login)\b/.test(q)) {
    return {
      text: "Open **Sessions & Devices** to monitor active phones and PCs (device type, browser, OS, IP address) and terminate any suspicious session immediately.",
      action: { label: "Open Sessions & Devices", target: "sessions" },
    };
  }

  if (/\b(rbac|role|permission|sub admin|super admin|access)\b/.test(q)) {
    return {
      text: "Open **Roles & RBAC** in the left menu to create sub-admins and configure View, Create, Edit, Delete, Manage, Approve, and Export permissions per module.",
      action: { label: "Open Roles & RBAC", target: "rbac" },
    };
  }

  if (/\b(audit|log|history|activity|trail|compliance)\b/.test(q)) {
    return {
      text: "Open **Audit Logs** in the left menu to review the chronological log of logins, account creations, role edits, and admin actions.",
      action: { label: "Open Audit Logs", target: "audit_logs" },
    };
  }

  if (/\b(profile|my name|edit name|photo|avatar|password|setting)\b/.test(q)) {
    return {
      text: "Open **My Profile** (or **Settings**) to update your own Administrator display name, phone number, profile photograph, or password directly without needing approval.",
      action: { label: "Open My Profile", target: "profile" },
    };
  }

  return {
    text: `I can help you with **New ID Creation, Bulk Import/Export, Batch Promotion, Faculty Management, Corrections & Requests, Notice Board, Timetable, Subjects, Materials, Sessions, RBAC, and Audit Logs**.\n\nFor platform support, reach Zen-Tech at **${SUPPORT_PHONE}** or **${SUPPORT_EMAIL}**.`,
  };
}
