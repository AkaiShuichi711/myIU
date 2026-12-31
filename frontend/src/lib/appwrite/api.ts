// ─── Spring Boot REST API — replaces Appwrite SDK calls ───────────────────────
import { api, upload, norm, normList } from '@/lib/api/client';
import type {
  IUpdateUser,
  INewCourse, INewCourseGroup, INewGroupMember, INewCoursePost,
  INewFormTemplate, IUpdateFormTemplate, INewFormSubmission,
  IUpdateFormSubmission, IUpsertCourseGrade, INewSupportTicket,
  ApiEntity, Passer, IAppNotification, IFormTemplate, IFormSubmission,
  ICourse, ICourseGroup, IGroupMember, ICoursePost, ICourseGrade,
  SupportTicketDTO, LoginSession, TimetableEntry, AssignmentSubmission, AttendanceRecord,
} from '@/types';

// ─── AUTH ─────────────────────────────────────────────────────────────────────

export async function logout(): Promise<void> {
  await api.post('/api/auth/logout');
}

// ─── USERS ────────────────────────────────────────────────────────────────────

export async function getUserById(userId: string) {
  try {
    return norm(await api.get<Passer>(`/api/users/${userId}`));
  } catch (error) {
    console.log(error);
  }
}

export async function updateUser(user: IUpdateUser) {
  try {
    let imageUrl = user.imageUrl;
    if (user.file?.length > 0) {
      imageUrl = await upload(`/api/users/${user.userId}/avatar`, user.file[0]);
    }
    return norm(await api.put<Passer>(`/api/users/${user.userId}`, {
      name: user.name,
      bio: user.bio,
      imageUrl,
    }));
  } catch (error) {
    console.log(error);
  }
}

export async function getNotifications() {
  try {
    return normList(await api.get<ApiEntity<IAppNotification>[]>('/api/notifications'));
  } catch { return []; }
}

export async function markNotificationRead() {
  // Backend has no per-notification mark-read endpoint yet.
  // Fall back to mark-all so the UI state stays consistent after refetch.
  try {
    await api.post('/api/notifications/mark-all-read');
  } catch { /* silent */ }
}

export async function markAllNotificationsRead() {
  try {
    await api.post('/api/notifications/mark-all-read');
  } catch { /* silent */ }
}

export async function getAccountSessions() {
  try {
    const res = await api.get<LoginSession[] | { data: LoginSession[] }>('/api/sessions');
    const sessions = Array.isArray(res) ? res : res?.data ?? [];
    return { sessions: Array.isArray(sessions) ? sessions : [] };
  } catch { return { sessions: [] }; }
}

export async function revokeSession(id: string) {
  return api.delete(`/api/sessions/${id}`);
}

export async function revokeOtherSessions() {
  return api.delete('/api/sessions/others');
}

export async function sessionHeartbeat() {
  try { await api.put('/api/sessions/heartbeat'); } catch { /* ignore */ }
}

/**
 * Reports browser GPS coordinates for the current session so the backend
 * can reverse-geocode down to province/district/ward (IP lookup alone only
 * ever reaches city level). Silent no-op on any failure — this is a
 * best-effort enrichment, never something that should surface an error to
 * the user or block anything.
 */
export async function reportSessionLocation(latitude: number, longitude: number) {
  try { await api.put('/api/sessions/current/location', { latitude, longitude }); } catch { /* ignore */ }
}

// ─── FORM TEMPLATES ───────────────────────────────────────────────────────────

export async function getFormTemplates() {
  try {
    return normList(await api.get<ApiEntity<IFormTemplate>[]>('/api/forms/templates'));
  } catch { return []; }
}

export async function createFormTemplate(data: INewFormTemplate) {
  return norm(await api.post<ApiEntity<IFormTemplate>>('/api/forms/templates', data));
}

export async function updateFormTemplate({ id, ...data }: IUpdateFormTemplate) {
  return norm(await api.put<ApiEntity<IFormTemplate>>(`/api/forms/templates/${id}`, data));
}

export async function deleteFormTemplate(id: string) {
  return api.delete(`/api/forms/templates/${id}`);
}

// ─── FORM SUBMISSIONS ─────────────────────────────────────────────────────────

export async function createFormSubmission(data: INewFormSubmission) {
  try {
    return norm(await api.post<ApiEntity<IFormSubmission>>('/api/forms/submissions', data));
  } catch (err) { console.error(err); return null; }
}

export async function getFormSubmissionsByUser() {
  return normList(await api.get<ApiEntity<IFormSubmission>[]>('/api/forms/submissions/mine'));
}

export async function getFormSubmissionsForApprover(email: string) {
  return normList(await api.get<ApiEntity<IFormSubmission>[]>(`/api/forms/submissions/approver?email=${encodeURIComponent(email)}`));
}

export async function getFormSubmissionById(id: string) {
  return norm(await api.get<ApiEntity<IFormSubmission>>(`/api/forms/submissions/${id}`));
}

export async function updateFormSubmission({ id, status, rejectionReason }: IUpdateFormSubmission) {
  return norm(await api.put<ApiEntity<IFormSubmission>>(`/api/forms/submissions/${id}`, { status, rejectionReason }));
}

// ─── COURSES ──────────────────────────────────────────────────────────────────

export async function createCourse(data: INewCourse) {
  return norm(await api.post<ApiEntity<ICourse>>('/api/courses', data));
}

export async function getCourseById(courseId: string) {
  try {
    return norm(await api.get<ApiEntity<ICourse>>(`/api/courses/${courseId}`));
  } catch { return null; }
}

export async function getAllCourses() {
  try {
    return normList(await api.get<ApiEntity<ICourse>[]>('/api/courses'));
  } catch { return []; }
}

export async function updateCourse(courseId: string, data: Partial<INewCourse & { isActive: boolean }>) {
  try {
    return norm(await api.put<ApiEntity<ICourse>>(`/api/courses/${courseId}`, data));
  } catch { return null; }
}

export async function getCoursesByLecturer(userId: string) {
  try {
    return normList(await api.get<ApiEntity<ICourse>[]>(`/api/course-groups/lecturer/${userId}/courses`));
  } catch { return []; }
}

export async function getCoursesByStudent(userId: string) {
  try {
    return normList(await api.get<ApiEntity<ICourse>[]>(`/api/group-members/student/${userId}/courses`));
  } catch { return []; }
}

// ─── COURSE GROUPS ────────────────────────────────────────────────────────────

export async function createCourseGroup(data: INewCourseGroup) {
  return norm(await api.post<ApiEntity<ICourseGroup>>('/api/course-groups', data));
}

export async function getCourseGroups(courseId: string) {
  try {
    return normList(await api.get<ApiEntity<ICourseGroup>[]>(`/api/course-groups?courseId=${courseId}`));
  } catch { return []; }
}

export async function getLecturerGroupsInCourse(courseId: string, lecturerId: string) {
  try {
    return normList(await api.get<ApiEntity<ICourseGroup>[]>(`/api/course-groups?courseId=${courseId}&lecturerId=${lecturerId}`));
  } catch { return []; }
}

export async function deleteCourseGroup(groupId: string) {
  return api.delete(`/api/course-groups/${groupId}`);
}

// ─── GROUP MEMBERS ────────────────────────────────────────────────────────────

export async function addGroupMember(data: INewGroupMember) {
  return norm(await api.post<ApiEntity<IGroupMember>>('/api/group-members', data));
}

export async function getGroupMembers(groupId: string) {
  try {
    return normList(await api.get<ApiEntity<IGroupMember>[]>(`/api/group-members?groupId=${groupId}`));
  } catch { return []; }
}

export async function getStudentGroupsInCourse(courseId: string, studentId: string) {
  try {
    return normList(await api.get<ApiEntity<IGroupMember>[]>(`/api/group-members?courseId=${courseId}&studentId=${studentId}`));
  } catch { return []; }
}

export async function removeGroupMember(memberId: string) {
  return api.delete(`/api/group-members/${memberId}`);
}

// ─── COURSE POSTS ─────────────────────────────────────────────────────────────

export async function createCoursePost(data: INewCoursePost) {
  return norm(await api.post<ApiEntity<ICoursePost>>('/api/course-posts', data));
}

export async function getCoursePosts(courseId: string) {
  try {
    return normList(await api.get<ApiEntity<ICoursePost>[]>(`/api/course-posts?courseId=${courseId}`));
  } catch { return []; }
}

export async function deleteCoursePost(postId: string) {
  return api.delete(`/api/course-posts/${postId}`);
}

// ─── GRADES ───────────────────────────────────────────────────────────────────

export async function getCourseGrades(courseId: string) {
  try {
    return normList(await api.get<ApiEntity<ICourseGrade>[]>(`/api/grades?courseId=${courseId}`));
  } catch { return []; }
}

export async function getStudentGrade(courseId: string, studentId: string) {
  try {
    const grade = await api.get<ApiEntity<ICourseGrade> | null>(`/api/grades?courseId=${courseId}&studentId=${studentId}`);
    return grade ? norm(grade) : null;
  } catch { return null; }
}

export async function upsertCourseGrade(data: IUpsertCourseGrade) {
  try {
    return norm(await api.post<ApiEntity<ICourseGrade>>('/api/grades', data));
  } catch (err) { console.error(err); return null; }
}

export async function upsertCourseGrades(grades: IUpsertCourseGrade[]) {
  return Promise.all(grades.map(upsertCourseGrade));
}

// ─── FORM SUBMISSION FILE UPLOAD ─────────────────────────────────────────────

export async function uploadFormSubmissionFile(submissionId: string, file: File): Promise<string | null> {
  try {
    return await upload(`/api/forms/submissions/${submissionId}/upload`, file);
  } catch (err) {
    console.error(err);
    return null;
  }
}

// ─── SUPPORT ──────────────────────────────────────────────────────────────────

export async function createSupportTicket(data: INewSupportTicket) {
  return norm(await api.post<SupportTicketDTO>('/api/support', data));
}

export async function getMySupportTickets() {
  try {
    return normList(await api.get<SupportTicketDTO[]>('/api/support/mine'));
  } catch { return []; }
}

// ─── TIMETABLE ────────────────────────────────────────────────────────────────

export async function getTimetable() {
  try {
    return await api.get<TimetableEntry[]>('/api/timetable');
  } catch { return []; }
}

export async function getCourseSchedules(courseId: string) {
  try {
    return await api.get<TimetableEntry[]>(`/api/courses/${courseId}/schedules`);
  } catch { return []; }
}

export async function createCourseSchedule(courseId: string, data: {
  dayOfWeek: string; startTime: string; endTime: string; room?: string;
}) {
  return api.post<TimetableEntry>(`/api/courses/${courseId}/schedules`, data);
}

export async function deleteCourseSchedule(scheduleId: string) {
  return api.delete(`/api/course-schedules/${scheduleId}`);
}

// ─── ASSIGNMENT SUBMISSIONS ───────────────────────────────────────────────────

export async function submitAssignment(data: {
  coursePostId: string; fileUrl?: string; fileId?: string;
  fileName?: string; textContent?: string;
}) {
  return norm(await api.post<AssignmentSubmission>('/api/submissions', data));
}

export async function getAssignmentSubmissions(coursePostId: string) {
  try {
    return normList(await api.get<AssignmentSubmission[]>(`/api/submissions?coursePostId=${coursePostId}`));
  } catch { return []; }
}

export async function getMySubmission(coursePostId: string) {
  try {
    const submission = await api.get<AssignmentSubmission | null>(`/api/submissions/mine?coursePostId=${coursePostId}`);
    return submission ? norm(submission) : null;
  } catch { return null; }
}

export async function gradeSubmission(id: string, data: { score?: number; feedback?: string }) {
  return norm(await api.put<AssignmentSubmission>(`/api/submissions/${id}/grade`, data));
}

// ─── ATTENDANCE ───────────────────────────────────────────────────────────────

export async function getAttendance(courseId: string, date?: string, studentId?: string) {
  const params = new URLSearchParams({ courseId });
  if (date) params.set('date', date);
  if (studentId) params.set('studentId', studentId);
  try {
    return normList(await api.get<AttendanceRecord[]>(`/api/attendance?${params}`));
  } catch { return []; }
}

export async function getMyAttendance(courseId: string) {
  try {
    return normList(await api.get<AttendanceRecord[]>(`/api/attendance/mine?courseId=${courseId}`));
  } catch { return []; }
}

export async function upsertAttendance(data: {
  courseId: string; studentId: string; studentName: string;
  date: string; status: string; note?: string;
}) {
  return norm(await api.post<AttendanceRecord>('/api/attendance', data));
}

export async function bulkUpsertAttendance(data: {
  courseId: string; date: string;
  records: { studentId: string; studentName: string; status: string; note?: string }[];
}) {
  return normList(await api.post<AttendanceRecord[]>('/api/attendance/bulk', data));
}

export async function deleteAttendanceRecord(id: string) {
  return api.delete(`/api/attendance/${id}`);
}

export async function getAllCourseMembers(courseId: string) {
  try {
    return normList(await api.get<ApiEntity<IGroupMember>[]>(`/api/group-members?courseId=${courseId}`));
  } catch { return []; }
}

