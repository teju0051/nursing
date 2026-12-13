"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type CollegeSettings = {
  id: string;
  college_name: string;
  short_name: string;
  tagline: string;
  logo_url: string;
  primary_color: string;
  email_domain: string;
  contact_email: string;
  contact_phone: string;
  campus_address: string;
  updated_at?: string;
};

export type NoticeReadReceipt = {
  id: string;
  notice_id: string;
  user_id: string;
  reader_name: string;
  reader_role: string;
  read_at: string;
};

export type NoticeRecord = {
  id: string;
  title: string;
  body: string;
  category: string;
  priority: "normal" | "important" | "urgent";
  target_audience: "all" | "students" | "teachers";
  target_program: string;
  target_year: string;
  is_pinned: boolean;
  author_name: string;
  author_role: string;
  created_at: string;
  notice_reads?: NoticeReadReceipt[];
};

export type BulkStudentRow = {
  full_name: string;
  phone: string;
  personal_email: string;
  course_program: string;
  academic_year: string;
  division?: string;
  batch?: string;
};

const DEFAULT_SETTINGS: CollegeSettings = {
  id: "default",
  college_name: "MGM Institute of Nursing Education",
  short_name: "MGM Nursing",
  tagline: "Managing Excellence in Nursing Education",
  logo_url: "https://mgmmcha.org/images/logos/mgmlogo.png",
  primary_color: "#7C3AED",
  email_domain: "mgmccsitcoc.com",
  contact_email: "admin@mgmccsitcoc.com",
  contact_phone: "",
  campus_address: "Kamothe, Navi Mumbai, Maharashtra",
};

export async function getCollegeSettingsAction(): Promise<CollegeSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("college_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  return (data as CollegeSettings | null) ?? DEFAULT_SETTINGS;
}

export async function updateCollegeSettingsAction(
  payload: Omit<CollegeSettings, "id" | "updated_at">,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized session." };

  const cleanDomain = payload.email_domain
    .trim()
    .toLowerCase()
    .replace(/^@/, "");

  const { data, error } = await supabase
    .from("college_settings")
    .upsert({
      id: "default",
      college_name: payload.college_name.trim(),
      short_name: payload.short_name.trim(),
      tagline: payload.tagline.trim(),
      logo_url: payload.logo_url.trim(),
      primary_color: payload.primary_color.trim() || "#7C3AED",
      email_domain: cleanDomain || "mgmccsitcoc.com",
      contact_email: payload.contact_email.trim(),
      contact_phone: payload.contact_phone.trim(),
      campus_address: payload.campus_address.trim(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
  revalidatePath("/login");
  return { data: data as CollegeSettings };
}

export async function bulkImportStudentsAction(rows: BulkStudentRow[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized session." };

  if (!rows.length) return { error: "No rows provided for import." };

  const settings = await getCollegeSettingsAction();
  const domain = settings.email_domain || "mgmccsitcoc.com";

  // Fetch existing assigned emails to avoid collisions
  const { data: existingStudents } = await supabase
    .from("students")
    .select("assigned_email, personal_email");

  const existingAssigned = new Set(
    (existingStudents ?? []).map((s) =>
      String(s.assigned_email || "").toLowerCase(),
    ),
  );
  const existingPersonal = new Set(
    (existingStudents ?? []).map((s) =>
      String(s.personal_email || "").toLowerCase(),
    ),
  );

  const toInsert: Record<string, unknown>[] = [];
  const skipped: string[] = [];

  for (const row of rows) {
    const fullName = row.full_name?.trim();
    const personalEmail = row.personal_email?.trim().toLowerCase() || "";
    if (!fullName) {
      skipped.push("Row missing student name");
      continue;
    }
    if (personalEmail && existingPersonal.has(personalEmail)) {
      skipped.push(`${fullName} (personal email already exists)`);
      continue;
    }

    const baseSlug = fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 28);

    let assignedEmail = `${baseSlug || "student"}@${domain}`;
    let counter = 1;
    while (existingAssigned.has(assignedEmail)) {
      assignedEmail = `${baseSlug || "student"}${counter}@${domain}`;
      counter += 1;
    }
    existingAssigned.add(assignedEmail);
    if (personalEmail) existingPersonal.add(personalEmail);

    toInsert.push({
      full_name: fullName,
      display_name: fullName,
      phone: row.phone?.trim() || "",
      personal_email: personalEmail,
      assigned_email: assignedEmail,
      course_program: row.course_program?.trim() || "B.Sc. Nursing",
      academic_year: row.academic_year?.trim() || "1st Year",
      division: row.division?.trim() || "A",
      batch: row.batch?.trim() || "2026-2030",
      academic_status: "active",
      total_xp: 0,
    });
  }

  if (toInsert.length === 0) {
    return {
      insertedCount: 0,
      skipped,
      error: "All rows were skipped due to missing names or duplicate emails.",
    };
  }

  const { data, error } = await supabase
    .from("students")
    .insert(toInsert)
    .select();

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/teacher");
  return {
    insertedCount: data?.length ?? toInsert.length,
    insertedRows: data ?? [],
    skipped,
  };
}

export async function getNoticesAction(): Promise<NoticeRecord[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notices")
    .select(
      "*, notice_reads(id, notice_id, user_id, reader_name, reader_role, read_at)",
    )
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  return (data as NoticeRecord[] | null) ?? [];
}

export async function createNoticeAction(input: {
  title: string;
  body: string;
  category: string;
  priority: "normal" | "important" | "urgent";
  target_audience: "all" | "students" | "teachers";
  target_program: string;
  target_year: string;
  is_pinned: boolean;
  author_name: string;
  author_role: string;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized session." };

  const { data, error } = await supabase
    .from("notices")
    .insert({
      title: input.title.trim(),
      body: input.body.trim(),
      category: input.category,
      priority: input.priority,
      target_audience: input.target_audience,
      target_program: input.target_program,
      target_year: input.target_year,
      is_pinned: input.is_pinned,
      author_user_id: user.id,
      author_name: input.author_name,
      author_role: input.author_role,
    })
    .select(
      "*, notice_reads(id, notice_id, user_id, reader_name, reader_role, read_at)",
    )
    .single();

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
  return { data: data as NoticeRecord };
}

export async function deleteNoticeAction(noticeId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("notices").delete().eq("id", noticeId);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
  return { ok: true };
}

export async function markNoticeReadAction(
  noticeId: string,
  readerName: string,
  readerRole: string,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized session." };

  const { data, error } = await supabase
    .from("notice_reads")
    .upsert(
      {
        notice_id: noticeId,
        user_id: user.id,
        reader_name: readerName,
        reader_role: readerRole,
        read_at: new Date().toISOString(),
      },
      { onConflict: "notice_id,user_id" },
    )
    .select()
    .single();

  if (error) return { error: error.message };
  return { data: data as NoticeReadReceipt };
}
