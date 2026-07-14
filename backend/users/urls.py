from django.urls import path
from . import views

urlpatterns = [

    # ========================
    # AUTH
    # ========================
    path('register/', views.register),
    path('login/', views.login),
    path('login-debug/', views.login_debug),
    path('forgot-password/', views.forgot_password),
    path('verify-otp/', views.verify_otp),
    path('change-password/', views.change_password),

    # ========================
    # USER ROUTES
    # ========================
    path('user/roadmap/', views.get_roadmap_view),
    path('user/task-status/', views.task_status_view),
    path('user/chats/', views.user_chats_view),

    # ========================
    # ROADMAP + TASKS
    # ========================
    path('roadmap/create/', views.create_roadmap_view),
    path('tasks/today/', views.today_tasks_view),
    path('tasks/complete/', views.complete_task_view),

    # ========================
    # EXAM
    # ========================
    path('exam/start/', views.start_exam_view),
    path('exam/submit/', views.submit_exam_view),
    path('exam/history/', views.exam_history_view),

    # ========================
    # RISK
    # ========================
    path('risk/', views.risk_view),

    # ========================
    # CERTIFICATE
    # ========================
    path('certificate/', views.certificate_view),

    # ========================
    # CHAT
    # ========================
    path('chat/start/', views.start_chat_view),
    path('chat/send/', views.send_chat_message_view),
    path('chat/messages/', views.get_chat_messages_view),
    path('chat/delete-message/', views.delete_message_view),
    path('chat/clear/', views.clear_chat_for_user_view),

    # ========================
    # NOTIFICATIONS
    # ========================
    path('notifications/', views.notifications_view),
    path('notifications/mark/', views.mark_notification_view),

    # ========================
    # MENTOR ROUTES
    # ========================
    path('mentor/dashboard/', views.mentor_dashboard_view),
    path('mentor/analytics/', views.mentor_analytics_view),
    path('mentor/students/', views.mentor_students_view),
    path('mentor/reviews/', views.mentor_reviews_view),
    path('mentor/chats/', views.mentor_chats_view),
    path('mentor/schedule-review/', views.schedule_review_view),
    path('mentor/complete-review/', views.complete_review_view),

    # ========================
    # ADMIN ROUTES
    # ========================
    path('admin/dashboard/', views.admin_dashboard_view),
    path('admin/block-user/', views.block_user_view),
    path('admin/unblock-user/', views.unblock_user_view),
    path('admin/delete-user/', views.delete_user_view),
    path('admin/reset-password/', views.admin_reset_password_view),
    path('admin/block-mentor/', views.block_mentor_view),
    path('admin/unblock-mentor/', views.unblock_mentor_view),
    path('admin/delete-mentor/', views.delete_mentor_view),
    path('admin/approve-mentor/', views.approve_mentor_view),
    path('admin/add-role/', views.add_role_view),
    path('admin/get-roles/', views.get_roles_view),
    path('admin/add-skill/', views.add_skill_view),
    path('admin/broadcast/', views.broadcast_view),
    path('admin/unlock-reexam/', views.unlock_reexam_view),

    # ========================
    # PROFILE
    # ========================
    path('profile/get/', views.get_profile_view),
    path('profile/save/', views.save_profile_view),
    path('profile/update/', views.update_profile_view),

    # ========================
    # MENTOR ALLOCATION (ADMIN)
    # ========================
    path('admin/allocations/', views.get_allocations_view),
    path('admin/allocations/assign/', views.assign_mentor_view),
    path('admin/allocations/remove/', views.remove_mentor_view),

    # ========================
    # ADMIN LISTS
    # ========================
    path('admin/users/', views.admin_users_view),
    path('admin/mentors/', views.admin_mentors_view),
    path('admin/chats/', views.admin_chats_view),
    path('admin/chat/reply/', views.admin_reply_chat_view),
    path('admin/chat/clear/', views.admin_clear_chat_view),
    path('admin/chat/delete/', views.admin_delete_chat_view),
    path('admin/chat/delete-message/', views.admin_force_delete_message_view),

    # ========================
    # AI GENERATION
    # ========================
    path('ai/generate-learning/', views.generate_learning_view),

    # ========================
    # PROGRESS TRACKING
    # ========================
    path('admin/user-progress/', views.admin_user_progress_view),
    path('mentor/student-progress/', views.mentor_student_progress_view),
]