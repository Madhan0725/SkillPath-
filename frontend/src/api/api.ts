import axios from 'axios';
import { getToken, getEmail, clearSession } from '../utils/storage';
import { router } from 'expo-router';

// ... (rest of imports remain intact, assuming already there from earlier)
import Constants from 'expo-constants';
import { Platform } from 'react-native';

let BASE_URL = process.env.EXPO_PUBLIC_API_URL;

// 🪄 Automatic IP Resolver: Never strictly rely on .env in local dev again!
if (!BASE_URL && __DEV__) {
  const debuggerHost = Constants.expoConfig?.hostUri;
  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0];
    BASE_URL = `http://${ip}:8000`;
  } else {
    // Fallback for Android Emulators if hostUri is missing
    BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
  }
}

if (!BASE_URL) {
  console.warn("EXPO_PUBLIC_API_URL is missing in .env! API requests will fail.");
}

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token + email to every request
api.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const email = await getEmail();
  if (email) config.headers['X-User-Email'] = email;
  return config;
});

// Catch unauthorized triggers universally to handle timeouts/reboots
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.status === 401 || error?.response?.status === 403) {
      await clearSession();
      if (router && router.replace) {
        router.replace('/(auth)/login' as any);
      }
    }
    return Promise.reject(error);
  }
);

// ─── AUTH ────────────────────────────────────────────────────────────────────

export const register = (data: {
  email: string;
  password: string;
  name: string;
  role: string;
}) => api.post('/api/register/', data);

export const login = (data: { email: string; password: string; role?: string }) =>
  api.post('/api/login/', data);

export const forgotPassword = (data: { email: string }) =>
  api.post('/api/forgot-password/', data);

export const verifyOtp = (data: { email: string; otp: string }) =>
  api.post('/api/verify-otp/', data);

export const changePassword = (data: { email: string; otp: string; new_password: string }) =>
  api.post('/api/change-password/', data);

// ─── USER ────────────────────────────────────────────────────────────────────

export const getRoadmap = () => api.get('/api/user/roadmap/');

export const getTaskStatus = () => api.get('/api/user/task-status/');

export const getUserChats = () => api.get('/api/user/chats/');

// ─── TASK ────────────────────────────────────────────────────────────────────

export const createRoadmap = (data: { role: string }) =>
  api.post('/api/roadmap/create/', data);

export const getTodayTasks = () => api.get('/api/tasks/today/');

export const completeTask = (skill: string, task_name?: string) =>
  api.post('/api/tasks/complete/', { skill, task_name });

// ─── EXAM ────────────────────────────────────────────────────────────────────

export const startExam = (data: { role: string; skill: string }) =>
  api.post('/api/exam/start/', data);

export const submitExam = (data: { role: string; skill: string; answers: { id: number; answer: string }[] }) =>
  api.post('/api/exam/submit/', data);

export const getExamHistory = () => api.get('/api/exam/history/');

// ─── RISK ────────────────────────────────────────────────────────────────────

export const getRisk = () => api.get('/api/risk/');

// ─── CERTIFICATE ─────────────────────────────────────────────────────────────

export const getCertificates = () => api.get('/api/certificate/');

// ─── CHAT ────────────────────────────────────────────────────────────────────

export const startChat = (data: { mentor_id: string }) =>
  api.post('/api/chat/start/', data);

export const sendMessage = (data: { chat_id: string; message: string }) =>
  api.post('/api/chat/send/', data);

export const getMessages = (chatId: string) =>
  api.get('/api/chat/messages/', { params: { chatId } });

// Delete a specific message: type = "me" | "everyone"
export const deleteMessage = (data: { messageId: string; type: 'me' | 'everyone' }) =>
  api.post('/api/chat/delete-message/', data);

// WhatsApp-style clear: hides messages before now for THIS user only (no DB delete)
export const clearChatForMe = (data: { chatId: string }) =>
  api.post('/api/chat/clear/', data);

// ─── NOTIFICATION ─────────────────────────────────────────────────────────────

export const getNotifications = () => api.get('/api/notifications/');

export const markNotification = (notifId: string) =>
  api.post('/api/notifications/mark/', { notificationId: notifId });

// ─── MENTOR ──────────────────────────────────────────────────────────────────

export const mentorDashboard = () => api.get('/api/mentor/dashboard/');

export const mentorAnalytics = () => api.get('/api/mentor/analytics/');

export const mentorStudents = () => api.get('/api/mentor/students/');

export const mentorReviews = () => api.get('/api/mentor/reviews/');

export const mentorChats = () => api.get('/api/mentor/chats/');

export const scheduleReview = (data: { student_id: string; date: string; notes: string }) =>
  api.post('/api/mentor/schedule-review/', data);

export const completeReview = (reviewId: string) =>
  api.post('/api/mentor/complete-review/', { reviewId });

// ─── ADMIN ───────────────────────────────────────────────────────────────────

export const adminDashboard = () => api.get('/api/admin/dashboard/');

export const getUsers = () => api.get('/api/admin/users/');

export const getMentors = () => api.get('/api/admin/mentors/');

export const blockUser = (userId: string) =>
  api.post('/api/admin/block-user/', { email: userId });

export const unblockUser = (userId: string) =>
  api.post('/api/admin/unblock-user/', { email: userId });

export const deleteUser = (userId: string) =>
  api.post('/api/admin/delete-user/', { email: userId });

export const adminResetPassword = (data: { email: string; new_password: string }) =>
  api.post('/api/admin/reset-password/', data);

export const blockMentor = (mentorId: string) =>
  api.post('/api/admin/block-mentor/', { email: mentorId });

export const unblockMentor = (mentorId: string) =>
  api.post('/api/admin/unblock-mentor/', { email: mentorId });

export const deleteMentor = (mentorId: string) =>
  api.post('/api/admin/delete-mentor/', { email: mentorId });

export const approveMentor = (mentorId: string) =>
  api.post('/api/admin/approve-mentor/', { email: mentorId });

export const adminChats = () => api.get('/api/admin/chats/');

export const adminReplyChat = (data: { chatId: string, message: string }) =>
  api.post('/api/admin/chat/reply/', data);

export const adminClearChat = (data: { chatId: string }) =>
  api.post('/api/admin/chat/clear/', data);

export const adminDeleteChat = (data: { chatId: string }) =>
  api.post('/api/admin/chat/delete/', data);

// Admin: force mark a specific message as deleted for everyone
export const adminForceDeleteMessage = (data: { messageId: string }) =>
  api.post('/api/admin/chat/delete-message/', data);

export const addRole = (data: { name: string; permissions: string[] }) =>
  api.post('/api/admin/add-role/', data);

export const getRoles = () => api.get('/api/admin/get-roles/');

export const addSkill = (data: { name: string; description: string; category: string }) =>
  api.post('/api/admin/add-skill/', data);

export const broadcast = (data: { title: string; message: string; target: string }) =>
  api.post('/api/admin/broadcast/', data);

export const unlockReexam = (data: { user_id: string; skill: string }) =>
  api.post('/api/admin/unlock-reexam/', { email: data.user_id, skill: data.skill });

// ─── PROFILE ──────────────────────────────────────────────────────────────────

export const getProfile = (email: string, role: string) =>
  api.get('/api/profile/get/', { params: { email, role } });

export const saveProfile = (data: Record<string, string | number>) =>
  api.post('/api/profile/save/', data);

export const updateProfile = (data: Record<string, string | number>) =>
  api.post('/api/profile/update/', data);

export const editProfile = updateProfile;

// ─── MENTOR ALLOCATION (ADMIN) ────────────────────────────────────────────────

export const getAllocations = () =>
  api.get('/api/admin/allocations/');

export const assignMentor = (data: { mentor_email: string; user_email: string; admin_email: string }) =>
  api.post('/api/admin/allocations/assign/', data);

export const removeMentorAllocation = (data: { user_email: string; admin_email: string }) =>
  api.post('/api/admin/allocations/remove/', data);

// ─── AI + PROGRESS TRACKING ───────────────────────────────────────────────────

export const generateLearning = (data: { email: string; role: string }) =>
  api.post('/api/ai/generate-learning/', data);

export const getAdminUserProgress = () =>
  api.get('/api/admin/user-progress/');

export const getMentorStudentProgress = () =>
  api.get('/api/mentor/student-progress/');

export default api;
